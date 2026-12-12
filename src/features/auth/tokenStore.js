// In-memory access token. Never written to localStorage, sessionStorage or cookies.
// It is lost on reload by design: the session is restored through POST /auth/refresh,
// which uses the HttpOnly refresh cookie that JavaScript cannot read.
//
// Framework-free on purpose. subscribeToTokenChanges(callback) and getAccessToken()
// also fit React's useSyncExternalStore(subscribe, getSnapshot) directly.
//
// Two independent counters:
//  - token version:      changes on EVERY set or clear of the token, even a same-value
//                        one. It answers "did the stored token change since I started?"
//                        and protects against stale async results WITHIN a session.
//  - session generation: changes when a session is replaced or ended (new login
//                        attempt, logout, logout-all, password change). A refresh does
//                        NOT change it. It answers "is this still the same session?"

let accessToken = null
let version = 0
let generation = 0

const subscribers = new Set()

function assign(next) {
  version += 1
  if (next === accessToken) return // same value: nothing to announce

  accessToken = next

  for (const entry of [...subscribers]) {
    if (!subscribers.has(entry)) continue // unsubscribed by an earlier callback
    try {
      entry.callback(accessToken)
    } catch (error) {
      console.error('Token subscriber failed', error)
    }
  }
}

export const getAccessToken = () => accessToken

export const getTokenVersion = () => version

export const getSessionGeneration = () => generation

// Used by a refresh that belongs to the CURRENT session. Does not change the generation.
export const setAccessToken = (token) => assign(token ?? null)

export const clearAccessToken = () => assign(null)

// Starts a new session or ends the current one: bumps the generation and clears
// the token. Every pending request, refresh and login of the previous generation
// becomes stale. Returns the new generation.
export function invalidateSession() {
  generation += 1
  assign(null)
  return generation
}

// Same, but only if the session is still the one the caller started with. An older
// logout-all or change-password can therefore never end a newer login.
export function invalidateSessionIf(expectedGeneration) {
  if (generation !== expectedGeneration) return false
  invalidateSession()
  return true
}

// Calls `callback(token)` whenever the access token is set to a different value,
// replaced, or cleared. Returns an unsubscribe function (safe to call repeatedly).
export function subscribeToTokenChanges(callback) {
  const entry = { callback }
  subscribers.add(entry)
  return () => {
    subscribers.delete(entry)
  }
}