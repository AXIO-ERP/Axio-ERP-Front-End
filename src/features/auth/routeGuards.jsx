import { Navigate, Outlet } from 'react-router-dom'
import { useSession } from '@/features/auth/sessionContext.js'

// While the session is being restored nothing is rendered, so neither the login
// page nor protected content flashes.

// Shown when the session could not be checked (network error, timeout, 5xx).
// This is NOT a sign-out: the user can retry without losing anything.
function SessionRestoreError() {
  const { retry } = useSession()

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F6F8FC] p-6">
      <div className="w-full max-w-sm rounded-xl border border-[#E4E9F1] bg-white p-8 text-center">
        <p role="alert" className="text-sm text-[#E5484D]">
          Couldn’t restore your session.
        </p>
        <button
          type="button"
          onClick={retry}
          className="mt-4 rounded-lg bg-[#22c983] px-4 py-2 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    </main>
  )
}

export function ProtectedRoute() {
  const { status } = useSession()
  if (status === 'loading') return null
  if (status === 'error') return <SessionRestoreError />
  return status === 'authenticated' ? <Outlet /> : <Navigate to="/login" replace />
}

export function PublicOnlyRoute() {
  const { status } = useSession()
  if (status === 'loading') return null
  if (status === 'error') return <SessionRestoreError />
  return status === 'authenticated' ? <Navigate to="/" replace /> : <Outlet />
}
