import { http, unwrap } from '@/api/http.js'
import { cleanParams, unwrapList } from '@/api/envelope.js'

// Stock Operations API. Every route, parameter and DTO below was checked against the
// backend source (Nexora.Api InventoryController, ProductsController, WarehousesController).
// The backend has NO list endpoint for adjustments or transfers: only create and get-by-id.

const PAGE = 100 // the API clamps pageSize to 100

// Reads every page of a paged endpoint. With `complete`, a result longer than `cap` is an
// error instead of being cut short (a partial ledger would give wrong balances).
async function allPages(fetchPage, { cap = 1000, complete = false } = {}) {
  const items = []
  for (let page = 1; ; page += 1) {
    const { items: batch, meta } = await fetchPage(page)
    items.push(...batch)
    if (complete && (meta?.totalCount ?? 0) > cap) throw new Error(`Too many records to check (more than ${cap}).`)
    if (batch.length === 0 || items.length >= (meta?.totalCount ?? items.length) || items.length >= cap) break
  }
  return items.slice(0, cap)
}

// ── Master data read by the forms (owned by Catalog and Stock Control) ────────────────

// GET /warehouses  (inventory.warehouse.read)  ->  WarehouseDto { id, code, name, address, isActive }
export function listWarehouses() {
  return allPages(async (page) =>
    unwrapList(await http.get('/warehouses', { params: cleanParams({ page, pageSize: PAGE, sort: 'code' }) })),
  )
}

// GET /products  (inventory.product.read)
//  ->  ProductDto { id, sku, name, categoryId, barcode, unitPrice, unitCost, currencyCode,
//                   minStockLevel, tracksBatches, tracksSerials, isActive }
export async function searchProducts({ search, pageSize = 20 } = {}) {
  const { items } = unwrapList(
    await http.get('/products', {
      params: cleanParams({ search: search?.trim().slice(0, 100), isActive: true, sort: 'name', page: 1, pageSize }),
    }),
  )
  return items
}

// GET /products/{id}  (inventory.product.read)  ->  ProductDto (carries the tracking flags)
export async function getProduct(id) {
  return unwrap(await http.get(`/products/${id}`))
}

// GET /inventory/stock  (inventory.stock.read)
//  ->  StockLevelDto { productId, sku, productName, warehouseId, warehouseCode,
//                      quantityOnHand, quantityReserved, quantitySellable }
// Only products that have a stock row appear. The API accepts search, sort, productId, warehouseId.
export async function listStockLevels({ warehouseId, search, pageSize = PAGE } = {}) {
  const { items } = unwrapList(
    await http.get('/inventory/stock', {
      params: cleanParams({ warehouseId, search: search?.trim().slice(0, 100), sort: 'sku', page: 1, pageSize }),
    }),
  )
  return items
}

// GET /products/{id}/batches  (inventory.stock.read)  ->  BatchDto[]  (not paged)
//  BatchDto { id, productId, batchNumber, expirationDate (yyyy-MM-dd | null), receivedDate }
export async function listBatches(productId) {
  return unwrap(await http.get(`/products/${productId}/batches`))
}

// POST /products/{id}/batches  (inventory.stock.adjust)  { batchNumber, expirationDate?, receivedDate? }  ->  BatchDto
export async function createBatch(productId, { batchNumber, expirationDate }) {
  return unwrap(
    await http.post(`/products/${productId}/batches`, {
      batchNumber,
      expirationDate: expirationDate || null,
    }),
  )
}

// GET /products/{id}/serials  (inventory.stock.read)  ->  paged SerialNumberDto { id, productId, serialValue, status }
//  status: InStock | Sold | Reserved. `search` matches part of the serial value.
export async function listSerials(productId, { search, status, page = 1, pageSize = PAGE } = {}) {
  const { items } = unwrapList(
    await http.get(`/products/${productId}/serials`, {
      params: cleanParams({ search, status, page, pageSize }),
    }),
  )
  return items
}

// The serials endpoint has NO warehouse filter, and SerialNumberDto carries no location. The
// backend decides where a unit is by summing its ledger rows per warehouse, so this reads the
// same two things with supported parameters only:
//   GET /products/{id}/serials?status=InStock          (inventory.stock.read)
//   GET /inventory/movements?productId&warehouseId     (inventory.movement.read)
// `status` alone is not enough: a serial written off by an adjustment stays "InStock".
export async function listSerialLedger(productId, warehouseId) {
  const movements = await allPages(
    async (page) =>
      unwrapList(
        await http.get('/inventory/movements', {
          params: cleanParams({ productId, warehouseId, sort: 'occurredAt', page, pageSize: PAGE }),
        }),
      ),
    { cap: 10000, complete: true },
  )
  const serials = await allPages(
    async (page) =>
      unwrapList(
        await http.get(`/products/${productId}/serials`, { params: cleanParams({ status: 'InStock', page, pageSize: PAGE }) }),
      ),
    { cap: 10000, complete: true },
  )
  return { movements, serials }
}

// POST /products/{id}/serials  (inventory.stock.adjust)  { serialValues[] } (max 500)  ->  SerialNumberDto[]
// Registering a serial does not put it on a shelf: a +1 adjustment line does.
export async function registerSerials(productId, serialValues) {
  return unwrap(await http.post(`/products/${productId}/serials`, { serialValues }))
}

// ── Adjustments ──────────────────────────────────────────────────────────────────────

// POST /inventory/adjustments  (inventory.stock.adjust)
//  { warehouseId, reasonCode, lines: [{ productId, quantityChange, batchId?, serialNumberId? }] }
//  ->  201 StockAdjustmentDto { id, warehouseId, reasonCode, adjustedByUserId, createdAtUtc, lines[] }
// 1 to 200 lines. quantityChange is signed and never 0. Serial-tracked lines carry exactly one
// serial each (+1 or -1). Batch-tracked lines need an existing batchId.
export async function createAdjustment({ warehouseId, reasonCode, lines }) {
  return unwrap(await http.post('/inventory/adjustments', { warehouseId, reasonCode, lines }))
}

// GET /inventory/adjustments/{id}  (inventory.stock.read)  ->  StockAdjustmentDto
export async function getAdjustment(id) {
  return unwrap(await http.get(`/inventory/adjustments/${id}`))
}

// ── Transfers ────────────────────────────────────────────────────────────────────────

// POST /inventory/transfers  (inventory.stock.transfer)
//  { fromWarehouseId, toWarehouseId, lines: [{ productId, quantity, batchId?, serialNumberId? }] }
//  ->  201 StockTransferDto { id, fromWarehouseId, toWarehouseId, status (Requested|Completed),
//                             requestedAtUtc, completedAtUtc, createdByUserId, lines[] }
// 1 to 200 lines, quantity > 0, the two warehouses must differ and both be active.
export async function createTransfer({ fromWarehouseId, toWarehouseId, lines }) {
  return unwrap(await http.post('/inventory/transfers', { fromWarehouseId, toWarehouseId, lines }))
}

// GET /inventory/transfers/{id}  (inventory.stock.read)  ->  StockTransferDto
export async function getTransfer(id) {
  return unwrap(await http.get(`/inventory/transfers/${id}`))
}
