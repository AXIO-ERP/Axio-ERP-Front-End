import { useEffect, useRef, useState } from 'react'
import { MdAdd, MdSearch } from 'react-icons/md'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { useProductSearch, useStockLevels } from '@/features/inventory/stock-operations/hooks.js'
import { FieldLabel, PrimaryButton, TrackingTag } from '@/features/inventory/stock-operations/components/ui.jsx'

const STOCK_PAGE = 100 // stock rows loaded per lookup (the API maximum)

function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

// Search box + results + "Add Line". Results are active products; each shows the sellable
// quantity in the chosen warehouse and its tracking type. With `requireStock` (transfers) a
// product with nothing sellable cannot be picked.
export default function ProductPicker({ title, warehouseId, requireStock = false, onAdd }) {
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const root = useRef(null)
  const debounced = useDebounced(term.trim())

  // Not filtered by the typed term: the stock search matches names only, so searching by SKU
  // would otherwise report a stocked product as "0 sellable".
  const stock = useStockLevels(warehouseId)
  const canReadProducts = useHasPermission('inventory.product.read')
  const enabled = Boolean(warehouseId) && canReadProducts
  const products = useProductSearch(debounced, enabled)

  // null while unknown. A product without a stock row has nothing sellable, but only when the
  // stock lookup returned everything (a full page may be missing rows).
  const sellableOf = (productId) => {
    if (!stock.data) return null
    const row = stock.data.find((item) => item.productId === productId)
    if (row) return row.quantitySellable
    return stock.data.length >= STOCK_PAGE ? null : 0
  }

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function add() {
    if (!selected) return
    onAdd(selected)
    setSelected(null)
    setTerm('')
  }

  let list
  if (products.isError) list = <li className="px-3 py-2 text-sm text-[#BF0715]">Couldn’t load products.</li>
  else if (!products.data) list = <li className="px-3 py-2 text-sm text-[#64748B]">Loading…</li>
  else if (products.data.length === 0) list = <li className="px-3 py-2 text-sm text-[#64748B]">No products found.</li>
  else {
    list = products.data.map((product) => {
      const sellable = sellableOf(product.id)
      const blocked = requireStock && sellable === 0
      return (
        <li key={product.id}>
          <button
            type="button"
            role="option"
            aria-selected={selected?.id === product.id}
            disabled={blocked}
            onClick={() => {
              setSelected(product)
              setTerm(`${product.sku} · ${product.name}`)
              setOpen(false)
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-[#F4F7FA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#0F172A]">{product.sku}</span>
              <span className="block truncate text-sm text-[#475569]">{product.name}</span>
            </span>
            <span className="flex flex-none items-center gap-2 text-xs text-[#475569]">
              {sellable === null ? '— sellable' : `${sellable} sellable`}
              <TrackingTag product={product} />
            </span>
          </button>
        </li>
      )
    })
  }

  return (
    <div>
      <FieldLabel htmlFor="product-picker">{title}</FieldLabel>
      <div className="flex flex-wrap items-start gap-3">
        <div ref={root} className="relative min-w-[min(240px,100%)] flex-1">
          <MdSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xl text-[#64748B]" />
          <input
            id="product-picker"
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls="product-picker-list"
            autoComplete="off"
            disabled={!enabled}
            placeholder="Select a product..."
            value={term}
            onChange={(event) => {
              setTerm(event.target.value)
              setSelected(null)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            className="block h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-10 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#006C4C] focus:outline-none focus:ring-2 focus:ring-[#60D9A7]/40 disabled:cursor-not-allowed disabled:bg-[#F4F7FA]"
          />
          {open && enabled && (
            <ul
              id="product-picker-list"
              role="listbox"
              className="absolute z-20 mt-1 max-h-72 w-full list-none overflow-auto rounded-lg border border-[#E2E8F0] bg-white p-1 shadow-[0_8px_24px_rgba(15,23,42,.12)]"
            >
              {list}
            </ul>
          )}
        </div>
        <PrimaryButton disabled={!selected} onClick={add}>
          <MdAdd aria-hidden="true" className="text-xl" />
          Add Line
        </PrimaryButton>
      </div>
      {!canReadProducts && <p className="mb-0 mt-2 text-xs text-[#BF0715]">You don’t have permission to view products.</p>}
    </div>
  )
}
