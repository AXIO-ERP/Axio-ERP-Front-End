import { MdArrowDownward, MdArrowUpward, MdClose } from 'react-icons/md'
import { FieldError, FieldLabel, TrackingTag, inputClass } from '@/features/inventory/stock-operations/components/ui.jsx'
import { useBatches } from '@/features/inventory/stock-operations/hooks.js'
import { parseQuantity, parseSerials } from '@/features/inventory/stock-operations/utils.js'

// One product line of the adjustment form.
//  - standard: signed quantity.
//  - batch: batch number (an existing batch, or a new one for incoming stock) and expiry date.
//  - serial: the serial numbers; their count must equal the quantity.
// `sellable` is the quantity currently sellable in the chosen warehouse (null when unknown).
export default function AdjustmentLineCard({ index, line, sellable, errors, onChange, onRemove }) {
  const { product } = line
  const quantity = parseQuantity(line.qty)
  const batches = useBatches(product.id, product.tracksBatches)
  const existing = batches.data?.find((batch) => batch.batchNumber.toLowerCase() === line.batchNumber.trim().toLowerCase())
  const serialCount = parseSerials(line.serials).length

  const outgoing = quantity !== null && quantity < 0
  const exceeds = outgoing && sellable !== null && Math.abs(quantity) > sellable

  return (
    <div className={`rounded-xl border bg-white p-4 ${exceeds || errors.general ? 'border-[#BF0715]' : 'border-[#E2E8F0]'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[#EEF2F6] text-xs font-semibold text-[#475569]">
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="m-0 truncate text-sm font-semibold text-[#0F172A]">{product.name}</p>
            <p className="m-0 mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#475569]">
              {product.sku} <TrackingTag product={product} />
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {quantity !== null && quantity !== 0 && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                quantity > 0 ? 'bg-[#E6F4EA] text-[#1E3A2F]' : 'bg-[#FFEDE3] text-[#904D00]'
              }`}
            >
              {quantity > 0 ? <MdArrowUpward aria-hidden="true" /> : <MdArrowDownward aria-hidden="true" />}
              {quantity > 0 ? `+${quantity}` : quantity}
            </span>
          )}
          <button
            type="button"
            aria-label={`Remove line ${index + 1}`}
            onClick={onRemove}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F4F7FA]"
          >
            <MdClose aria-hidden="true" className="text-xl" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor={`qty-${line.key}`} required>
            Quantity Change
          </FieldLabel>
          <input
            id={`qty-${line.key}`}
            type="number"
            step="1"
            placeholder="e.g. 10 or -3"
            value={line.qty}
            onChange={(event) => onChange({ qty: event.target.value })}
            className={`${inputClass} ${exceeds || errors.qty ? 'border-[#BF0715]' : ''}`}
          />
          {exceeds ? (
            <FieldError>Exceeds sellable stock ({sellable} available)</FieldError>
          ) : (
            <FieldError>{errors.qty}</FieldError>
          )}
          {!exceeds && !errors.qty && sellable !== null && (
            <p className="mb-0 mt-1 text-xs text-[#64748B]">Currently sellable: {sellable}</p>
          )}
        </div>

        {product.tracksBatches && (
          <div className="grid grid-cols-1 gap-4">
            <div>
              <FieldLabel htmlFor={`batch-${line.key}`} required>
                Batch Number
              </FieldLabel>
              <input
                id={`batch-${line.key}`}
                type="text"
                list={`batches-${line.key}`}
                maxLength={50}
                placeholder="Batch number"
                value={line.batchNumber}
                onChange={(event) => onChange({ batchNumber: event.target.value })}
                className={`${inputClass} ${errors.batchNumber ? 'border-[#BF0715]' : ''}`}
              />
              <datalist id={`batches-${line.key}`}>
                {(batches.data ?? []).map((batch) => (
                  <option key={batch.id} value={batch.batchNumber} />
                ))}
              </datalist>
              <FieldError>{errors.batchNumber}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor={`expiry-${line.key}`}>Expiry Date</FieldLabel>
              <input
                id={`expiry-${line.key}`}
                type="date"
                disabled={Boolean(existing)}
                value={existing ? (existing.expirationDate ?? '') : line.expiry}
                onChange={(event) => onChange({ expiry: event.target.value })}
                className={inputClass}
              />
              {existing && <p className="mb-0 mt-1 text-xs text-[#64748B]">Existing batch: its expiry date is kept.</p>}
            </div>
          </div>
        )}
      </div>

      {product.tracksSerials && (
        <div className="mt-4">
          <FieldLabel htmlFor={`serials-${line.key}`} required>
            Serial Numbers
          </FieldLabel>
          <textarea
            id={`serials-${line.key}`}
            rows={3}
            placeholder="Enter serial numbers separated by commas or new lines"
            value={line.serials}
            onChange={(event) => onChange({ serials: event.target.value })}
            className={`${inputClass} h-auto py-2 ${errors.serials ? 'border-[#BF0715]' : ''}`}
          />
          <p className="mb-0 mt-1 text-xs text-[#64748B]">
            {serialCount} serial number{serialCount === 1 ? '' : 's'} entered
            {quantity ? ` · ${Math.abs(quantity)} expected` : ''}
          </p>
          <FieldError>{errors.serials}</FieldError>
        </div>
      )}

      {errors.general && <FieldError>{errors.general}</FieldError>}
    </div>
  )
}
