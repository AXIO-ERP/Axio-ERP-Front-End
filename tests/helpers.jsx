// Test-only helpers: a session with chosen permissions, and a fake of the shared Axios
// instance that records every request. Nothing here is used by the application.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { http } from '@/api/http.js'
import { SessionContext } from '@/features/auth/sessionContext.js'

export const ALL = [
  'identity.user.read', 'identity.role.read', 'identity.permission.read',
  'inventory.product.read', 'inventory.category.read', 'inventory.warehouse.read', 'inventory.stock.read',
  'inventory.stock.adjust', 'inventory.stock.transfer', 'inventory.movement.read',
]

export function renderWithSession(ui, permissions = ALL) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const session = { status: 'authenticated', user: { fullName: 'Test User', roles: ['Manager'], permissions } }
  return render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={session}>{ui}</SessionContext.Provider>
    </QueryClientProvider>,
  )
}

export const page = (items, { page: number = 1, pageSize = 100 } = {}) => ({
  status: 200,
  data: { data: items.slice((number - 1) * pageSize, number * pageSize), meta: { totalCount: items.length } },
})
export const ok = (data) => ({ status: 200, data: { data } })

export function fakeApi({ products = [], stock = [], serials = [], movements = [], batches = [] } = {}) {
  const warehouses = [
    { id: 'w1', code: 'WH1', name: 'North', isActive: true },
    { id: 'w2', code: 'WH2', name: 'South', isActive: true },
  ]
  const get = vi.spyOn(http, 'get').mockImplementation(async (url, config) => {
    const params = config?.params ?? {}
    if (url === '/warehouses') return page(warehouses, params)
    if (url === '/products') return page(products, params)
    if (url === '/inventory/stock') return page(stock, params)
    if (url === '/inventory/movements') return page(movements.filter((row) => row.warehouseId === params.warehouseId), params)
    if (url.endsWith('/serials')) return page(serials.filter((s) => !params.search || s.serialValue.includes(params.search)), params)
    if (url.endsWith('/batches')) return ok(batches)
    throw new Error(`Unexpected GET ${url}`)
  })
  const post = vi.spyOn(http, 'post').mockImplementation(async (url, body) => ok({ id: 'doc', reasonCode: body.reasonCode, status: 'Completed', lines: body.lines }))
  return { get, post }
}

export const product = (extra) => ({ id: 'p1', sku: 'SKU-1', name: 'Widget', tracksBatches: false, tracksSerials: false, isActive: true, ...extra })
export const units = (count, prefix = 'SN') => Array.from({ length: count }, (_, i) => ({ id: `id-${prefix}${i}`, serialValue: `${prefix}${String(i).padStart(4, '0')}`, status: 'InStock' }))
export const arrivals = (serials, warehouseId, extra) =>
  serials.map((serial) => ({ warehouseId, serialNumberId: serial.id, quantity: 1, movementType: 'Adjustment', ...extra }))
