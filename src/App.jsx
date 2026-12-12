import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '@/features/auth/LoginPage.jsx'
import { SessionProvider } from '@/features/auth/SessionProvider.jsx'
import { ProtectedRoute, PublicOnlyRoute } from '@/features/auth/routeGuards.jsx'
import DashboardPage from '@/features/dashboard/DashboardPage.jsx'
import AppShell from '@/shared/layout/AppShell.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<DashboardPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SessionProvider>
    </BrowserRouter>
  )
}
