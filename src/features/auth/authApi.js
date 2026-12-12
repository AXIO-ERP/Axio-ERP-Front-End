import { http, unwrap, refreshSession, supersededError } from '@/api/http.js'
import {
  setAccessToken,
  getSessionGeneration,
  invalidateSession,
  invalidateSessionIf,
} from '@/features/auth/tokenStore.js'

// POST /auth/login  { email, password }
// Starting a login invalidates the previous session and every older pending login.
// Only the latest attempt may establish a session; a delayed response from an older
// attempt, or one arriving after a logout, is ignored.
export async function login({ email, password }) {
  const generation = invalidateSession()

  const response = await http.post(
    '/auth/login',
    { email, password },
    { skipAuth: true },
  )

  if (getSessionGeneration() !== generation) {
    throw supersededError('LOGIN_SUPERSEDED', 'Login superseded by a newer authentication change')
  }

  const data = unwrap(response)
  if (!data?.accessToken) throw new Error('Unexpected login response')

  setAccessToken(data.accessToken) // refresh token stays in the HttpOnly cookie
  return { user: data.user, accessTokenExpiresAtUtc: data.accessTokenExpiresAtUtc }
}

// POST /auth/refresh (no body, uses the cookie). Shares the in-flight refresh of the
// current session with the 401 handler in http.js.
export function refresh() {
  return refreshSession()
}

// POST /auth/logout (no body, 204).
// The session is invalidated BEFORE the request, so nothing of the old session can
// be restored or replayed. Afterwards it is invalidated again only if no newer
// session has started, so a delayed logout never clears a newer login.
export async function logout() {
  const generation = invalidateSession()
  try {
    await http.post('/auth/logout', null, { skipAuth: true })
  } finally {
    invalidateSessionIf(generation)
  }
}

// POST /auth/logout-all (Bearer, 204). On success the local session ends, unless a
// newer session started while the request was in flight.
export async function logoutAll() {
  const generation = getSessionGeneration()
  await http.post('/auth/logout-all')
  invalidateSessionIf(generation)
}

// GET /auth/me (Bearer). The profile is returned directly in `data`.
export async function getMe() {
  return unwrap(await http.get('/auth/me'))
}

// POST /auth/change-password (Bearer, 204). The server ends every session and clears
// the cookie, so on success the local session ends too, unless a newer one started.
export async function changePassword({ currentPassword, newPassword }) {
  const generation = getSessionGeneration()
  await http.post('/auth/change-password', { currentPassword, newPassword })
  invalidateSessionIf(generation)
}