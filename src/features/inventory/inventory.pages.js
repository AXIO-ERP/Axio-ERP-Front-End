// The pages of the Inventory module, by section.
//
// Stock Operations pages are imported directly. Catalog and Stock Control are INTEGRATION
// POINTS: their pages are owned by other developers, so they are looked up by file name. A page
// that is still an empty file (or missing) is `null`; its route is not registered and its sidebar
// entry is drawn inert. As soon as the file has a default export, both switch on by themselves.
import AdjustmentsPage from '@/features/inventory/stock-operations/pages/AdjustmentsPage.jsx'
import TransfersPage from '@/features/inventory/stock-operations/pages/TransfersPage.jsx'

const modules = import.meta.glob(['./catalog/pages/*Page.jsx', './stock-control/pages/*Page.jsx'], { eager: true })
const pageAt = (path) => modules[path]?.default ?? null

export const inventoryPages = {
  // Catalog
  products: pageAt('./catalog/pages/ProductsPage.jsx'),
  productDetails: pageAt('./catalog/pages/ProductDetailsPage.jsx'),
  createProduct: pageAt('./catalog/pages/CreateProductPage.jsx'),
  editProduct: pageAt('./catalog/pages/EditProductPage.jsx'),
  categories: pageAt('./catalog/pages/CategoriesPage.jsx'),
  warehouses: pageAt('./catalog/pages/WarehousesPage.jsx'),
  // Stock Control
  stockOverview: pageAt('./stock-control/pages/StockOverviewPage.jsx'),
  lowStock: pageAt('./stock-control/pages/LowStockPage.jsx'),
  stockMovements: pageAt('./stock-control/pages/StockMovementsPage.jsx'),
  // Stock Operations
  adjustments: AdjustmentsPage,
  transfers: TransfersPage,
}
