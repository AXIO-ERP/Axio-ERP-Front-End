import { Route } from "react-router-dom";
import { RequirePermission } from "@/features/auth/RequirePermission.jsx";

import StockOverviewPage from "./stock-control/pages/StockOverviewPage.jsx";
import LowStockPage from "./stock-control/pages/LowStockPage.jsx";
import StockMovementsPage from "./stock-control/pages/StockMovementsPage.jsx";
import AdjustmentsPage from "./stock-operations/pages/AdjustmentsPage.jsx";
import TransfersPage from "./stock-operations/pages/TransfersPage.jsx";
import ProductsPage from "./catalog/pages/ProductsPage.jsx";
import CategoriesPage from "./catalog/pages/CategoriesPage.jsx";
import WarehousesPage from "./catalog/pages/WarehousesPage.jsx";

export function InventoryRoutes() {
  return (
    <>
      <Route element={<RequirePermission permission="inventory.stock.read" />}>
        <Route path="/inventory/stock" element={<StockOverviewPage />} />
        <Route path="/inventory/stock/low" element={<LowStockPage />} />
      </Route>

      <Route
        element={<RequirePermission permission="inventory.movement.read" />}
      >
        <Route path="/inventory/movements" element={<StockMovementsPage />} />
      </Route>

      <Route
        element={<RequirePermission permission="inventory.stock.adjust" />}
      >
        <Route path="/inventory/adjustments" element={<AdjustmentsPage />} />
      </Route>

      <Route
        element={<RequirePermission permission="inventory.stock.transfer" />}
      >
        <Route path="/inventory/transfers" element={<TransfersPage />} />
      </Route>

      <Route
        element={<RequirePermission permission="inventory.product.read" />}
      >
        <Route path="/inventory/products" element={<ProductsPage />} />
      </Route>

      <Route
        element={<RequirePermission permission="inventory.category.read" />}
      >
        <Route path="/inventory/categories" element={<CategoriesPage />} />
      </Route>

      <Route
        element={<RequirePermission permission="inventory.warehouse.read" />}
      >
        <Route path="/inventory/warehouses" element={<WarehousesPage />} />
      </Route>
    </>
  );
}
