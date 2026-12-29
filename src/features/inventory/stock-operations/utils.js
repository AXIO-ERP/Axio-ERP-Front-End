// Helpers shared by the Adjustments and Transfers pages (pure functions, no React).

export const REASON_MAX = 100
export const MAX_LINES = 200 // the backend accepts 1 to 200 lines per document

// Backend validator: letters, digits, underscore and spaces. The domain then stores the
// reason as UPPER_SNAKE_CASE, which is what the form previews.
export const REASON_PATTERN = /^[A-Za-z0-9_ ]+$/
export const normalizeReason = (text) => text.trim().toUpperCase().replace(/\s+/g, '_')

// "SN1, SN2\nSN3" -> ['SN1', 'SN2', 'SN3'] (trimmed; empty entries dropped)
export const parseSerials = (text) => text.split(/[\s,;]+/).filter(Boolean)

const INT_MAX = 2147483647 // quantities are 32-bit integers on the backend

export const parseQuantity = (text) => {
  const value = Number(text)
  return text.trim() !== '' && Number.isInteger(value) && Math.abs(value) <= INT_MAX ? value : null
}

// Number of API lines the form expands to: every serial number is its own line.
// `serials` is free text on the adjustment form and an array on the transfer form.
export const countApiLines = (formLines) =>
  formLines.reduce((sum, line) => {
    if (!line.product.tracksSerials) return sum + 1
    return sum + (Array.isArray(line.serials) ? line.serials.length : parseSerials(line.serials).length)
  }, 0)

export const tooManyLines = (count, document) =>
  `${document} can carry at most ${MAX_LINES} lines and this one has ${count} (each serial number counts as one).`

// The backend refuses two lines with the same product, batch and serial number. Returns the
// later line of each clash as { index, field, message }.
export function findDuplicateLines(formLines) {
  const seen = new Map()
  const found = []
  formLines.forEach((line, index) => {
    const { product } = line
    let keys
    let field
    if (product.tracksSerials) {
      const values = Array.isArray(line.serials) ? line.serials.map((item) => item.id) : parseSerials(line.serials)
      keys = [...new Set(values.map((value) => `${product.id}|serial|${String(value).toLowerCase()}`))]
      field = 'serials'
    } else if (product.tracksBatches) {
      const batch = line.batchId ?? line.batchNumber?.trim().toLowerCase()
      keys = batch ? [`${product.id}|batch|${batch}`] : []
      field = line.batchId === undefined ? 'batchNumber' : 'batchId'
    } else {
      keys = [`${product.id}`]
      field = 'qty'
    }
    const first = keys.map((key) => seen.get(key)).find((other) => other !== undefined)
    if (first !== undefined) {
      const what = product.tracksSerials ? 'A serial number' : product.tracksBatches ? 'This batch' : 'This product'
      found.push({ index, field, message: `${what} is already on line ${first + 1}.` })
    }
    keys.forEach((key) => {
      if (!seen.has(key)) seen.set(key, index)
    })
  })
  return found
}

// Physical movement types. Reservations are informational and never move a unit.
const PHYSICAL = new Set(['Receipt', 'SaleDeduction', 'Transfer', 'Adjustment'])

// The serials that are in the warehouse the ledger rows were read for (and in `batchId`,
// when the product is batch-tracked): those whose quantities sum to at least 1.
export function serialsInWarehouse({ movements, serials }, batchId) {
  const balance = new Map()
  for (const row of movements) {
    if (!row.serialNumberId || !PHYSICAL.has(row.movementType)) continue
    if (batchId && row.batchId !== batchId) continue
    balance.set(row.serialNumberId, (balance.get(row.serialNumberId) ?? 0) + row.quantity)
  }
  return serials.filter((serial) => (balance.get(serial.id) ?? 0) > 0)
}

export const trackingOf = (product) =>
  product.tracksSerials ? 'Serial' : product.tracksBatches ? 'Batch' : 'Standard'

// Reads the standard error envelope { success, data, meta, error: { code, message, details } }.
// `lines[2].quantityChange` style paths become { line: 2, field: 'quantityChange' }.
export function readError(error) {
  const status = error?.response?.status
  const envelope = error?.response?.data?.error
  const network = Boolean(error?.isAxiosError && !error.response)

  const issues = []
  for (const detail of envelope?.details ?? []) {
    const match = /^lines\[(\d+)\]\.?(\w+)?$/i.exec(String(detail.field ?? ''))
    issues.push({
      line: match ? Number(match[1]) : null,
      field: match ? (match[2] ?? null) : String(detail.field ?? '').split('.').pop() || null,
      message: detail.message,
    })
  }

  return {
    status,
    code: envelope?.code,
    message: envelope?.message ?? (network ? 'Couldn’t reach the server.' : null) ?? error?.message ?? null,
    issues,
  }
}

// An error raised while preparing a line (before anything is sent for the document).
export class LineError extends Error {
  constructor(line, field, message) {
    super(message)
    this.line = line
    this.field = field
  }
}

const sameText = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase()

// Turns the adjustment form lines into API lines.
//  - standard product: one line.
//  - batch product: the batch is matched by number, or created first (incoming only).
//  - serial product: each serial becomes its own +1/-1 line; unknown serials are registered
//    first (incoming only).
// `api` provides listBatches, createBatch, listSerials and registerSerials.
// Returns { lines, origin } where origin[i] is the form line that API line i came from.
export async function buildAdjustmentLines(formLines, api) {
  // Checked before anything is created: registering serials and batches cannot be undone.
  const count = countApiLines(formLines)
  if (count > MAX_LINES) throw new Error(tooManyLines(count, 'An adjustment'))

  const lines = []
  const origin = []
  const push = (index, line) => {
    lines.push(line)
    origin.push(index)
  }

  // Batch-tracked products (serial-tracked or not) need the id of an existing batch.
  const resolveBatch = async (index, form, incoming) => {
    const batches = await api.listBatches(form.product.id)
    const batch = batches.find((item) => sameText(item.batchNumber, form.batchNumber))
    if (batch) return batch.id
    if (!incoming) throw new LineError(index, 'batchNumber', 'This batch does not exist for the product.')
    const created = await api.createBatch(form.product.id, { batchNumber: form.batchNumber.trim(), expirationDate: form.expiry })
    return created.id
  }

  // The search matches part of a serial, so the exact one may not be on the first page.
  const findSerial = async (productId, value) => {
    for (let page = 1; ; page += 1) {
      const matches = await api.listSerials(productId, { search: value, page })
      const exact = matches.find((item) => sameText(item.serialValue, value))
      if (exact || matches.length < 100) return exact
    }
  }

  for (let index = 0; index < formLines.length; index += 1) {
    const form = formLines[index]
    const productId = form.product.id
    const quantity = parseQuantity(form.qty)

    if (form.product.tracksSerials) {
      const values = parseSerials(form.serials)
      const sign = quantity > 0 ? 1 : -1
      const found = new Map()
      for (const value of values) {
        const exact = await findSerial(productId, value)
        if (exact) found.set(value, exact.id)
      }
      const missing = values.filter((value) => !found.has(value))
      if (missing.length > 0) {
        if (sign < 0) throw new LineError(index, 'serials', `Not registered for this product: ${missing.join(', ')}`)
        const created = await api.registerSerials(productId, missing)
        for (const item of created) {
          const value = missing.find((candidate) => sameText(candidate, item.serialValue))
          if (value) found.set(value, item.id)
        }
      }
      const batchId = form.product.tracksBatches ? await resolveBatch(index, form, sign > 0) : undefined
      for (const value of values) {
        push(index, { productId, quantityChange: sign, serialNumberId: found.get(value), ...(batchId && { batchId }) })
      }
    } else if (form.product.tracksBatches) {
      push(index, { productId, quantityChange: quantity, batchId: await resolveBatch(index, form, quantity > 0) })
    } else {
      push(index, { productId, quantityChange: quantity })
    }
  }

  return { lines, origin }
}

// Transfer lines: serial products send one quantity-1 line per chosen serial.
export function buildTransferLines(formLines) {
  const lines = []
  const origin = []
  formLines.forEach((form, index) => {
    const productId = form.product.id
    if (form.product.tracksSerials) {
      for (const serial of form.serials) {
        lines.push({ productId, quantity: 1, serialNumberId: serial.id, ...(form.product.tracksBatches && { batchId: form.batchId }) })
        origin.push(index)
      }
    } else if (form.product.tracksBatches) {
      lines.push({ productId, quantity: parseQuantity(form.qty), batchId: form.batchId })
      origin.push(index)
    } else {
      lines.push({ productId, quantity: parseQuantity(form.qty) })
      origin.push(index)
    }
  })
  return { lines, origin }
}
