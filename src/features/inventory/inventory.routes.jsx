import { Route } from 'react-router-dom'
import { RequirePermission } from '@/features/auth/RequirePermission.jsx'
import ProductsPage from '@/features/inventory/catalog/pages/ProductsPage.jsx'
import ProductDetailsPage from '@/features/inventory/catalog/pages/ProductDetailsPage.jsx'
import CategoriesPage from '@/features/inventory/catalog/pages/CategoriesPage.jsx'
import WarehousesPage from '@/features/inventory/catalog/pages/WarehousesPage.jsx'
import CreateProductPage from '@/features/inventory/catalog/pages/CreateProductPage.jsx'
import EditProductPage from '@/features/inventory/catalog/pages/EditProductPage.jsx'

// Route elements for the inventory module. Spread them inside the app's <Routes>:
//   {inventoryRoutes}
// The pages render only their content; the app shell (header/sidebar) wraps them.
export const inventoryRoutes = (
  <>
    <Route element={<RequirePermission permission="inventory.product.read" />}>
      <Route path="/inventory/products" element={<ProductsPage />} />
      <Route path="/inventory/products/:id" element={<ProductDetailsPage />} />
    </Route>
    <Route element={<RequirePermission permission="inventory.category.read" />}>
      <Route path="/inventory/categories" element={<CategoriesPage />} />
    </Route>
    <Route element={<RequirePermission permission="inventory.product.create" />}>
      <Route path="/inventory/products/new" element={<CreateProductPage />} />
    </Route>
    <Route element={<RequirePermission permission="inventory.product.update" />}>
      <Route path="/inventory/products/:id/edit" element={<EditProductPage />} />
    </Route>
    <Route element={<RequirePermission permission="inventory.warehouse.read" />}>
      <Route path="/inventory/warehouses" element={<WarehousesPage />} />
    </Route>
  </>
)
