import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useHasPermission } from '@/features/auth/usePermission.js'
import {
  useCategories,
  useProduct,
  useProductMovements,
  useProductStock,
  useSetProductActive,
  useWarehouses,
} from '@/features/inventory/catalog/hooks.js'
import { formatDateTime } from '@/shared/format.js'
import {
  Btn,
  Card,
  InPlaceMessage,
  KeyValue,
  LOAD_ERROR,
  NO_PERMISSION,
  Pill,
  tdClass,
  thClass,
} from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'

const EMPTY_LIST = []
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const cellClass = `${tdClass} whitespace-nowrap`
const TABLE_VIEW = 'hidden overflow-x-auto lg:block'
const LIST_VIEW = 'lg:hidden'

const money = (amount, currency) => `${Number(amount ?? 0).toFixed(2)} ${currency ?? ''}`.trim()

function InfoField({ label, value, strong = false }) {
  return (
    <div className="min-w-0">
      <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">{label}</p>
      <p className={`m-0 mt-1 break-words text-[13px] text-[#0F1B2D] ${strong ? 'font-semibold' : ''}`}>
        {value}
      </p>
    </div>
  )
}

function StatCard({ label, value, note }) {
  return (
    <Card flush>
      <div className="text-[#5B6B7F]">{label}</div>
      <div className="mt-1 text-[28px] font-bold leading-tight">{value}</div>
      <div className="mt-1 text-xs text-[#5B6B7F]">{note}</div>
    </Card>
  )
}

// Shared loading / error / 403 state for the stock and movements cards.
function QueryState({ query, allowed, children }) {
  if (!allowed) return <p className="m-0 text-[#5B6B7F]">{NO_PERMISSION}</p>
  if (query.isPending) return <p className="m-0 text-[#5B6B7F]">Loading…</p>
  if (query.isError) {
    return query.error?.response?.status === 403 ? (
      <p className="m-0 text-[#5B6B7F]">{NO_PERMISSION}</p>
    ) : (
      <InPlaceMessage message={LOAD_ERROR} onRetry={() => query.refetch()} />
    )
  }
  return children
}

function BackToProducts() {
  const navigate = useNavigate()
  return <Btn onClick={() => navigate('/inventory/products')}>Back to Products</Btn>
}

export default function ProductDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const validId = UUID_RE.test(id ?? '')

  const canUpdate = useHasPermission('inventory.product.update')
  const canReadCategories = useHasPermission('inventory.category.read')
  const canReadWarehouses = useHasPermission('inventory.warehouse.read')
  const canReadStock = useHasPermission('inventory.stock.read')
  const canReadMovements = useHasPermission('inventory.movement.read')

  const productId = validId ? id : null
  const productQuery = useProduct(productId)
  const categoriesQuery = useCategories(canReadCategories)
  const warehousesQuery = useWarehouses(canReadWarehouses)
  const stockQuery = useProductStock(productId, canReadStock)
  const movementsQuery = useProductMovements(productId, canReadMovements)
  const setActive = useSetProductActive()

  const categories = categoriesQuery.data?.items ?? EMPTY_LIST
  const warehouses = warehousesQuery.data?.items ?? EMPTY_LIST
  const stockRows = stockQuery.data?.items ?? EMPTY_LIST
  const movements = movementsQuery.data?.items ?? EMPTY_LIST

  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  )
  const warehouseById = useMemo(
    () => new Map(warehouses.map((warehouse) => [warehouse.id, warehouse])),
    [warehouses],
  )
  const stockCodeById = useMemo(
    () => new Map(stockRows.map((row) => [row.warehouseId, row.warehouseCode])),
    [stockRows],
  )

  if (!validId) {
    return (
      <>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E9F1] bg-white p-5">
          <div>
            <h1 className="m-0 text-[26px] font-bold">Product details</h1>
            <p className="m-0 mt-1 text-[#5B6B7F]">Not found</p>
          </div>
          <BackToProducts />
        </div>
        <InPlaceMessage tone="muted" message="This product was not found." />
      </>
    )
  }

  if (productQuery.isPending) return <p className="text-[#5B6B7F]">Loading…</p>

  if (productQuery.isError) {
    const status = productQuery.error?.response?.status
    if (status === 404) {
      return (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E9F1] bg-white p-5">
            <div>
              <h1 className="m-0 text-[26px] font-bold">Product details</h1>
              <p className="m-0 mt-1 text-[#5B6B7F]">Not found</p>
            </div>
            <BackToProducts />
          </div>
          <InPlaceMessage tone="muted" message="This product was not found." />
        </>
      )
    }
    if (status === 403) return <InPlaceMessage tone="muted" message={NO_PERMISSION} />
    return <InPlaceMessage message={LOAD_ERROR} onRetry={() => productQuery.refetch()} />
  }

  const product = productQuery.data
  const categoryName = canReadCategories ? (categoryNameById.get(product.categoryId) ?? '—') : '—'

  const stockLoaded = canReadStock && stockQuery.isSuccess
  const movementsLoaded = canReadMovements && movementsQuery.isSuccess
  const stockPending = canReadStock && stockQuery.isPending

  const onHand = stockRows.reduce((sum, row) => sum + row.quantityOnHand, 0)
  const reserved = stockRows.reduce((sum, row) => sum + row.quantityReserved, 0)
  const sellable = stockRows.reduce((sum, row) => sum + row.quantitySellable, 0)
  const movementTotal = movementsQuery.data?.meta?.totalCount ?? movements.length

  const stockNote = (text) => (stockLoaded ? text : stockPending ? 'Loading…' : '—')
  const warehouseCodeOf = (warehouseId) =>
    warehouseById.get(warehouseId)?.code ?? stockCodeById.get(warehouseId) ?? '—'
  const warehouseNameOf = (warehouseId) => warehouseById.get(warehouseId)?.name ?? null
  const warehouseLabel = (row) => {
    const name = warehouseById.get(row.warehouseId)?.name
    return name ? `${row.warehouseCode} · ${name}` : row.warehouseCode
  }

  const margin =
    product.unitPrice > 0
      ? `${(((product.unitPrice - product.unitCost) / product.unitPrice) * 100).toFixed(1)}%`
      : null
  const priceNote = `Cost: ${money(product.unitCost, product.currencyCode)}${margin ? ` (${margin} margin)` : ''}`

  function toggleActive() {
    const next = !product.isActive
    const action = next ? 'activate' : 'deactivate'
    setActive.mutate(
      { id: product.id, active: next },
      {
        onSuccess: () => toast(next ? 'Product activated' : 'Product deactivated'),
        onError: (error) => {
          const message = error?.response?.data?.error?.message
          toast(message ? `Couldn’t ${action} product: ${message}` : `Couldn’t ${action} product.`)
        },
      },
    )
  }

  const stockBody = (
    <QueryState query={stockQuery} allowed={canReadStock}>
      {stockRows.length === 0 ? (
        <p className="m-0 text-[#5B6B7F]">No stock recorded for this product.</p>
      ) : (
        <>
          <div className={TABLE_VIEW}>
            <table className="w-full min-w-[420px] border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>Warehouse</th>
                  <th className={thClass}>On hand</th>
                  <th className={thClass}>Reserved</th>
                  <th className={thClass}>Sellable</th>
                </tr>
              </thead>
              <tbody>
                {stockRows.map((row) => (
                  <tr key={row.warehouseId}>
                    <td className={cellClass}>
                      <b>{warehouseLabel(row)}</b>
                    </td>
                    <td className={cellClass}>{row.quantityOnHand}</td>
                    <td className={cellClass}>{row.quantityReserved}</td>
                    <td className={cellClass}>
                      <b>{row.quantitySellable}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={`${LIST_VIEW} rounded-xl border border-[#EEF2F6] bg-[#F8FAFD] p-3`}>
            <div className="grid grid-cols-1 gap-3 min-[720px]:grid-cols-2">
              {stockRows.map((row) => (
                <article
                  key={row.warehouseId}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#E4E9F1] bg-white p-4"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-md bg-[#EEF2F6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#3D4C60]">
                      {row.warehouseCode}
                    </span>
                    {warehouseNameOf(row.warehouseId) && (
                      <p className="m-0 min-w-0 break-words text-[15px] font-bold leading-snug text-[#0F1B2D]">
                        {warehouseNameOf(row.warehouseId)}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E4E9F1] bg-[#F8FAFD] p-3">
                    <InfoField label="On hand" value={row.quantityOnHand} />
                    <InfoField label="Reserved" value={row.quantityReserved} />
                    <InfoField label="Sellable" value={row.quantitySellable} strong />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </>
      )}
    </QueryState>
  )

  const movementsBody = (
    <QueryState query={movementsQuery} allowed={canReadMovements}>
      {movements.length === 0 ? (
        <p className="m-0 text-[#5B6B7F]">No stock movements recorded for this product.</p>
      ) : (
        <>
          <div className={TABLE_VIEW}>
            <table className="w-full min-w-[620px] border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>Occurred at</th>
                  <th className={thClass}>Warehouse</th>
                  <th className={thClass}>Type</th>
                  <th className={thClass}>Quantity</th>
                  <th className={thClass}>Reference</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className={cellClass}>{formatDateTime(movement.occurredAtUtc)}</td>
                    <td className={cellClass}>{warehouseCodeOf(movement.warehouseId)}</td>
                    <td className={cellClass}>
                      <Pill>{movement.movementType}</Pill>
                    </td>
                    <td
                      className={`${cellClass} font-semibold ${
                        movement.quantity < 0 ? 'text-[#E5484D]' : 'text-[#0B6B4A]'
                      }`}
                    >
                      {movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity}
                    </td>
                    <td className={cellClass}>{movement.referenceType || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={`${LIST_VIEW} rounded-xl border border-[#EEF2F6] bg-[#F8FAFD] p-3`}>
            <div className="grid grid-cols-1 gap-3 min-[720px]:grid-cols-2">
              {movements.map((movement) => (
                <article
                  key={movement.id}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#E4E9F1] bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill>{movement.movementType}</Pill>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-bold ${
                          movement.quantity < 0
                            ? 'bg-[#FFEDEA] text-[#93000B]'
                            : 'bg-[#E6F4EA] text-[#1E3A2F]'
                        }`}
                      >
                        {movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">
                        Occurred at
                      </p>
                      <p className="m-0 mt-0.5 whitespace-nowrap text-[12px] font-medium text-[#0F1B2D]">
                        {formatDateTime(movement.occurredAtUtc)}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E4E9F1] bg-[#F8FAFD] p-3">
                    <InfoField label="Warehouse" value={warehouseCodeOf(movement.warehouseId)} />
                    <InfoField label="Reference" value={movement.referenceType || '—'} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </>
      )}
    </QueryState>
  )

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E4E9F1] bg-white p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 break-words text-[26px] font-bold">{product.name}</h1>
            <Pill tone={product.isActive ? 'ok' : 'bad'}>
              {product.isActive ? 'Active' : 'Inactive'}
            </Pill>
          </div>
          <p className="m-0 mt-1 break-words text-[#5B6B7F]">
            SKU: <b className="text-[#0F1B2D]">{product.sku}</b> · Category: {categoryName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Btn onClick={() => navigate('/inventory/products')}>Back</Btn>
          {canUpdate && (
            <Btn disabled={setActive.isPending} onClick={toggleActive}>
              {product.isActive ? 'Deactivate' : 'Activate'}
            </Btn>
          )}
          <Btn variant="primary" onClick={() => navigate(`/inventory/products/${product.id}/edit`)}>Edit Product</Btn>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 min-[1100px]:grid-cols-4">
        <StatCard
          label="Unit price"
          value={money(product.unitPrice, product.currencyCode)}
          note={priceNote}
        />
        <StatCard
          label="On hand"
          value={stockLoaded ? onHand : '—'}
          note={stockNote(`Across ${stockRows.length} warehouse${stockRows.length === 1 ? '' : 's'}`)}
        />
        <StatCard
          label="Sellable stock"
          value={stockLoaded ? sellable : '—'}
          note={stockNote(`${reserved} reserved`)}
        />
        <StatCard
          label="Minimum stock"
          value={product.minStockLevel}
          note={
            stockLoaded ? (
              sellable <= product.minStockLevel ? (
                <span className="font-semibold text-[#E5484D]">At or below minimum</span>
              ) : (
                'Healthy stock level'
              )
            ) : stockPending ? (
              'Loading…'
            ) : (
              '—'
            )
          }
        />
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <Card flush>
          <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Basic &amp; pricing information</h3>
          <KeyValue label="SKU">{product.sku}</KeyValue>
          <KeyValue label="Product name">{product.name}</KeyValue>
          <KeyValue label="Category">{categoryName}</KeyValue>
          <KeyValue label="Barcode">{product.barcode || '—'}</KeyValue>
          <KeyValue label="Unit price">{money(product.unitPrice, product.currencyCode)}</KeyValue>
          <KeyValue label="Unit cost">{money(product.unitCost, product.currencyCode)}</KeyValue>
          <KeyValue label="Minimum stock level">{product.minStockLevel}</KeyValue>
        </Card>

        <Card flush>
          <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Tracking &amp; status</h3>
          <KeyValue label="Status">{product.isActive ? 'Active' : 'Inactive'}</KeyValue>
          <KeyValue label="Tracks batches">{product.tracksBatches ? 'Yes' : 'No'}</KeyValue>
          <KeyValue label="Tracks serial numbers">{product.tracksSerials ? 'Yes' : 'No'}</KeyValue>
          <KeyValue label="Total warehouses stocked">{stockLoaded ? stockRows.length : '—'}</KeyValue>
          <KeyValue label="Total stock movements">{movementsLoaded ? movementTotal : '—'}</KeyValue>
        </Card>
      </div>

      <Card>
        <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Stock by warehouse</h3>
        {stockBody}
      </Card>

      <Card>
        <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Recent stock movements</h3>
        {movementsBody}
      </Card>
    </>
  )
}