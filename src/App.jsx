import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '@/features/auth/LoginPage.jsx'
import { RequirePermission } from '@/features/auth/RequirePermission.jsx'
import { SessionProvider } from '@/features/auth/SessionProvider.jsx'
import { ProtectedRoute, PublicOnlyRoute } from '@/features/auth/routeGuards.jsx'
import DashboardPage from '@/features/dashboard/DashboardPage.jsx'
import CreateUserPage from '@/features/users/CreateUserPage.jsx'
import EditUserPage from '@/features/users/EditUserPage.jsx'
import UserProfilePage from '@/features/users/UserProfilePage.jsx'
import UsersPage from '@/features/users/UsersPage.jsx'
import AppShell from '@/shared/layout/AppShell.jsx'
import { ToastProvider } from '@/shared/ui/ToastProvider.jsx'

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

                <Route element={<RequirePermission permission="identity.user.read" />}>
                  <Route path="/users" element={<UsersPage />} />
                  <Route path="/users/:id" element={<UserProfilePage />} />
                </Route>
                <Route element={<RequirePermission permission="identity.user.create" />}>
                  <Route path="/users/new" element={<CreateUserPage />} />
                </Route>
                <Route element={<RequirePermission permission="identity.user.update" />}>
                  <Route path="/users/:id/edit" element={<EditUserPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </SessionProvider>
    </BrowserRouter>
  )
}
