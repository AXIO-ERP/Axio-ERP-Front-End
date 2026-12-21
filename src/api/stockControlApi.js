import { http } from '@/api/http.js'
import { cleanParams, unwrapList } from '@/api/envelope.js'

// GET /inventory/stock?page&pageSize&search&sort&productId&warehouseId
//  -> { items: StockLevelDto[], meta }
// StockLevelDto { productId, sku, productName, warehouseId, warehouseCode,
//                 quantityOnHand, quantityReserved, quantitySellable }
// sort: sku | -sku | onHand | -onHand | sellable | -sellable. Needs inventory.stock.read.
export async function listStockLevels(params) {
  return unwrapList(await http.get('/inventory/stock', { params: cleanParams(params) }))
}

// GET /inventory/movements?page&pageSize&sort&productId&warehouseId&type&fromUtc&toUtc&referenceType&referenceId
//  -> { items: MovementDto[], meta }
// MovementDto { id, productId, warehouseId, movementType, quantity, batchId, serialNumberId,
//               referenceType, referenceId, occurredAtUtc }
// sort: occurredAt | -occurredAt. Needs inventory.movement.read.
export async function listStockMovements(params) {
  return unwrapList(await http.get('/inventory/movements', { params: cleanParams(params) }))
}
