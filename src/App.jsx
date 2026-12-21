import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "@/features/auth/LoginPage.jsx";
import { RequirePermission } from "@/features/auth/RequirePermission.jsx";
import { SessionProvider } from "@/features/auth/SessionProvider.jsx";
import { InventoryRoutes } from "@/features/inventory/inventory.routes.jsx";
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from "@/features/auth/routeGuards.jsx";
import DashboardPage from "@/features/dashboard/DashboardPage.jsx";
import EmployeeAllPermissionsPage from "@/features/permissions/EmployeeAllPermissionsPage.jsx";
import ManageEmployeePermissionsPage from "@/features/permissions/ManageEmployeePermissionsPage.jsx";
import PermissionManagementPage from "@/features/permissions/PermissionManagementPage.jsx";
import RoleDetailsPage from "@/features/roles/RoleDetailsPage.jsx";
import RoleFormPage from "@/features/roles/RoleFormPage.jsx";
import RolesPage from "@/features/roles/RolesPage.jsx";
import CreateUserPage from "@/features/users/CreateUserPage.jsx";
import EditUserPage from "@/features/users/EditUserPage.jsx";
import UserProfilePage from "@/features/users/UserProfilePage.jsx";
import UsersPage from "@/features/users/UsersPage.jsx";
import AppShell from "@/shared/layout/AppShell.jsx";
import { ToastProvider } from "@/shared/ui/ToastProvider.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <ToastProvider>
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/" element={<DashboardPage />} />
                {InventoryRoutes()}
                <Route
                  element={
                    <RequirePermission permission="identity.user.read" />
                  }
                >
                  <Route path="/users" element={<UsersPage />} />
                  <Route path="/users/:id" element={<UserProfilePage />} />
                </Route>
                <Route
                  element={
                    <RequirePermission permission="identity.user.create" />
                  }
                >
                  <Route path="/users/new" element={<CreateUserPage />} />
                </Route>
                <Route
                  element={
                    <RequirePermission permission="identity.user.update" />
                  }
                >
                  <Route path="/users/:id/edit" element={<EditUserPage />} />
                </Route>

                <Route
                  element={
                    <RequirePermission permission="identity.permission.read" />
                  }
                >
                  <Route
                    path="/permission-management"
                    element={<PermissionManagementPage />}
                  />
                  <Route
                    path="/employees/:employeeId/permissions"
                    element={<ManageEmployeePermissionsPage />}
                  />
                  <Route
                    path="/users/:employeeId/permissions"
                    element={<EmployeeAllPermissionsPage />}
                  />
                </Route>

                <Route
                  element={
                    <RequirePermission permission="identity.role.read" />
                  }
                >
                  <Route path="/roles" element={<RolesPage />} />
                  <Route path="/roles/:id" element={<RoleDetailsPage />} />
                </Route>
                <Route
                  element={
                    <RequirePermission permission="identity.role.manage" />
                  }
                >
                  <Route
                    element={
                      <RequirePermission permission="identity.permission.read" />
                    }
                  >
                    <Route
                      path="/roles/new"
                      element={<RoleFormPage mode="create" />}
                    />
                  </Route>
                  <Route
                    element={
                      <RequirePermission permission="identity.role.read" />
                    }
                  >
                    <Route
                      element={
                        <RequirePermission permission="identity.permission.read" />
                      }
                    >
                      <Route
                        path="/roles/:id/edit"
                        element={<RoleFormPage mode="edit" />}
                      />
                      <Route
                        path="/roles/:id/duplicate"
                        element={<RoleFormPage mode="duplicate" />}
                      />
                    </Route>
                  </Route>
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </SessionProvider>
    </BrowserRouter>
  );
}
