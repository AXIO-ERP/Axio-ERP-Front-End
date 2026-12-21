import { useState } from 'react'
import { useHasPermission } from '@/features/auth/usePermission.js'
import {
  useCreateWarehouse,
  useDeactivateWarehouse,
  useWarehouses,
} from '@/features/inventory/catalog/hooks.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import {
  Btn,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  Modal,
  inputClass,
  tdClass,
  thClass,
} from '@/shared/ui/primitives.jsx'

const EMPTY_LIST = []

const ICON_PATHS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M3 15h18"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
}

function Icon({ name, className = 'h-[18px] w-[18px]' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  )
}

function apiError(error, preferredFields = []) {
  const envelope = error?.response?.data?.error
  let detail
  for (const name of preferredFields) {
    detail = envelope?.details?.find((item) =>
      String(item.field ?? '').toLowerCase().endsWith(name),
    )
    if (detail) break
  }
  const network = Boolean(error?.isAxiosError && !error.response)
  return {
    status: error?.response?.status,
    code: envelope?.code,
    message:
      detail?.message ??
      envelope?.message ??
      (network ? 'Couldn’t reach the server.' : null),
  }
}

function StatusBadge({ active, dot = false }) {
  return (
    <span
      className={`inline-flex flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        active ? 'bg-[#E6F4EA] text-[#1E3A2F]' : 'bg-[#EEF2F6] text-[#5B6B7F]'
      }`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#006C4C]' : 'bg-[#5B6B7F]'}`}
        />
      )}
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

function DeactivateButton({ pending, onClick }) {
  return (
    <button
      type="button"
      disabled={pending}
      onClick={onClick}
      className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-[#E5484D]/20 bg-[#FFEDEA] px-3 py-1.5 text-[13px] font-semibold text-[#93000B] transition-colors hover:bg-[#E5484D] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? 'Deactivating…' : 'Deactivate'}
    </button>
  )
}

const EMPTY_FORM = { code: '', name: '', address: '' }

function AddWarehouseModal({ onClose }) {
  const toast = useToast()
  const createWarehouse = useCreateWarehouse()
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState(null)
  const pending = createWarehouse.isPending

  const close = () => {
    if (!pending) onClose()
  }

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    if (error) setError(null)
  }

  const submit = (event) => {
    event.preventDefault()
    if (pending) return
    const code = form.code.trim()
    const name = form.name.trim()
    const address = form.address.trim()

    if (!code) return setError('Warehouse code is required.')
    if (!/^[A-Za-z0-9-]+$/.test(code)) {
      return setError('Warehouse code may contain only letters, digits and hyphens.')
    }
    if (!name) return setError('Warehouse name is required.')
    if (address.length > 300) {
      return setError('Warehouse address must be at most 300 characters.')
    }

    setError(null)
    createWarehouse.mutate(
      { code, name, address: address || null },
      {
        onSuccess: () => {
          toast('Warehouse created')
          onClose()
        },
        onError: (err) => {
          const api = apiError(err, ['code', 'name', 'address'])
          if (api.code === 'WAREHOUSE_CODE_EXISTS' || api.status === 409) {
            setError('A warehouse with this code already exists (WAREHOUSE_CODE_EXISTS).')
            return
          }
          setError(api.message ?? 'Couldn’t save the warehouse.')
        },
      },
    )
  }

  return (
    <Modal onClose={close}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-bold">Add Warehouse</h2>
        <button
          type="button"
          aria-label="Close modal"
          onClick={close}
          disabled={pending}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#5B6B7F] hover:bg-[#EEF2F6] hover:text-[#0F1B2D] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icon name="close" />
        </button>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#E5484D]/20 bg-[#FFEDEA] px-3 py-2.5 text-sm text-[#93000B]"
          >
            <Icon name="alert" className="mt-0.5 h-[18px] w-[18px] flex-none text-[#BF0715]" />
            <span className="min-w-0 break-words">{error}</span>
          </div>
        )}

        <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F1B2D]">
          Code
          <input
            required
            autoFocus
            maxLength={20}
            value={form.code}
            onChange={update('code')}
            placeholder="e.g. WH-DELTA"
            className={`${inputClass} font-mono uppercase placeholder:normal-case placeholder:text-[#8A99AD]`}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F1B2D]">
          Name
          <input
            required
            maxLength={200}
            value={form.name}
            onChange={update('name')}
            placeholder="e.g. Delta Cold Storage"
            className={`${inputClass} placeholder:text-[#8A99AD]`}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F1B2D]">
          Address
          <input
            maxLength={300}
            value={form.address}
            onChange={update('address')}
            placeholder="e.g. 10th of Ramadan Industrial Zone"
            className={`${inputClass} placeholder:text-[#8A99AD]`}
          />
        </label>

        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
          <Btn onClick={close} disabled={pending}>
            Cancel
          </Btn>
          <Btn type="submit" variant="primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save Warehouse'}
          </Btn>
        </div>
      </form>
    </Modal>
  )
}

export default function WarehousesPage() {
  const toast = useToast()
  const canCreate = useHasPermission('inventory.warehouse.create')
  const canUpdate = useHasPermission('inventory.warehouse.update')
  const [view, setView] = useState('cards')
  const [addOpen, setAddOpen] = useState(false)
  const [deactivateError, setDeactivateError] = useState(null)

  const warehousesQuery = useWarehouses(true)
  const deactivateWarehouse = useDeactivateWarehouse()
  const warehouses = warehousesQuery.data?.items ?? EMPTY_LIST

  const listError = warehousesQuery.isError && !warehousesQuery.data
  const errorInfo = listError ? apiError(warehousesQuery.error) : null

  const handleDeactivate = (warehouse) => {
    if (deactivateWarehouse.isPending) return
    setDeactivateError(null)
    deactivateWarehouse.mutate(warehouse.id, {
      onSuccess: () => {
        setDeactivateError(null)
        toast('Warehouse deactivated')
      },
      onError: (err) => {
        const api = apiError(err, ['name'])
        const title =
          api.code === 'WAREHOUSE_HAS_STOCK'
            ? 'Cannot deactivate warehouse with active stock (WAREHOUSE_HAS_STOCK)'
            : 'Cannot deactivate warehouse'
        setDeactivateError({
          title,
          message: api.message ?? 'Couldn’t deactivate warehouse.',
        })
        toast(`Couldn’t deactivate warehouse: ${api.message ?? 'request failed'}`)
      },
    })
  }

  const viewSwitch = (
    <div
      role="group"
      aria-label="Warehouse view"
      className="inline-flex items-center rounded-lg border border-[#E4E9F1] bg-[#EEF2F6] p-1"
    >
      <button
        type="button"
        aria-pressed={view === 'cards'}
        onClick={() => setView('cards')}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          view === 'cards'
            ? 'border border-[#E4E9F1] bg-white text-[#0F1B2D] shadow-sm'
            : 'border border-transparent text-[#5B6B7F] hover:text-[#0F1B2D]'
        }`}
      >
        <Icon name="grid" className="h-4 w-4" />
        Card View
      </button>
      <button
        type="button"
        aria-pressed={view === 'table'}
        onClick={() => setView('table')}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          view === 'table'
            ? 'border border-[#E4E9F1] bg-white text-[#0F1B2D] shadow-sm'
            : 'border border-transparent text-[#5B6B7F] hover:text-[#0F1B2D]'
        }`}
      >
        <Icon name="table" className="h-4 w-4" />
        Table View
      </button>
    </div>
  )

  return (
    <div className="min-w-0">
      <PageHead
        title="Warehouses"
        subtitle="Manage inventory storage locations."
        actions={
          <>
            {viewSwitch}
            {canCreate && (
              <Btn variant="primary" onClick={() => setAddOpen(true)}>
                + Add Warehouse
              </Btn>
            )}
          </>
        }
      />

      {deactivateError && (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-[#E5484D]/20 bg-[#FFEDEA] px-4 py-3"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <Icon name="alert" className="mt-0.5 h-5 w-5 flex-none text-[#BF0715]" />
            <div className="min-w-0">
              <p className="m-0 break-words text-[15px] font-semibold text-[#93000B]">
                {deactivateError.title}
              </p>
              <p className="m-0 mt-1 break-words text-sm text-[#93000B]">
                {deactivateError.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setDeactivateError(null)}
            className="grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg text-[#93000B] hover:bg-[#E5484D]/10"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}

      {listError ? (
        errorInfo?.status === 403 ? (
          <InPlaceMessage tone="muted" message={NO_PERMISSION} />
        ) : (
          <InPlaceMessage message={LOAD_ERROR} onRetry={() => warehousesQuery.refetch()} />
        )
      ) : warehousesQuery.isPending ? (
        <div className="rounded-xl border border-[#E4E9F1] bg-white p-8 text-center text-[#5B6B7F]">
          Loading warehouses…
        </div>
      ) : warehouses.length === 0 ? (
        <InPlaceMessage tone="muted" message="No warehouses yet." />
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {warehouses.map((warehouse) => {
            const pending =
              deactivateWarehouse.isPending &&
              deactivateWarehouse.variables === warehouse.id
            return (
              <article
                key={warehouse.id}
                className="flex h-full min-w-0 flex-col justify-between gap-4 rounded-xl border border-[#E4E9F1] bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="m-0 break-all font-mono text-xs text-[#5B6B7F]">
                      {warehouse.code}
                    </p>
                    <h2 className="m-0 mt-1 break-words text-[18px] font-bold leading-snug">
                      {warehouse.name}
                    </h2>
                    <p className="m-0 mt-1 break-words text-sm text-[#5B6B7F]">
                      {warehouse.address || 'No address specified'}
                    </p>
                  </div>
                  <StatusBadge active={warehouse.isActive} dot />
                </div>
                {(canUpdate || !warehouse.isActive) && (
                  <div className="flex items-center justify-end border-t border-[#E4E9F1] pt-4">
                    {warehouse.isActive ? (
                      <DeactivateButton
                        pending={pending}
                        onClick={() => handleDeactivate(warehouse)}
                      />
                    ) : (
                      <span className="text-xs text-[#5B6B7F]">Deactivated</span>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="max-w-full overflow-x-auto rounded-xl border border-[#E4E9F1] bg-white">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr>
                <th className={thClass}>Code</th>
                <th className={thClass}>Name</th>
                <th className={thClass}>Address</th>
                <th className={thClass}>Status</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {warehouses.map((warehouse) => {
                const pending =
                  deactivateWarehouse.isPending &&
                  deactivateWarehouse.variables === warehouse.id
                return (
                  <tr key={warehouse.id} className="hover:bg-[#F8FAFD]">
                    <td className={`${tdClass} whitespace-nowrap font-mono text-xs text-[#5B6B7F]`}>
                      {warehouse.code}
                    </td>
                    <td className={`${tdClass} break-words font-medium`}>
                      {warehouse.name}
                    </td>
                    <td className={`${tdClass} break-words text-[#5B6B7F]`}>
                      {warehouse.address || 'No address specified'}
                    </td>
                    <td className={`${tdClass} whitespace-nowrap`}>
                      <StatusBadge active={warehouse.isActive} />
                    </td>
                    <td className={`${tdClass} whitespace-nowrap text-right`}>
                      {warehouse.isActive ? (
                        canUpdate ? (
                          <DeactivateButton
                            pending={pending}
                            onClick={() => handleDeactivate(warehouse)}
                          />
                        ) : (
                          '—'
                        )
                      ) : (
                        <span className="text-xs text-[#5B6B7F]">Deactivated</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {addOpen && <AddWarehouseModal onClose={() => setAddOpen(false)} />}
    </div>
  )
}
