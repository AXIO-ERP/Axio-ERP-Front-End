import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  activateProduct,
  createCategory,
  createProduct,
  createWarehouse,
  deactivateProduct,
  deactivateWarehouse,
  deleteCategory,
  deleteProduct,
  getProduct,
  listCategories,
  listProducts,
  listWarehouses,
  updateCategory,
  updateProduct,
} from '@/api/catalogApi.js'
import { listStockLevels, listStockMovements } from '@/api/stockControlApi.js'

// Never retry a 4xx (401 is handled by the Axios interceptor; 403 and 404 are final).
// One retry for network failures and 5xx.
const retryPolicy = (failureCount, error) => {
  const status = error?.response?.status
  if (status && status < 500) return false
  return failureCount < 1
}

export function useProducts(params) {
  return useQuery({
    queryKey: ['products', 'list', params],
    queryFn: () => listProducts(params),
    placeholderData: keepPreviousData,
    retry: retryPolicy,
  })
}

export function useProduct(id) {
  return useQuery({
    queryKey: ['products', 'detail', id],
    queryFn: () => getProduct(id),
    enabled: Boolean(id),
    retry: retryPolicy,
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createProduct,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  })
}

export function useUpdateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }) => updateProduct(id, body),
    onSuccess: (product) => {
      queryClient.setQueryData(['products', 'detail', product.id], product)
      queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
    },
  })
}

export function useDeleteProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteProduct,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: ['products', 'detail', id] })
      queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
    },
  })
}

// Deactivate / activate write straight into the detail cache, then refresh the lists.
export function useSetProductActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active }) => (active ? activateProduct(id) : deactivateProduct(id)),
    onSuccess: (product) => {
      queryClient.setQueryData(['products', 'detail', product.id], product)
      queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
    },
  })
}

// Read-only dependency (GET /categories). Needs inventory.category.read, so callers pass `enabled`.
export function useCategories(enabled = true) {
  return useQuery({
    queryKey: ['categories', 'all'],
    queryFn: () => listCategories({ page: 1, pageSize: 100 }),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: retryPolicy,
  })
}

// Category writes refresh the shared ['categories', 'all'] cache (used by the tree and product filters).
function useInvalidateCategories() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['categories'] })
}

export function useCreateCategory() {
  const invalidate = useInvalidateCategories()
  return useMutation({
    mutationFn: createCategory,
    onSuccess: invalidate,
  })
}

export function useUpdateCategory() {
  const invalidate = useInvalidateCategories()
  return useMutation({
    mutationFn: ({ id, name, parentCategoryId }) => updateCategory(id, { name, parentCategoryId }),
    onSuccess: invalidate,
  })
}

export function useDeleteCategory() {
  const invalidate = useInvalidateCategories()
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: invalidate,
  })
}

// Read-only dependency (GET /warehouses). Needs inventory.warehouse.read, so callers pass `enabled`.
export function useWarehouses(enabled = true) {
  return useQuery({
    queryKey: ['warehouses', 'all'],
    queryFn: () => listWarehouses({ page: 1, pageSize: 100 }),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: retryPolicy,
  })
}

function useInvalidateWarehouses() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['warehouses'] })
}

export function useCreateWarehouse() {
  const invalidate = useInvalidateWarehouses()
  return useMutation({
    mutationFn: createWarehouse,
    onSuccess: invalidate,
  })
}

export function useDeactivateWarehouse() {
  const invalidate = useInvalidateWarehouses()
  return useMutation({
    mutationFn: deactivateWarehouse,
    onSuccess: invalidate,
  })
}

// One product's stock across warehouses. Needs inventory.stock.read.
export function useProductStock(productId, enabled = true) {
  return useQuery({
    queryKey: ['inventory', 'stock', 'product', productId],
    queryFn: () => listStockLevels({ productId, page: 1, pageSize: 100 }),
    enabled: enabled && Boolean(productId),
    retry: retryPolicy,
  })
}

// The newest movements of one product. Needs inventory.movement.read.
export function useProductMovements(productId, enabled = true) {
  return useQuery({
    queryKey: ['inventory', 'movements', 'product', productId],
    queryFn: () => listStockMovements({ productId, page: 1, pageSize: 10, sort: '-occurredAt' }),
    enabled: enabled && Boolean(productId),
    retry: retryPolicy,
  })
}
