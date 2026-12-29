import { useRef, useState } from 'react'
import { createAdjustment, createBatch, listBatches, listSerials, registerSerials } from '@/api/stockOperationsApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import AdjustmentLineCard from '@/features/inventory/stock-operations/components/AdjustmentLineCard.jsx'
import ProductPicker from '@/features/inventory/stock-operations/components/ProductPicker.jsx'
import {
  Dropdown,
  ErrorBanner,
  FieldError,
  FieldLabel,
  Panel,
  PageTitle,
  PostedDialog,
  PrimaryButton,
  SummaryRow,
  inputClass,
} from '@/features/inventory/stock-operations/components/ui.jsx'
import { useRefreshInventory, useStockLevels, useWarehouses } from '@/features/inventory/stock-operations/hooks.js'
import {
  LineError,
  MAX_LINES,
  countApiLines,
  findDuplicateLines,
  tooManyLines,
  REASON_MAX,
  REASON_PATTERN,
  buildAdjustmentLines,
  normalizeReason,
  parseQuantity,
  parseSerials,
  readError,
} from '@/features/inventory/stock-operations/utils.js'
import { InPlaceMessage, NO_PERMISSION } from '@/shared/ui/primitives.jsx'

const STOCK_PAGE = 100
const api = { listBatches, createBatch, listSerials, registerSerials }

// Maps a backend line field to the form field shown on the card.
const FORM_FIELD = { quantityChange: 'qty', batchId: 'batchNumber', serialNumberId: 'serials' }

// New Stock Adjustment (design: Adjustment4). Posting calls POST /inventory/adjustments; the
// backend has no list or edit for adjustments, so this page only creates them.
// `onViewAdjustment(id)` is optional: the details page lives outside this module.
export default function AdjustmentsPage({ onViewAdjustment }) {
  const canAdjust = useHasPermission('inventory.stock.adjust')
  const canReadWarehouses = useHasPermission('inventory.warehouse.read')
  const canReadStock = useHasPermission('inventory.stock.read')
  const warehouses = useWarehouses(canAdjust)
  const refreshInventory = useRefreshInventory()

  const [warehouseId, setWarehouseId] = useState('')
  const [reason, setReason] = useState('')
  const [lines, setLines] = useState([])
  const [errors, setErrors] = useState({ lines: {} })
  const [banner, setBanner] = useState(null)
  const [posting, setPosting] = useState(false)
  const [posted, setPosted] = useState(null)
  const nextKey = useRef(1)

  const stock = useStockLevels(warehouseId, canAdjust)
  // Quantity sellable now in the warehouse; null when it cannot be known.
  const sellableOf = (productId) => {
    if (!stock.data) return null
    const row = stock.data.find((item) => item.productId === productId)
    if (row) return row.quantitySellable
    return stock.data.length >= STOCK_PAGE ? null : 0
  }

  if (!canAdjust) return <InPlaceMessage tone="muted" message={NO_PERMISSION} />

  const warehouse = warehouses.data?.find((item) => item.id === warehouseId)
  const warehouseOptions = (warehouses.data ?? []).map((item) => ({
    value: item.id,
    label: `${item.code} · ${item.name}${item.isActive ? '' : ' (Inactive)'}`,
    disabled: !item.isActive,
  }))

  const totals = lines.reduce(
    (sum, line) => {
      const quantity = parseQuantity(line.qty)
      if (quantity === null) return sum
      return quantity > 0 ? { ...sum, incoming: sum.incoming + quantity } : { ...sum, outgoing: sum.outgoing + Math.abs(quantity) }
    },
    { incoming: 0, outgoing: 0 },
  )
  const net = totals.incoming - totals.outgoing

  function addLine(product) {
    const key = nextKey.current
    nextKey.current += 1
    setLines((current) => [...current, { key, product, qty: '', batchNumber: '', expiry: '', serials: '' }])
  }

  const patchLine = (key, patch) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const removeLine = (key) => setLines((current) => current.filter((line) => line.key !== key))

  function reset() {
    setWarehouseId('')
    setReason('')
    setLines([])
    setErrors({ lines: {} })
    setBanner(null)
    setPosted(null)
  }

  // Client-side checks mirror the backend rules; the backend stays authoritative.
  function validate() {
    const found = { lines: {} }
    const messages = []
    const note = (index, field, message) => {
      found.lines[index] = { ...found.lines[index], [field]: message }
      messages.push(`Line ${index + 1}: ${message}`)
    }

    if (!warehouseId) found.warehouse = 'Target warehouse is required.'
    const text = reason.trim()
    if (!text) found.reason = 'Reason is required.'
    else if (text.length > REASON_MAX) found.reason = `Reason must be at most ${REASON_MAX} characters.`
    else if (!REASON_PATTERN.test(text)) found.reason = 'Use letters, digits, spaces and underscores only.'

    if (lines.length === 0) messages.push('Add at least one product line.')
    const apiLines = countApiLines(lines)
    if (apiLines > MAX_LINES) messages.push(tooManyLines(apiLines, 'An adjustment'))

    // Sellable stock left per product, applying the lines in order as the backend does.
    const remaining = new Map()

    lines.forEach((line, index) => {
      const quantity = parseQuantity(line.qty)
      if (quantity === null || quantity === 0) note(index, 'qty', 'Enter a whole number other than 0.')
      if (line.product.tracksBatches && !line.batchNumber.trim()) note(index, 'batchNumber', 'Batch number is required.')
      if (line.product.tracksBatches && line.batchNumber.trim().length > 50) note(index, 'batchNumber', 'At most 50 characters.')
      if (line.product.tracksSerials) {
        const serials = parseSerials(line.serials)
        if (serials.length === 0) note(index, 'serials', 'Enter the serial numbers.')
        else if (quantity && serials.length !== Math.abs(quantity)) note(index, 'serials', `Enter exactly ${Math.abs(quantity)} serial numbers (you entered ${serials.length}).`)
        else if (new Set(serials.map((value) => value.toLowerCase())).size !== serials.length) note(index, 'serials', 'Serial numbers must be unique.')
        else if (serials.some((value) => value.length > 100)) note(index, 'serials', 'Each serial number is at most 100 characters.')
      }
      if ((line.product.tracksBatches || line.product.tracksSerials) && !canReadStock) {
        note(index, 'general', 'You don’t have permission to view batches and serial numbers, so this product can’t be adjusted.')
      }
      const sellable = remaining.get(line.product.id) ?? sellableOf(line.product.id)
      if (quantity !== null && sellable !== null) {
        if (quantity < 0 && -quantity > sellable) note(index, 'qty', `Exceeds sellable stock (${sellable} available).`)
        else remaining.set(line.product.id, sellable + quantity)
      }
    })
    for (const { index, field, message } of findDuplicateLines(lines)) note(index, field, message)

    const count =
      Object.keys(found.lines).length + Number(Boolean(found.warehouse)) + Number(Boolean(found.reason)) + (lines.length === 0 ? 1 : 0) + Number(apiLines > MAX_LINES)
    return { found, messages, count }
  }

  async function post() {
    if (posting) return
    const { found, messages, count } = validate()
    if (count > 0) {
      setErrors(found)
      const lineCount = Object.keys(found.lines).length
      setBanner({
        title: lineCount > 0 ? `${lineCount} line${lineCount === 1 ? '' : 's'} require${lineCount === 1 ? 's' : ''} correction before posting` : 'Complete the form before posting',
        messages,
      })
      return
    }

    setErrors({ lines: {} })
    setBanner(null)
    setPosting(true)
    let origin = []
    try {
      const built = await buildAdjustmentLines(lines, api)
      origin = built.origin
      const result = await createAdjustment({ warehouseId, reasonCode: normalizeReason(reason), lines: built.lines })
      await refreshInventory()
      setPosted(result)
    } catch (error) {
      showFailure(error, origin)
    } finally {
      setPosting(false)
    }
  }

  function showFailure(error, origin) {
    const next = { lines: {} }
    const messages = []
    let fix = null

    if (error instanceof LineError) {
      next.lines[error.line] = { [error.field]: error.message }
      messages.push(`Line ${error.line + 1}: ${error.message}`)
      setErrors(next)
      setBanner({ title: '1 line requires correction before posting', messages })
      return
    }

    const info = readError(error)
    for (const issue of info.issues) {
      if (issue.line !== null) {
        const formIndex = origin[issue.line] ?? issue.line
        const field = FORM_FIELD[issue.field] ?? 'general'
        next.lines[formIndex] = { ...next.lines[formIndex], [field]: issue.message }
        messages.push(`lines[${issue.line}].${issue.field ?? ''}: ${issue.message}`.replace('.: ', ': '))
        const sellable = sellableOf(lines[formIndex]?.product.id)
        if (!fix && info.code === 'INSUFFICIENT_STOCK' && sellable > 0) {
          fix = { label: `Fix to -${sellable}`, line: lines[formIndex].key, qty: String(-sellable) }
        }
      } else if (issue.field === 'reasonCode') next.reason = issue.message
      else if (issue.field === 'warehouseId') next.warehouse = issue.message
      else messages.push(issue.message)
    }

    const lineCount = Object.keys(next.lines).length
    if (lineCount === 0 && messages.length === 0) messages.push(info.message ?? 'The request could not be completed.')
    setErrors(next)
    setBanner({
      title: lineCount > 0 ? `${lineCount} line${lineCount === 1 ? '' : 's'} require${lineCount === 1 ? 's' : ''} correction before posting` : 'Couldn’t post the adjustment',
      messages,
      fix,
    })
  }

  return (
    <div className="text-[#0F172A]">
      <PageTitle
        title="New Stock Adjustment"
        subtitle="Correct physical inventory counts, log damage write-offs, or record opening balances."
      >
        <PrimaryButton disabled={posting} onClick={post}>
          {posting ? 'Posting…' : 'Post Adjustment'}
        </PrimaryButton>
      </PageTitle>

      {banner && (
        <ErrorBanner
          title={banner.title}
          messages={banner.messages}
          action={
            banner.fix && {
              label: banner.fix.label,
              onClick: () => {
                patchLine(banner.fix.line, { qty: banner.fix.qty })
                setBanner(null)
                setErrors({ lines: {} })
              },
            }
          }
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-8">
          <Panel>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="target-warehouse" required>
                  Target Warehouse
                </FieldLabel>
                {!canReadWarehouses ? (
                  <InPlaceMessage tone="muted" message="You don’t have permission to view warehouses." />
                ) : warehouses.isError ? (
                  <InPlaceMessage message="Couldn’t load this data." onRetry={() => warehouses.refetch()} />
                ) : (
                  <Dropdown
                    id="target-warehouse"
                    value={warehouseId}
                    options={warehouseOptions}
                    placeholder="Select target warehouse..."
                    invalid={Boolean(errors.warehouse)}
                    onChange={(value) => {
                      setWarehouseId(value)
                      setErrors((current) => ({ ...current, warehouse: undefined }))
                    }}
                  />
                )}
                <FieldError>{errors.warehouse}</FieldError>
              </div>
              <div>
                <FieldLabel htmlFor="adjustment-reason" required>
                  Adjustment Reason
                </FieldLabel>
                <input
                  id="adjustment-reason"
                  type="text"
                  maxLength={REASON_MAX}
                  placeholder="e.g. Cycle Count Reconciliation"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className={`${inputClass} ${errors.reason ? 'border-[#BF0715]' : ''}`}
                />
                <div className="mt-1 flex items-start justify-between gap-3">
                  <FieldError>{errors.reason}</FieldError>
                  <span className="ml-auto text-xs text-[#64748B]">
                    {reason.length}/{REASON_MAX}
                  </span>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <ProductPicker title="Add Product from Warehouse" warehouseId={warehouseId} onAdd={addLine} />
            {!warehouseId && <p className="mb-0 mt-2 text-xs text-[#64748B]">Select a target warehouse to pick products.</p>}

            <div className="mt-6 flex flex-col gap-4">
              {lines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E2E8F0] px-4 py-10 text-center">
                  <p className="m-0 text-sm font-semibold text-[#0F172A]">No products added yet</p>
                  <p className="mb-0 mt-1 text-sm text-[#475569]">
                    Select a product from the picker above and click Add Line to enter quantity adjustments.
                  </p>
                </div>
              ) : (
                lines.map((line, index) => (
                  <AdjustmentLineCard
                    key={line.key}
                    index={index}
                    line={line}
                    sellable={sellableOf(line.product.id)}
                    errors={errors.lines[index] ?? {}}
                    onChange={(patch) => patchLine(line.key, patch)}
                    onRemove={() => removeLine(line.key)}
                  />
                ))
              )}
            </div>
          </Panel>
        </div>

        <aside className="lg:col-span-4">
          <Panel className="lg:sticky lg:top-24">
            <h2 className="m-0 text-base font-semibold">Adjustment Summary</h2>
            <div className="mt-2">
              <SummaryRow label="Warehouse" value={warehouse ? `${warehouse.code} · ${warehouse.name}` : '—'} />
              <SummaryRow label="Reason" value={reason.trim() ? normalizeReason(reason) : '—'} />
              <SummaryRow label="Product Lines" value={`${lines.length} ${lines.length === 1 ? 'line' : 'lines'}`} />
              <SummaryRow label="Incoming Additions" value={`+${totals.incoming} units`} />
              <SummaryRow label="Outgoing Write-offs" value={`${totals.outgoing} units`} />
              <SummaryRow label="Net Physical Change" value={`${net > 0 ? '+' : ''}${net} units`} strong />
            </div>
            <p className="mb-0 mt-3 text-xs text-[#64748B]">
              A posted adjustment is a permanent record of the stock movement. It can’t be edited afterwards.
            </p>
          </Panel>
        </aside>
      </div>

      {posted && (
        <PostedDialog
          title="Adjustment Posted"
          message={`${posted.reasonCode} · ${posted.lines.length} ${posted.lines.length === 1 ? 'line' : 'lines'} recorded.`}
          viewLabel="View Adjustment"
          onView={onViewAdjustment ? () => onViewAdjustment(posted.id) : undefined}
          onClose={reset}
        />
      )}
    </div>
  )
}
