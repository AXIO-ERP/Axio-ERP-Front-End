import { useQueries, useQuery } from '@tanstack/react-query'
import { getPermissionExceptions } from '@/api/permissionsApi.js'
import { getEffectivePermissions } from '@/api/usersApi.js'
import { useAllUsers, usePermissionCatalog } from '@/features/users/hooks.js'

// Never retry a 4xx (401 is handled by the Axios interceptor; 403 and 404 are final).
// One retry for network failures and 5xx.
const retryPolicy = (failureCount, error) => {
  const status = error?.response?.status
  if (status && status < 500) return false
  return failureCount < 1
}

// One user's explicit grant/deny exceptions. Needs identity.userPermissionException.view.
export function usePermissionExceptions(userId, enabled = true) {
  return useQuery({
    queryKey: ['users', 'permission-exceptions', userId],
    queryFn: () => getPermissionExceptions(userId),
    enabled,
    retry: retryPolicy,
  })
}

// Everyone in the user list plus each active user's effective-permission breakdown,
// used by the Permission Management overview table.
export function usePermissionOverview() {
  const usersQuery = useAllUsers({})
  const catalogQuery = usePermissionCatalog(true)
  const users = usersQuery.data?.items ?? []

  // Inactive accounts have no effective-permissions endpoint (404), so skip them.
  const effectiveQueries = useQueries({
    queries: users.map((user) => ({
      queryKey: ['users', 'effective', user.id],
      queryFn: () => getEffectivePermissions(user.id),
      enabled: user.isActive,
      retry: retryPolicy,
    })),
  })

  const counts = new Map(
    users.map((user, index) => {
      const data = effectiveQueries[index]?.data
      return [
        user.id,
        {
          effectiveCount: data?.effectivePermissions?.length ?? 0,
          exceptionCount: (data?.activeGrants?.length ?? 0) + (data?.activeDenies?.length ?? 0),
        },
      ]
    }),
  )

  return {
    users,
    catalog: catalogQuery.data ?? [],
    counts,
    usersQuery,
    catalogQuery,
    isPending:
      usersQuery.isPending ||
      catalogQuery.isPending ||
      effectiveQueries.some((result) => result.isLoading),
  }
}
