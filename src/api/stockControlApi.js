import { http, unwrap } from '@/api/http.js'
import { cleanParams, unwrapList } from '@/api/envelope.js'

// Shared by Catalog and Stock Control. Both branches created this file, so the functions of
// each are kept here as written. Owners: change your own section only.

// ── Used by Catalog (returns { items, meta }) ───────────────────────────────────────────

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

// ── Used by Stock Control (returns `data` only) ─────────────────────────────────────────

export const getStock = async (params = {}) => {
  const response = await http.get("/inventory/stock", { params });
  return unwrap(response);
};

export const getLowStock = async (params = {}) => {
  const response = await http.get("/inventory/stock/low", { params });
  return unwrap(response);
};

export const getStockMovements = async (params = {}) => {
  const response = await http.get("/inventory/movements", { params });
  return unwrap(response);
};
