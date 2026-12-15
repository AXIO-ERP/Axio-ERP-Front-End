import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRoleById, listRoleAuditLogs } from '@/api/rolesApi.js'

const retryPolicy = (failureCount, error) => {
  const status = error?.response?.status
  if (status && status < 500) return false
  return failureCount < 1
}

export function useRole(id, enabled = true) {
  return useQuery({
    queryKey: ['roles', 'detail', String(id ?? '')],
    queryFn: () => getRoleById(id),
    enabled: enabled && Boolean(id),
    retry: retryPolicy,
  })
}

export function useRoleAudit(roleId, enabled = true) {
  return useQuery({
    queryKey: ['audit', 'role', String(roleId ?? '')],
    queryFn: () => listRoleAuditLogs(roleId),
    enabled: enabled && Boolean(roleId),
    staleTime: 60 * 1000,
    retry: retryPolicy,
  })
}

// Loads the audit history of every role in one query for the roles table.
// A role whose audit history cannot be read simply gets an empty list.
export function useRolesAudit(roleIds, enabled = true) {
  const ids = [...roleIds].map(String).sort()

  return useQuery({
    queryKey: ['audit', 'roles', ids],
    queryFn: async () => {
      const entries = await Promise.all(
        ids.map(async (roleId) => {
          try {
            return [roleId, await listRoleAuditLogs(roleId)]
          } catch {
            return [roleId, []]
          }
        }),
      )
      return Object.fromEntries(entries)
    },
    enabled: enabled && ids.length > 0,
    staleTime: 60 * 1000,
    retry: retryPolicy,
  })
}

export function useInvalidateRoles() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['roles'] }),
      queryClient.invalidateQueries({ queryKey: ['audit'] }),
    ])
}
