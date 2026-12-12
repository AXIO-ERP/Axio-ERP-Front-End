import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { queryClient } from '@/app/queryClient.js'
import { getMe, login, logout, refresh } from '@/features/auth/authApi.js'
import { SessionContext } from '@/features/auth/sessionContext.js'
import {
  getSessionGeneration,
  subscribeToTokenChanges,
} from '@/features/auth/tokenStore.js'

// status: 'loading' | 'authenticated' | 'unauthenticated' | 'error'
//  - 'error' means the session could NOT be checked (network error, timeout, 5xx...).
//    It is not a confirmed sign-out, and it is recoverable through retry().
export function SessionProvider({ children }) {
  const [session, setSession] = useState({ status: 'loading', user: null })
  const statusRef = useRef('loading')
  const restoreIdRef = useRef(0)

  const apply = useCallback((next) => {
    statusRef.current = next.status
    setSession(next)
  }, [])

  // GET /auth/me: sync the profile (and permissions) after login or restore.
  // The profile from login/refresh is already usable, so a failure here is ignored.
  // A result that belongs to an ended session is discarded.
  const syncProfile = useCallback(async () => {
    const generation = getSessionGeneration()
    try {
      const profile = await getMe()
      if (
        profile &&
        generation === getSessionGeneration() &&
        statusRef.current === 'authenticated'
      ) {
        apply({ status: 'authenticated', user: profile })
      }
    } catch {
      // keep the profile that came with login/refresh
    }
  }, [apply])

  // Session restore: the access token is memory-only, so the HttpOnly refresh cookie
  // is the only way back in.
  //  - success                         -> authenticated
  //  - HTTP 401 from /auth/refresh     -> unauthenticated (the normal "not signed in" case,
  //                                       e.g. REFRESH_TOKEN_MISSING)
  //  - anything else (network error, timeout, 5xx, unexpected response) -> 'error'
  // A result applies only to the latest restore AND only while the status is still
  // 'loading', so it can never override a login or logout that happened meanwhile.
  // StrictMode runs the effect twice; both runs share one in-flight refresh.
  const restore = useCallback(() => {
    const id = ++restoreIdRef.current

    refresh()
      .then(({ user }) => {
        if (id !== restoreIdRef.current || statusRef.current !== 'loading') return
        apply({ status: 'authenticated', user })
        syncProfile()
      })
      .catch((error) => {
        if (id !== restoreIdRef.current || statusRef.current !== 'loading') return
        if (error?.code === 'REFRESH_SUPERSEDED') return

        const confirmedSignedOut = error?.response?.status === 401
        apply({ status: confirmedSignedOut ? 'unauthenticated' : 'error', user: null })
      })
  }, [apply, syncProfile])

  useEffect(() => {
    restore()
    return () => {
      restoreIdRef.current += 1 // ignore results of a run that was cleaned up
    }
  }, [restore])

  // Recovery from the 'error' state: check the session again.
  const retry = useCallback(() => {
    apply({ status: 'loading', user: null })
    restore()
  }, [apply, restore])

  // The token store is the source of truth: if the token disappears while the user
  // is signed in (failed refresh in the interceptor, logout, logout-all, password
  // change), end the session in the UI and drop cached server data.
  useEffect(
    () =>
      subscribeToTokenChanges((token) => {
        if (!token && statusRef.current === 'authenticated') {
          queryClient.clear()
          apply({ status: 'unauthenticated', user: null })
        }
      }),
    [apply],
  )

  const signIn = useCallback(
    async (email, password) => {
      const { user } = await login({ email, password })
      queryClient.clear() // never show a previous session's cached data
      apply({ status: 'authenticated', user })
      syncProfile()
    },
    [apply, syncProfile],
  )

  // logout() ends the local session first (the token subscription then moves the UI
  // to 'unauthenticated'); the server call finishes in the background.
  const signOut = useCallback(() => {
    const request = logout()
    queryClient.clear()
    return request.catch(() => {})
  }, [])

  const value = useMemo(
    () => ({ status: session.status, user: session.user, signIn, signOut, retry }),
    [session, signIn, signOut, retry],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
