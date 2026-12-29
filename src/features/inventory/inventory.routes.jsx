import { Route } from 'react-router-dom'
import { RequirePermission } from '@/features/auth/RequirePermission.jsx'
import { inventoryPages } from '@/features/inventory/inventory.pages.js'

// [path, page key in inventoryPages, permission]
const ROUTES = [
  ['/inventory/products', 'products', 'inventory.product.read'],
  ['/inventory/products/new', 'createProduct', 'inventory.product.create'],
  ['/inventory/products/:id', 'productDetails', 'inventory.product.read'],
  ['/inventory/products/:id/edit', 'editProduct', 'inventory.product.update'],
  ['/inventory/categories', 'categories', 'inventory.category.read'],
  ['/inventory/warehouses', 'warehouses', 'inventory.warehouse.read'],
  ['/inventory/stock', 'stockOverview', 'inventory.stock.read'],
  ['/inventory/stock/low', 'lowStock', 'inventory.stock.read'],
  ['/inventory/movements', 'stockMovements', 'inventory.movement.read'],
  ['/inventory/adjustments', 'adjustments', 'inventory.stock.adjust'],
  ['/inventory/transfers', 'transfers', 'inventory.stock.transfer'],
]

// Route elements of the Inventory module, placed inside the app shell's <Route> in App.jsx.
export const inventoryRoutes = ROUTES.filter(([, key]) => inventoryPages[key]).map(([path, key, permission]) => {
  const Page = inventoryPages[key]
  return (
    <Route key={path} element={<RequirePermission permission={permission} />}>
      <Route path={path} element={<Page />} />
    </Route>
  )
})
