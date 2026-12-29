import { useState } from 'react'
import { MdClose } from 'react-icons/md'
import { useHasPermission } from '@/features/auth/usePermission.js'
import {
  Dropdown,
  FieldError,
  FieldLabel,
  SecondaryButton,
  TrackingTag,
  inputClass,
} from '@/features/inventory/stock-operations/components/ui.jsx'
import { useBatches, useSerialLedger } from '@/features/inventory/stock-operations/hooks.js'
import { parseQuantity, serialsInWarehouse } from '@/features/inventory/stock-operations/utils.js'

// One product line of the transfer form.
//  - standard: quantity, limited by what is sellable in the source warehouse.
//  - batch: the batch to move plus the quantity (the backend requires an existing batch).
//  - serial: the chosen serial numbers; each one is moved as its own unit.
//    Only serials that the movement ledger places in the source warehouse (and in the chosen
//    batch) are offered; this needs inventory.stock.read and inventory.movement.read.
// `line.serials` holds the chosen serials as { id, value }. `sellable` is null when unknown.
export default function TransferLineCard({ index, line, sellable, warehouseId, errors, onChange, onRemove }) {
  const { product } = line
  const [picking, setPicking] = useState(false)
  const batches = useBatches(product.id, product.tracksBatches)
  const canReadStock = useHasPermission('inventory.stock.read')
  const canReadSerials = useHasPermission('inventory.movement.read') && canReadStock
  const needsBatch = product.tracksBatches && !line.batchId
  const ledger = useSerialLedger(product.id, warehouseId, product.tracksSerials && picking)
  const available = ledger.data && !needsBatch ? serialsInWarehouse(ledger.data, product.tracksBatches ? line.batchId : undefined) : undefined

  const quantity = product.tracksSerials ? line.serials.length : parseQuantity(line.qty)
  const exceeds = quantity !== null && sellable !== null && quantity > sellable

  const batchOptions = (batches.data ?? []).map((batch) => ({
    value: batch.id,
    label: `${batch.batchNumber}${batch.expirationDate ? ` · expires ${batch.expirationDate}` : ''}`,
  }))

  function toggleSerial(serial) {
    const chosen = line.serials.some((item) => item.id === serial.id)
    onChange({
      serials: chosen
        ? line.serials.filter((item) => item.id !== serial.id)
        : [...line.serials, { id: serial.id, value: serial.serialValue }],
    })
  }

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
              {sellable !== null && <span>· {sellable} sellable in source</span>}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label={`Remove line ${index + 1}`}
          onClick={onRemove}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F4F7FA]"
        >
          <MdClose aria-hidden="true" className="text-xl" />
        </button>
      </div>

      {product.tracksBatches && (
        <div className="mt-4">
          <FieldLabel htmlFor={`batch-${line.key}`} required>
            Batch
          </FieldLabel>
          {!canReadStock ? (
            <p className="m-0 text-sm text-[#BF0715]">You don’t have permission to view batches.</p>
          ) : batches.isError ? (
            <p className="m-0 text-sm text-[#BF0715]">Couldn’t load batches.</p>
          ) : (
            <Dropdown
              id={`batch-${line.key}`}
              value={line.batchId}
              options={batchOptions}
              placeholder="Select a batch..."
              invalid={Boolean(errors.batchId)}
              onChange={(value) => onChange({ batchId: value, serials: [] })}
            />
          )}
          <FieldError>{errors.batchId}</FieldError>
        </div>
      )}

      {product.tracksSerials ? (
        <div className="mt-4">
          <FieldLabel>Selected Serial Numbers</FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            {line.serials.length === 0 && <span className="text-sm text-[#64748B]">None selected</span>}
            {line.serials.map((serial) => (
              <span key={serial.id} className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-1 text-xs font-semibold text-[#1E3A2F]">
                {serial.value}
                <button type="button" aria-label={`Remove ${serial.value}`} onClick={() => toggleSerial({ id: serial.id })} className="cursor-pointer">
                  <MdClose aria-hidden="true" />
                </button>
              </span>
            ))}
            {canReadSerials && (
              <SecondaryButton className="h-8 px-3 text-xs" disabled={!warehouseId} onClick={() => setPicking((open) => !open)}>
                {picking ? 'Hide serial list' : 'Choose serial numbers'}
              </SecondaryButton>
            )}
          </div>
          {!canReadSerials && (
            <p className="mb-0 mt-2 text-sm text-[#BF0715]">
              Choosing serial numbers needs permission to view stock and stock movements.
            </p>
          )}
          {canReadSerials && !warehouseId && <p className="mb-0 mt-2 text-xs text-[#64748B]">Select a source warehouse first.</p>}

          {picking && warehouseId && (
            <div className="mt-3 max-h-48 overflow-auto rounded-lg border border-[#E2E8F0] p-2">
              {needsBatch ? (
                <p className="m-0 px-2 py-1 text-sm text-[#64748B]">Select a batch first.</p>
              ) : ledger.isError ? (
                <p className="m-0 px-2 py-1 text-sm text-[#BF0715]">Couldn’t load serial numbers.</p>
              ) : ledger.isPending ? (
                <p className="m-0 px-2 py-1 text-sm text-[#64748B]">Loading…</p>
              ) : available.length === 0 ? (
                <p className="m-0 px-2 py-1 text-sm text-[#64748B]">No serial numbers in this warehouse.</p>
              ) : (
                available.map((serial) => (
                  <label key={serial.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[#F4F7FA]">
                    <input
                      type="checkbox"
                      checked={line.serials.some((item) => item.id === serial.id)}
                      onChange={() => toggleSerial(serial)}
                    />
                    {serial.serialValue}
                  </label>
                ))
              )}
            </div>
          )}
          <FieldError>{errors.serials}</FieldError>
          {exceeds && <FieldError>Exceeds sellable stock ({sellable} available)</FieldError>}
        </div>
      ) : (
        <div className="mt-4 max-w-xs">
          <FieldLabel htmlFor={`qty-${line.key}`} required>
            Quantity
          </FieldLabel>
          <input
            id={`qty-${line.key}`}
            type="number"
            min="1"
            step="1"
            placeholder="Quantity to move"
            value={line.qty}
            onChange={(event) => onChange({ qty: event.target.value })}
            className={`${inputClass} ${exceeds || errors.qty ? 'border-[#BF0715]' : ''}`}
          />
          {exceeds ? <FieldError>Exceeds sellable stock ({sellable} available)</FieldError> : <FieldError>{errors.qty}</FieldError>}
        </div>
      )}

      {errors.general && <FieldError>{errors.general}</FieldError>}
    </div>
  )
}
