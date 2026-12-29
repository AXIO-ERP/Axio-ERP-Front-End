import { useRef, useState } from 'react'
import { MdArrowForward, MdSwapHoriz } from 'react-icons/md'
import { createTransfer } from '@/api/stockOperationsApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import ProductPicker from '@/features/inventory/stock-operations/components/ProductPicker.jsx'
import TransferLineCard from '@/features/inventory/stock-operations/components/TransferLineCard.jsx'
import {
  Dropdown,
  ErrorBanner,
  FieldError,
  FieldLabel,
  PageTitle,
  Panel,
  PostedDialog,
  PrimaryButton,
  SecondaryButton,
  SummaryRow,
} from '@/features/inventory/stock-operations/components/ui.jsx'
import { useRefreshInventory, useStockLevels, useWarehouses } from '@/features/inventory/stock-operations/hooks.js'
import { MAX_LINES, buildTransferLines, countApiLines, findDuplicateLines, parseQuantity, readError, tooManyLines } from '@/features/inventory/stock-operations/utils.js'
import { InPlaceMessage, NO_PERMISSION } from '@/shared/ui/primitives.jsx'

const STOCK_PAGE = 100
const FORM_FIELD = { quantity: 'qty', batchId: 'batchId', serialNumberId: 'serials' }

// New Stock Transfer (design: Transfer4). Posting calls POST /inventory/transfers, which moves
// the stock in one transaction. The backend has no list or edit for transfers.
// `onViewTransfer(id)` is optional: the details page lives outside this module.
export default function TransfersPage({ onViewTransfer }) {
  const canTransfer = useHasPermission('inventory.stock.transfer')
  const canReadWarehouses = useHasPermission('inventory.warehouse.read')
  const warehouses = useWarehouses(canTransfer)
  const refreshInventory = useRefreshInventory()

  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [lines, setLines] = useState([])
  const [errors, setErrors] = useState({ lines: {} })
  const [banner, setBanner] = useState(null)
  const [posting, setPosting] = useState(false)
  const [posted, setPosted] = useState(null)
  const nextKey = useRef(1)

  const stock = useStockLevels(fromId, canTransfer)
  // Quantity sellable now in the source warehouse; null when it cannot be known.
  const sellableOf = (productId) => {
    if (!stock.data) return null
    const row = stock.data.find((item) => item.productId === productId)
    if (row) return row.quantitySellable
    return stock.data.length >= STOCK_PAGE ? null : 0
  }

  if (!canTransfer) return <InPlaceMessage tone="muted" message={NO_PERMISSION} />

  const from = warehouses.data?.find((item) => item.id === fromId)
  const to = warehouses.data?.find((item) => item.id === toId)
  const optionsFor = (otherId) =>
    (warehouses.data ?? []).map((item) => ({
      value: item.id,
      label: `${item.code} · ${item.name}${item.isActive ? '' : ' (Inactive)'}`,
      disabled: !item.isActive || item.id === otherId,
    }))

  const unitsOf = (line) => (line.product.tracksSerials ? line.serials.length : (parseQuantity(line.qty) ?? 0))
  const totalUnits = lines.reduce((sum, line) => sum + Math.max(0, unitsOf(line)), 0)
  const skuCount = new Set(lines.map((line) => line.product.id)).size

  function addLine(product) {
    const key = nextKey.current
    nextKey.current += 1
    setLines((current) => [...current, { key, product, qty: '', batchId: '', serials: [] }])
  }

  const patchLine = (key, patch) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const removeLine = (key) => setLines((current) => current.filter((line) => line.key !== key))

  // Serial availability depends on the source warehouse, so a new source clears the chosen serials.
  const resetSerials = () => setLines((current) => current.map((line) => ({ ...line, serials: [] })))

  function changeSource(id) {
    setFromId(id)
    resetSerials()
  }

  function swap() {
    setFromId(toId)
    setToId(fromId)
    resetSerials()
  }

  function reset() {
    setFromId('')
    setToId('')
    setLines([])
    setErrors({ lines: {} })
    setBanner(null)
    setPosted(null)
  }

  function validate() {
    const found = { lines: {} }
    const messages = []
    const note = (index, field, message) => {
      found.lines[index] = { ...found.lines[index], [field]: message }
      messages.push(`Line ${index + 1}: ${message}`)
    }

    if (!fromId) found.from = 'Source warehouse is required.'
    if (!toId) found.to = 'Destination warehouse is required.'
    if (fromId && fromId === toId) found.to = 'Source and destination warehouses must be different.'
    if (lines.length === 0) messages.push('Add at least one product line.')

    // Units of each product taken by the earlier lines.
    const taken = new Map()
    lines.forEach((line, index) => {
      const { product } = line
      const units = unitsOf(line)
      if (product.tracksSerials) {
        if (line.serials.length === 0) note(index, 'serials', 'Select at least one serial number.')
      } else {
        const quantity = parseQuantity(line.qty)
        if (quantity === null || quantity < 1) note(index, 'qty', 'Enter a whole number of at least 1.')
      }
      if (product.tracksBatches && !line.batchId) note(index, 'batchId', 'Select a batch.')
      const sellable = sellableOf(product.id)
      const before = taken.get(product.id) ?? 0
      if (units > 0 && sellable !== null && before + units > sellable) {
        note(index, product.tracksSerials ? 'serials' : 'qty', `Exceeds sellable stock (${Math.max(0, sellable - before)} available).`)
      }
      taken.set(product.id, before + Math.max(0, units))
    })
    for (const { index, field, message } of findDuplicateLines(lines)) note(index, field, message)
    const apiLines = countApiLines(lines)
    if (apiLines > MAX_LINES) messages.push(tooManyLines(apiLines, 'A transfer'))

    const count =
      Object.keys(found.lines).length + Number(Boolean(found.from)) + Number(Boolean(found.to)) + (lines.length === 0 ? 1 : 0) + Number(apiLines > MAX_LINES)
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
    const { lines: apiLines, origin } = buildTransferLines(lines)
    try {
      const result = await createTransfer({ fromWarehouseId: fromId, toWarehouseId: toId, lines: apiLines })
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
    const info = readError(error)

    for (const issue of info.issues) {
      if (issue.line !== null) {
        const formIndex = origin[issue.line] ?? issue.line
        const field = FORM_FIELD[issue.field] ?? 'general'
        next.lines[formIndex] = { ...next.lines[formIndex], [field]: issue.message }
        messages.push(`lines[${issue.line}].${issue.field ?? ''}: ${issue.message}`.replace('.: ', ': '))
        const sellable = sellableOf(lines[formIndex]?.product.id)
        if (!fix && info.code === 'INSUFFICIENT_STOCK' && sellable > 0 && !lines[formIndex].product.tracksSerials) {
          fix = { label: `Fix to ${sellable}`, line: lines[formIndex].key, qty: String(sellable) }
        }
      } else if (issue.field === 'fromWarehouseId') next.from = issue.message
      else if (issue.field === 'toWarehouseId') next.to = issue.message
      else messages.push(issue.message)
    }

    const lineCount = Object.keys(next.lines).length
    if (lineCount === 0 && messages.length === 0) messages.push(info.message ?? 'The request could not be completed.')
    setErrors(next)
    setBanner({
      title: lineCount > 0 ? `${lineCount} line${lineCount === 1 ? '' : 's'} require${lineCount === 1 ? 's' : ''} correction before posting` : 'Couldn’t post the transfer',
      messages,
      fix,
    })
  }

  return (
    <div className="text-[#0F172A]">
      <PageTitle title="New Stock Transfer" subtitle="Move physical inventory atomically between active warehouses.">
        <PrimaryButton disabled={posting} onClick={post}>
          {posting ? 'Posting…' : 'Post Transfer'}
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
            {!canReadWarehouses ? (
              <InPlaceMessage tone="muted" message="You don’t have permission to view warehouses." />
            ) : warehouses.isError ? (
              <InPlaceMessage message="Couldn’t load this data." onRetry={() => warehouses.refetch()} />
            ) : (
              <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <div>
                  <FieldLabel htmlFor="from-warehouse" required>
                    From · Source Warehouse
                  </FieldLabel>
                  <Dropdown
                    id="from-warehouse"
                    value={fromId}
                    options={optionsFor(toId)}
                    placeholder="Select source warehouse..."
                    invalid={Boolean(errors.from)}
                    onChange={changeSource}
                  />
                  <FieldError>{errors.from}</FieldError>
                </div>
                <SecondaryButton className="xl:mt-5" disabled={!fromId && !toId} onClick={swap}>
                  <MdSwapHoriz aria-hidden="true" className="text-xl" />
                  Swap Warehouses
                </SecondaryButton>
                <div>
                  <FieldLabel htmlFor="to-warehouse" required>
                    To · Destination Warehouse
                  </FieldLabel>
                  <Dropdown
                    id="to-warehouse"
                    value={toId}
                    options={optionsFor(fromId)}
                    placeholder="Select destination warehouse..."
                    invalid={Boolean(errors.to)}
                    onChange={setToId}
                  />
                  <FieldError>{errors.to}</FieldError>
                </div>
              </div>
            )}
          </Panel>

          <Panel>
            <ProductPicker title="Add Product from Source Warehouse" warehouseId={fromId} requireStock onAdd={addLine} />
            {!fromId && <p className="mb-0 mt-2 text-xs text-[#64748B]">Select a source warehouse to pick products.</p>}

            <div className="mt-6 flex flex-col gap-4">
              {lines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E2E8F0] px-4 py-10 text-center">
                  <p className="m-0 text-sm font-semibold text-[#0F172A]">No products added yet</p>
                  <p className="mb-0 mt-1 text-sm text-[#475569]">
                    Select a product from the picker above and click Add Line to enter transfer quantities.
                  </p>
                </div>
              ) : (
                lines.map((line, index) => (
                  <TransferLineCard
                    key={line.key}
                    index={index}
                    line={line}
                    sellable={sellableOf(line.product.id)}
                    warehouseId={fromId}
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
            <h2 className="m-0 text-base font-semibold">Transfer Summary</h2>
            <div className="mt-2">
              <SummaryRow
                label="Route"
                value={
                  from && to ? (
                    <span className="inline-flex flex-wrap items-center justify-end gap-1">
                      {from.code} <MdArrowForward aria-hidden="true" /> {to.code}
                    </span>
                  ) : (
                    '—'
                  )
                }
              />
              <SummaryRow label="Total SKUs" value={`${skuCount} ${skuCount === 1 ? 'SKU' : 'SKUs'}`} />
              <SummaryRow label="Total Units Moving" value={`${totalUnits} ${totalUnits === 1 ? 'unit' : 'units'}`} strong />
            </div>
            <p className="mb-0 mt-3 text-xs text-[#64748B]">
              Atomic operation: deducts from source and receives at destination in a single ledger transaction.
            </p>
          </Panel>
        </aside>
      </div>

      {posted && (
        <PostedDialog
          title="Transfer Posted"
          message={`${from?.code ?? ''} → ${to?.code ?? ''} · ${posted.lines.length} ${posted.lines.length === 1 ? 'line' : 'lines'} · ${posted.status}`}
          viewLabel="View Transfer"
          onView={onViewTransfer ? () => onViewTransfer(posted.id) : undefined}
          onClose={reset}
        />
      )}
    </div>
  )
}
