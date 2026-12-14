import { useSession } from '@/features/auth/sessionContext.js'

// The UI uses `user.permissions` from the session (login, refresh, /auth/me) as a hint.
// The server stays authoritative: a 403 is always handled where it happens.
export function useHasPermission(code) {
  const { user } = useSession()
  return Boolean(user?.permissions?.includes(code))
}
