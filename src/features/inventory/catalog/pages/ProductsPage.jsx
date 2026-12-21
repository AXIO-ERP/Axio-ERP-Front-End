import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listStockLevels } from '@/api/stockControlApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import {
  useCategories,
  useDeleteProduct,
  useProducts,
  useSetProductActive,
} from '@/features/inventory/catalog/hooks.js'
import RowMenu from '@/features/users/RowMenu.jsx'
import PageHead from '@/shared/layout/PageHead.jsx'
import FilterDropdown from '@/shared/ui/FilterDropdown.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import {
  Btn,
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  Modal,
  NO_PERMISSION,
  Pill,
  inputClass,
} from '@/shared/ui/primitives.jsx'

const PAGE_SIZE = 10
const EMPTY_LIST = []
const ALL_CATEGORIES = 'All categories'
const STATUS_OPTIONS = ['All statuses', 'Active', 'Inactive']
const SORT_OPTIONS = {
  'Name (A–Z)': 'name',
  'Name (Z–A)': '-name',
  'SKU (A–Z)': 'sku',
  'Price (low–high)': 'price',
  'Price (high–low)': '-price',
}
const SORT_LABELS = Object.keys(SORT_OPTIONS)
const cellClass = 'border-t border-[#E4E9F1] px-2 py-2 align-middle text-[12.5px] min-[1500px]:px-3 min-[1500px]:py-[10px] min-[1500px]:text-[13px]'
const nowrapCell = `${cellClass} whitespace-nowrap`
const headCell =
  'bg-[#EEF3FB] px-2 py-2 text-left text-[11px] uppercase tracking-[.04em] text-[#5B6B7F] min-[1500px]:px-3 min-[1500px]:py-[10px] min-[1500px]:text-xs'

const money = (amount, currency) => `${Number(amount ?? 0).toFixed(2)} ${currency ?? ''}`.trim()

function apiError(error) {
  const envelope = error?.response?.data?.error
  const network = Boolean(error?.isAxiosError && !error.response)
  return {
    status: error?.response?.status,
    code: envelope?.code,
    message: envelope?.message ?? (network ? 'Couldn’t reach the server.' : null),
  }
}

// The table stays a table on desktop (compact padding and wrapping as the window narrows, fits from ~1220px) and only becomes cards below that.
const TABLE_VIEW = 'hidden min-[1220px]:block'
const CARD_VIEW = 'min-[1220px]:hidden'

function CardField({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">{label}</p>
      <p className="m-0 mt-1 break-words text-[13px] font-semibold text-[#0F1B2D]">{value}</p>
    </div>
  )
}

function TrackingChip({ label, on }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
        on ? 'bg-[#E6F4EA] text-[#1E3A2F]' : 'bg-[#EEF2F6] text-[#5B6B7F]'
      }`}
    >
      <span
        className={`inline-block h-1.5 w-1.5 flex-none rounded-full ${on ? 'bg-[#006C4C]' : 'bg-[#9AA7B8]'}`}
      />
      {label}: {on ? 'Yes' : 'No'}
    </span>
  )
}

function RowActions({ product, canUpdate, onView, onEdit, onToggleActive, onDelete }) {
  const items = [{ label: 'View Details', onSelect: onView }]
  if (canUpdate) {
    items.push(
      { label: 'Edit', onSelect: onEdit },
      { label: product.isActive ? 'Deactivate' : 'Activate', onSelect: onToggleActive },
      { label: 'Delete', onSelect: onDelete },
    )
  }
  return <RowMenu items={items} label={`Actions for ${product.name}`} />
}

function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

function pageButtons(current, total) {
  const numbers = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b)
  const items = []
  numbers.forEach((n, index) => {
    if (index > 0 && n - numbers[index - 1] > 1) items.push(`gap-${n}`)
    items.push(n)
  })
  return items
}

const pagerButton =
  'min-w-8 cursor-pointer rounded-lg border px-[10px] py-1 disabled:cursor-not-allowed disabled:opacity-50'

function Pager({ page, totalPages, onPage }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className={`${pagerButton} border-[#E4E9F1] bg-white`}
      >
        ‹
      </button>
      {pageButtons(page, totalPages).map((item) =>
        typeof item === 'string' ? (
          <span key={item} className="px-1 text-[#5B6B7F]">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPage(item)}
            className={`${pagerButton} ${
              item === page
                ? 'border-[#60D9A7] bg-[#60D9A7] font-semibold text-[#06251A]'
                : 'border-[#E4E9F1] bg-white'
            }`}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        className={`${pagerButton} border-[#E4E9F1] bg-white`}
      >
        ›
      </button>
    </div>
  )
}

export default function ProductsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const canReadCategories = useHasPermission('inventory.category.read')
  const canReadStock = useHasPermission('inventory.stock.read')
  const canCreate = useHasPermission('inventory.product.create')
  const canUpdate = useHasPermission('inventory.product.update')
  const setProductActive = useSetProductActive()
  const deleteProduct = useDeleteProduct()
  const openProduct = (id) => navigate(`/inventory/products/${id}`)

  const [blockedDelete, setBlockedDelete] = useState(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES)
  const [statusFilter, setStatusFilter] = useState(STATUS_OPTIONS[0])
  const [sort, setSort] = useState(SORT_LABELS[0])
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounced(search)

  const categoriesQuery = useCategories(canReadCategories)
  const categories = categoriesQuery.data?.items ?? EMPTY_LIST

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  )
  const categoryOptions = useMemo(
    () => [ALL_CATEGORIES, ...categories.map((category) => category.name)],
    [categories],
  )
  const categoryId =
    categoryFilter === ALL_CATEGORIES
      ? undefined
      : categories.find((category) => category.name === categoryFilter)?.id

  const productsQuery = useProducts({
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch.trim() || undefined,
    sort: SORT_OPTIONS[sort],
    categoryId,
    isActive: statusFilter === 'Active' ? true : statusFilter === 'Inactive' ? false : undefined,
  })

  const products = productsQuery.data?.items ?? EMPTY_LIST
  const total = productsQuery.data?.meta?.totalCount ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const from = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const to = Math.min(currentPage * PAGE_SIZE, total)

  const listError = productsQuery.isError && !productsQuery.data

  const handleToggleActive = (product) => {
    if (setProductActive.isPending) return
    const next = !product.isActive
    setProductActive.mutate(
      { id: product.id, active: next },
      {
        onSuccess: () => toast(next ? 'Product activated' : 'Product deactivated'),
        onError: (error) => {
          const api = apiError(error)
          toast(
            `Couldn’t ${next ? 'activate' : 'deactivate'} product: ${api.message ?? 'request failed'}`,
          )
        },
      },
    )
  }

  const handleDelete = (product) => {
    if (deleteProduct.isPending) return
    deleteProduct.mutate(product.id, {
      onSuccess: () => {
        toast(`Product deleted: ${product.name}`)
        if (products.length === 1 && page > 1) setPage((current) => Math.max(1, current - 1))
      },
      onError: async (error) => {
        const api = apiError(error)
        if (api.status === 409 && api.code === 'PRODUCT_HAS_STOCK') {
          let message =
            'This product still has stock on hand. Adjust stock to zero before deleting it.'
          if (canReadStock) {
            try {
              const levels = await listStockLevels({
                productId: product.id,
                page: 1,
                pageSize: 100,
              })
              const onHand = (levels.items ?? []).reduce(
                (sum, row) => sum + Number(row.quantityOnHand ?? 0),
                0,
              )
              if (onHand > 0) {
                message = `This product still has ${onHand} ${onHand === 1 ? 'unit' : 'units'} on hand. Adjust stock to zero before deleting it.`
              }
            } catch {
              // keep the generic conflict message
            }
          }
          setBlockedDelete({ product, message })
          return
        }
        toast(`Couldn’t delete product: ${api.message ?? 'request failed'}`)
      },
    })
  }

  const rowActions = (product) => (
    <RowActions
      product={product}
      canUpdate={canUpdate}
      onView={() => openProduct(product.id)}
      onEdit={() => navigate(`/inventory/products/${product.id}/edit`)}
      onToggleActive={() => handleToggleActive(product)}
      onDelete={() => handleDelete(product)}
    />
  )

  let body
  let cards
  if (productsQuery.isPending) {
    body = (
      <tr>
        <td colSpan={11} className={`${cellClass} text-center text-[#5B6B7F]`}>
          Loading…
        </td>
      </tr>
    )
    cards = <p className="m-0 p-4 text-center text-[#5B6B7F]">Loading…</p>
  } else if (products.length === 0) {
    body = (
      <tr>
        <td colSpan={11} className={`${cellClass} text-center text-[#5B6B7F]`}>
          No records match your filters.
        </td>
      </tr>
    )
    cards = <p className="m-0 p-4 text-center text-[#5B6B7F]">No records match your filters.</p>
  } else {
    body = products.map((product) => (
      <tr
        key={product.id}
        onClick={() => openProduct(product.id)}
        className="cursor-pointer hover:[&>td]:bg-[#EEF3FB]"
      >
        <td className={nowrapCell}>
          <b>{product.sku}</b>
        </td>
        <td className={`${cellClass} break-words`}>{product.name}</td>
        <td className={`${cellClass} break-words`}>{categoryById.get(product.categoryId) ?? '—'}</td>
        <td className={nowrapCell}>{product.barcode || '—'}</td>
        <td className={nowrapCell}>{money(product.unitPrice, product.currencyCode)}</td>
        <td className={nowrapCell}>{money(product.unitCost, product.currencyCode)}</td>
        <td className={nowrapCell}>{product.minStockLevel}</td>
        <td className={nowrapCell}>{product.tracksBatches ? 'Yes' : 'No'}</td>
        <td className={nowrapCell}>{product.tracksSerials ? 'Yes' : 'No'}</td>
        <td className={nowrapCell}>
          <Pill tone={product.isActive ? 'ok' : 'bad'}>
            {product.isActive ? 'Active' : 'Inactive'}
          </Pill>
        </td>
        <td className={nowrapCell}>
          {rowActions(product)}
        </td>
      </tr>
    ))

    cards = products.map((product) => (
      <article
        key={product.id}
        onClick={() => openProduct(product.id)}
        className="flex cursor-pointer flex-col gap-3 rounded-xl border border-[#E4E9F1] bg-white p-4 transition-colors hover:border-[#60D9A7] hover:shadow-[0_6px_16px_rgba(15,27,45,.06)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-md bg-[#EEF2F6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#3D4C60]">
                {product.sku}
              </span>
              <Pill tone={product.isActive ? 'ok' : 'bad'}>
                {product.isActive ? 'Active' : 'Inactive'}
              </Pill>
            </div>
            <h3 className="m-0 mt-2 break-words text-[16px] font-bold leading-snug text-[#0F1B2D]">
              {product.name}
            </h3>
            <p className="m-0 mt-1 break-words text-[12.5px] text-[#5B6B7F]">
              <span className="font-semibold text-[#4A5A6E]">Category:</span>{' '}
              {categoryById.get(product.categoryId) ?? '—'}
            </p>
          </div>
          {rowActions(product)}
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E4E9F1] bg-[#F8FAFD] p-3 min-[560px]:grid-cols-3">
          <CardField label="Unit price" value={money(product.unitPrice, product.currencyCode)} />
          <CardField label="Unit cost" value={money(product.unitCost, product.currencyCode)} />
          <div className="col-span-2 min-[560px]:col-span-1">
            <CardField label="Min stock" value={product.minStockLevel} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E9F1] pt-3">
          <div className="min-w-0">
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-[#4A5A6E]">
              Barcode
            </p>
            <p className="m-0 mt-1 break-all font-mono text-xs font-medium text-[#0F1B2D]">
              {product.barcode || '—'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <TrackingChip label="Batches" on={product.tracksBatches} />
            <TrackingChip label="Serials" on={product.tracksSerials} />
          </div>
        </div>
      </article>
    ))
  }

  return (
    <>
      <PageHead
        title="Products"
        subtitle="Manage the product catalogue, pricing and tracking."
        actions={
          canCreate ? (
            <Btn variant="primary" onClick={() => navigate('/inventory/products/new')}>
              + Create Product
            </Btn>
          ) : undefined
        }
      />

      {listError ? (
        productsQuery.error?.response?.status === 403 ? (
          <InPlaceMessage tone="muted" message={NO_PERMISSION} />
        ) : (
          <InPlaceMessage message={LOAD_ERROR} onRetry={() => productsQuery.refetch()} />
        )
      ) : (
        <Card>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input
              type="search"
              aria-label="Search products"
              placeholder="Search name, exact SKU or barcode…"
              value={search}
              maxLength={100}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              className={`${inputClass} min-w-[200px] flex-1`}
            />
            <span title={canReadCategories ? undefined : NO_PERMISSION}>
              <FilterDropdown
                icon="layers"
                options={categoryOptions}
                value={categoryFilter}
                interactive={canReadCategories && categories.length > 0}
                onChange={(value) => {
                  setCategoryFilter(value)
                  setPage(1)
                }}
              />
            </span>
            <FilterDropdown
              icon="status"
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value)
                setPage(1)
              }}
            />
            <FilterDropdown
              icon="sort"
              options={SORT_LABELS}
              value={sort}
              onChange={(value) => {
                setSort(value)
                setPage(1)
              }}
            />
          </div>

          <div className={`overflow-x-auto ${TABLE_VIEW}`}>
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr>
                  <th className={headCell}>SKU</th>
                  <th className={headCell}>Product</th>
                  <th className={headCell}>Category</th>
                  <th className={headCell}>Barcode</th>
                  <th className={headCell}>Price</th>
                  <th className={headCell}>Cost</th>
                  <th className={headCell}>Min stock</th>
                  <th className={headCell}>Batches</th>
                  <th className={headCell}>Serials</th>
                  <th className={headCell}>Status</th>
                  <th className={headCell} aria-label="Actions" />
                </tr>
              </thead>
              <tbody>{body}</tbody>
            </table>
          </div>

          <div className={`${CARD_VIEW} rounded-xl border border-[#EEF2F6] bg-[#F8FAFD] p-3`}>
            <div
              className={
                products.length > 0 ? 'grid grid-cols-1 gap-3 min-[860px]:grid-cols-2' : ''
              }
            >
              {cards}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[#5B6B7F]">
              Showing {from}–{to} of {total}
            </span>
            <Pager page={currentPage} totalPages={totalPages} onPage={setPage} />
          </div>
        </Card>
      )}

      {blockedDelete && (
        <Modal onClose={() => setBlockedDelete(null)}>
          <h2 className="m-0 break-words text-[18px] font-bold text-[#0F1B2D]">
            Delete “{blockedDelete.product.name}”?
          </h2>
          <p className="m-0 mt-3 break-words text-sm leading-relaxed text-[#5B6B7F]">
            {blockedDelete.message}
          </p>
          <div className="mt-5 flex justify-end">
            <Btn onClick={() => setBlockedDelete(null)}>Close</Btn>
          </div>
        </Modal>
      )}
    </>
  )
}
