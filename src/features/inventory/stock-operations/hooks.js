import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  listBatches,
  listSerialLedger,
  listStockLevels,
  listWarehouses,
  searchProducts,
} from '@/api/stockOperationsApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'

// Query keys start with ['inventory', 'stock-ops', ...] so one invalidation of ['inventory']
// also refreshes whatever the other Inventory sections cache under that prefix.
const KEY = ['inventory', 'stock-ops']

// 4xx answers are final (401 is handled by the Axios interceptor); one retry otherwise.
const retry = (failureCount, error) => {
  const status = error?.response?.status
  if (status && status < 500) return false
  return failureCount < 1
}

// Each query is sent only when the user holds the permission its endpoint requires, so a
// page never produces a request that is bound to answer 403.
export function useWarehouses(enabled = true) {
  const allowed = useHasPermission('inventory.warehouse.read')
  return useQuery({
    queryKey: [...KEY, 'warehouses'],
    queryFn: listWarehouses,
    enabled: allowed && enabled,
    staleTime: 60 * 1000,
    retry,
  })
}

export function useProductSearch(term, enabled) {
  const allowed = useHasPermission('inventory.product.read')
  return useQuery({
    queryKey: [...KEY, 'products', term],
    queryFn: () => searchProducts({ search: term }),
    enabled: allowed && enabled,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    retry,
  })
}

// Stock rows of one warehouse. Gives the sellable quantity per product.
export function useStockLevels(warehouseId, enabled = true) {
  const allowed = useHasPermission('inventory.stock.read')
  return useQuery({
    queryKey: [...KEY, 'stock', warehouseId],
    queryFn: () => listStockLevels({ warehouseId }),
    enabled: allowed && Boolean(warehouseId) && enabled,
    staleTime: 15 * 1000,
    retry,
  })
}

export function useBatches(productId, enabled) {
  const allowed = useHasPermission('inventory.stock.read')
  return useQuery({
    queryKey: [...KEY, 'batches', productId],
    queryFn: () => listBatches(productId),
    enabled: allowed && enabled,
    staleTime: 15 * 1000,
    retry,
  })
}

// Ledger rows and in-stock serials of one product, for choosing serials in one warehouse.
export function useSerialLedger(productId, warehouseId, enabled) {
  const canReadStock = useHasPermission('inventory.stock.read')
  const canReadMovements = useHasPermission('inventory.movement.read')
  return useQuery({
    queryKey: [...KEY, 'serials', productId, warehouseId],
    queryFn: () => listSerialLedger(productId, warehouseId),
    enabled: canReadStock && canReadMovements && Boolean(warehouseId) && enabled,
    staleTime: 15 * 1000,
    retry,
  })
}

// After a document is posted, stock quantities changed everywhere.
export function useRefreshInventory() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['inventory'] })
}
