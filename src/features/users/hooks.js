import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { listAuditLogs } from '@/api/auditApi.js'
import { listPermissions } from '@/api/permissionsApi.js'
import { listRoles } from '@/api/rolesApi.js'
import { getEffectivePermissions, getUser, listUsers } from '@/api/usersApi.js'

// Never retry a 4xx (401 is handled by the Axios interceptor; 403 and 404 are final).
// One retry for network failures and 5xx.
const retryPolicy = (failureCount, error) => {
  const status = error?.response?.status
  if (status && status < 500) return false
  return failureCount < 1
}

const PAGE = 100 // the API clamps pageSize to 100
export const MAX_ALL_USERS = 2000
export const MAX_AUDIT_EVENTS = 1000

// Loads consecutive pages of a paged endpoint until everything (or `cap` rows) is read.
// `complete` is false when more rows exist than were loaded, so callers never present
// a truncated set as the whole truth.
async function fetchAllPages(fetchPage, cap) {
  const items = []
  let total = 0
  for (let page = 1; ; page += 1) {
    const { items: batch, meta } = await fetchPage(page)
    items.push(...batch)
    total = meta?.totalCount ?? items.length
    if (batch.length === 0 || items.length >= total || items.length >= cap) break
  }
  return { items: items.slice(0, cap), total, complete: total <= cap }
}

export function useUsers(params, enabled = true) {
  return useQuery({
    queryKey: ['users', 'list', params],
    queryFn: () => listUsers(params),
    placeholderData: keepPreviousData,
    enabled,
    retry: retryPolicy,
  })
}

// Every user matching the server-side filters (search, isActive). Used when a filter the
// API cannot apply (role, scope, last login) is active, or for export. Filtering the
// complete set is accurate; filtering one page would not be.
export function useAllUsers(params, enabled = true) {
  return useQuery({
    queryKey: ['users', 'all', params],
    queryFn: () => fetchAllPages((page) => listUsers({ ...params, page, pageSize: PAGE }), MAX_ALL_USERS),
    enabled,
    retry: retryPolicy,
  })
}

// Summary counts: read meta.totalCount of a one-row page. These requests never carry
// the table's search or paging, so the numbers do not depend on the table filters.
export function useUserCount(isActive) {
  return useQuery({
    queryKey: ['users', 'count', isActive],
    queryFn: async () => (await listUsers({ page: 1, pageSize: 1, isActive })).meta.totalCount,
    retry: retryPolicy,
  })
}

export function useUser(id) {
  return useQuery({
    queryKey: ['users', 'detail', id],
    queryFn: () => getUser(id),
    retry: retryPolicy,
  })
}

export function useEffectivePermissions(id, enabled) {
  return useQuery({
    queryKey: ['users', 'effective', id],
    queryFn: () => getEffectivePermissions(id),
    enabled,
    retry: retryPolicy,
  })
}

// Read-only dependency (GET /roles). Needs identity.role.read, so callers pass `enabled`.
export function useRoles(enabled = true) {
  return useQuery({
    queryKey: ['roles'],
    queryFn: listRoles,
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: retryPolicy,
  })
}

// Read-only dependency (GET /permissions): the full permission catalog. Needs identity.permission.read.
export function usePermissionCatalog(enabled = true) {
  return useQuery({
    queryKey: ['permissions'],
    queryFn: listPermissions,
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: retryPolicy,
  })
}

// Audit events (newest first), all pages up to the cap. Needs identity.audit.read.
export function useAuditEvents(params, enabled = true) {
  return useQuery({
    queryKey: ['audit', 'events', params],
    queryFn: () => fetchAllPages((page) => listAuditLogs({ ...params, page, pageSize: PAGE }), MAX_AUDIT_EVENTS),
    enabled,
    retry: retryPolicy,
  })
}

// Everything the audit log recorded about one user (entity "User").
export function useUserAudit(userId, enabled) {
  return useAuditEvents({ entityType: 'User', entityId: userId }, enabled)
}

// Last sign-in per user, taken from the audit log ("User.LoggedIn" rows, newest first).
// `complete` tells whether the whole audit history was read: only then does "no sign-in
// found" really mean "never signed in".
export function useLoginDirectory(enabled) {
  return useQuery({
    queryKey: ['audit', 'logins'],
    queryFn: async () => {
      const { items, complete } = await fetchAllPages(
        (page) => listAuditLogs({ entityType: 'User', page, pageSize: PAGE }),
        MAX_AUDIT_EVENTS,
      )
      const lastLogin = new Map()
      for (const entry of items) {
        if (entry.action === 'User.LoggedIn' && !lastLogin.has(entry.entityId)) {
          lastLogin.set(entry.entityId, entry.timestampUtc)
        }
      }
      return { lastLogin, complete }
    },
    enabled,
    staleTime: 60 * 1000,
    retry: retryPolicy,
  })
}

// Resolves user ids to names (GET /users/{id}, cached). Unknown ids stay unresolved.
export function useUserNames(ids) {
  // At most 50 lookups per view; further ids keep their short form instead of flooding the API.
  const unique = [...new Set(ids.filter(Boolean))].slice(0, 50)
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: ['users', 'detail', id],
      queryFn: () => getUser(id),
      staleTime: 5 * 60 * 1000,
      retry: retryPolicy,
    })),
  })
  const names = new Map()
  results.forEach((result, index) => {
    if (result.data) names.set(unique[index], result.data.fullName)
  })
  return names
}

// After any user mutation: refresh the lists, counts, details, permissions and history.
export function useInvalidateUsers() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['audit'] }),
    ])
}
