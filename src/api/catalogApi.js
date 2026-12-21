import { http, unwrap } from '@/api/http.js'
import { cleanParams, unwrapList } from '@/api/envelope.js'

// GET /products?page&pageSize&search&sort&categoryId&isActive
//  -> { items: ProductDto[], meta: { page, pageSize, totalCount } }
// ProductDto { id, sku, name, categoryId, barcode, unitPrice, unitCost, currencyCode,
//              minStockLevel, tracksBatches, tracksSerials, isActive }
// sort: name | -name | sku | -sku | price | -price | createdAt | -createdAt
// Needs inventory.product.read.
export async function listProducts(params) {
  return unwrapList(await http.get('/products', { params: cleanParams(params) }))
}

// GET /products/{id} -> ProductDto. Needs inventory.product.read.
export async function getProduct(id) {
  return unwrap(await http.get(`/products/${id}`))
}

// POST /products { sku, name, categoryId, barcode, unitPrice, unitCost, minStockLevel, tracksBatches, tracksSerials }
//  -> ProductDto. Needs inventory.product.create. 409 PRODUCT_SKU_EXISTS / PRODUCT_BARCODE_EXISTS.
export async function createProduct(body) {
  return unwrap(await http.post('/products', body))
}

// PUT /products/{id} { name, categoryId, barcode, unitPrice, unitCost, minStockLevel } -> ProductDto.
// Full replace of the editable fields; SKU and tracking flags are fixed at creation.
// Needs inventory.product.update. 409 PRODUCT_BARCODE_EXISTS.
export async function updateProduct(id, body) {
  return unwrap(await http.put(`/products/${id}`, body))
}

// DELETE /products/{id} -> 204 (soft delete). Needs inventory.product.update.
// 409 PRODUCT_HAS_STOCK while any unit is on hand.
export async function deleteProduct(id) {
  await http.delete(`/products/${id}`)
}

// POST /products/{id}/deactivate -> ProductDto. Needs inventory.product.update.
export async function deactivateProduct(id) {
  return unwrap(await http.post(`/products/${id}/deactivate`))
}

// POST /products/{id}/activate -> ProductDto. Needs inventory.product.update.
export async function activateProduct(id) {
  return unwrap(await http.post(`/products/${id}/activate`))
}

// GET /categories?page&pageSize&search&sort&parentCategoryId  ->  { items: CategoryDto[], meta }
// CategoryDto { id, name, parentCategoryId }. Needs inventory.category.read.
export async function listCategories(params) {
  return unwrapList(await http.get('/categories', { params: cleanParams(params) }))
}

// POST /categories { name, parentCategoryId } -> CategoryDto. Needs inventory.category.manage.
export async function createCategory(body) {
  return unwrap(await http.post('/categories', body))
}

// PUT /categories/{id} { name, parentCategoryId } -> CategoryDto. Full replace (rename and/or move).
// 422 CATEGORY_CYCLE when moved under itself or a descendant. Needs inventory.category.manage.
export async function updateCategory(id, body) {
  return unwrap(await http.put(`/categories/${id}`, body))
}

// DELETE /categories/{id} -> 204. 409 CATEGORY_HAS_CHILDREN or CATEGORY_IN_USE. Needs inventory.category.manage.
export async function deleteCategory(id) {
  await http.delete(`/categories/${id}`)
}

// GET /warehouses?page&pageSize&search&sort&isActive  ->  { items: WarehouseDto[], meta }
// WarehouseDto { id, code, name, address, isActive }. Needs inventory.warehouse.read.
export async function listWarehouses(params) {
  return unwrapList(await http.get('/warehouses', { params: cleanParams(params) }))
}

// POST /warehouses { code, name, address } -> WarehouseDto. Needs inventory.warehouse.create.
// 409 WAREHOUSE_CODE_EXISTS when the code is already used.
export async function createWarehouse(body) {
  return unwrap(await http.post('/warehouses', body))
}

// POST /warehouses/{id}/deactivate -> WarehouseDto. Needs inventory.warehouse.update.
// 409 WAREHOUSE_HAS_STOCK while stock remains; 422 WAREHOUSE_ALREADY_INACTIVE.
export async function deactivateWarehouse(id) {
  return unwrap(await http.post(`/warehouses/${id}/deactivate`))
}
