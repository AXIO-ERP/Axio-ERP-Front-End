import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import {
  FiBarChart2,
  FiBriefcase,
  FiCopy,
  FiCpu,
  FiDollarSign,
  FiEdit2,
  FiGrid,
  FiLoader,
  FiPackage,
  FiSearch,
  FiSettings,
  FiShoppingCart,
  FiTrendingUp,
  FiUsers,
} from 'react-icons/fi'
import { updateRolePermissions } from '@/api/rolesApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { parseApiError } from '@/features/users/errors.js'
import {
  useAllUsers,
  usePermissionCatalog,
} from '@/features/users/hooks.js'
import { formatDate, shortId } from '@/shared/format.js'
import {
  Btn,
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
} from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import { groupPermissions } from './groupPermissions.js'
import { useInvalidateRoles, useRole, useRoleAudit } from './hooks.js'

const EMPTY_LIST = []

const TABS = ['Overview', 'Permissions', 'Assigned Employees', 'Activity History']

const moduleIcons = {
  Dashboard: FiGrid,
  'Human Resources': FiUsers,
  'Finance & Accounting': FiDollarSign,
  'Inventory & Asset Management': FiPackage,
  Inventory: FiPackage,
  Sales: FiTrendingUp,
  Purchasing: FiShoppingCart,
  'Customer Relationship Management': FiBriefcase,
  Reports: FiBarChart2,
  'Identity & Access Management': FiSettings,
  'AI & Intelligence': FiCpu,
}

export default function RoleDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const canViewUsers = useHasPermission('identity.user.read')
  const canAudit = useHasPermission('identity.audit.read')

  const roleQuery = useRole(id)
  const catalogQuery = usePermissionCatalog(true)
  const usersQuery = useAllUsers({}, canViewUsers)
  const auditQuery = useRoleAudit(id, canAudit)

  if (roleQuery.isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-[#5B6B7F]">
        <FiLoader className="animate-spin" size={15} />
        Loading role details...
      </p>
    )
  }

  if (roleQuery.isError) {
    if (roleQuery.error?.response?.status === 404) {
      return (
        <Card padded={false} flush className="p-8">
          <p className="font-semibold">Role not found.</p>
          <Btn variant="primary" className="mt-4" onClick={() => navigate('/roles')}>
            Back to roles
          </Btn>
        </Card>
      )
    }

    return (
      <InPlaceMessage
        message={parseApiError(roleQuery.error).message || LOAD_ERROR}
        onRetry={() => roleQuery.refetch()}
      />
    )
  }

  if (!roleQuery.data) {
    return (
      <Card padded={false} flush className="p-8">
        <p className="font-semibold">Role not found.</p>
        <Btn variant="primary" className="mt-4" onClick={() => navigate('/roles')}>
          Back to roles
        </Btn>
      </Card>
    )
  }

  return (
    <RoleDetailsView
      key={roleQuery.data.id}
      role={roleQuery.data}
      catalog={catalogQuery.data ?? EMPTY_LIST}
      catalogPending={catalogQuery.isPending}
      catalogError={catalogQuery.error}
      onRetryCatalog={() => catalogQuery.refetch()}
      users={usersQuery.data?.items ?? EMPTY_LIST}
      usersPending={canViewUsers && usersQuery.isPending}
      usersError={!canViewUsers || usersQuery.isError}
      auditLogs={auditQuery.data ?? EMPTY_LIST}
      auditPending={canAudit && auditQuery.isPending}
      auditError={auditQuery.error}
      canAudit={canAudit}
      canViewUsers={canViewUsers}
    />
  )
}

function RoleDetailsView({
  role,
  catalog,
  catalogPending,
  catalogError,
  onRetryCatalog,
  users,
  usersPending,
  usersError,
  auditLogs,
  auditPending,
  auditError,
  canAudit,
  canViewUsers,
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const invalidateRoles = useInvalidateRoles()

  const [tab, setTab] = useState('Overview')
  const [searchModule, setSearchModule] = useState('')
  const [baseline, setBaseline] = useState(() =>
    Array.isArray(role.permissions) ? [...role.permissions] : [],
  )
  const [draft, setDraft] = useState(() =>
    Array.isArray(role.permissions) ? [...role.permissions] : [],
  )
  const [saveError, setSaveError] = useState('')

  const saveMutation = useMutation({
    mutationFn: () => updateRolePermissions(role.id, draft),
    onSuccess: async (saved) => {
      const savedPermissions = Array.isArray(saved?.permissions)
        ? saved.permissions
        : draft

      setBaseline([...savedPermissions])
      setDraft([...savedPermissions])
      setSaveError('')
      await invalidateRoles()
      toast('Role permissions updated')
    },
    onError: (error) => {
      setSaveError(
        parseApiError(error).message || 'Failed to save role permissions.',
      )
    },
  })

  const permissionGroups = useMemo(
    () => groupPermissions(catalog),
    [catalog],
  )

  const count = draft.length
  const isDirty =
    [...draft].sort().join('|') !== [...baseline].sort().join('|')

  const accessibleModules = permissionGroups.filter((module) =>
    Object.values(module.resources).some((resource) =>
      resource.actions.some((action) => draft.includes(action.code)),
    ),
  ).length

  const availableModules = permissionGroups.filter((module) => {
    const query = searchModule.trim().toLowerCase()

    return (
      module.name.toLowerCase().includes(query) ||
      Object.values(module.resources).some((resource) =>
        resource.name.toLowerCase().includes(query),
      )
    )
  })

  const togglePermission = (permissionCode) => {
    if (role.isBuiltIn || saveMutation.isPending) return

    setSaveError('')
    setDraft((previous) =>
      previous.includes(permissionCode)
        ? previous.filter((code) => code !== permissionCode)
        : [...previous, permissionCode],
    )
  }

  const assignedEmployeesList = users.filter((user) =>
    user.roles?.includes(role.name),
  )

  const createdLog = auditLogs.find((log) => log.action === 'Role.Created')
  const lastUpdatedLog = auditLogs
    .filter((log) => log.action === 'Role.PermissionsChanged')
    .sort((a, b) => new Date(b.timestampUtc) - new Date(a.timestampUtc))[0]

  const activityLogs = [...auditLogs]
    .filter((log) =>
      ['Role.Created', 'Role.PermissionsChanged'].includes(log.action),
    )
    .sort((a, b) => new Date(b.timestampUtc) - new Date(a.timestampUtc))

  const assignedValue = usersError
    ? '—'
    : usersPending
      ? '…'
      : assignedEmployeesList.length

  const permissionsValue = catalogPending
    ? String(count)
    : catalog.length
      ? `${count} of ${catalog.length}`
      : String(count)

  return (
    <div className="w-full">
      {/* Role title and actions */}
      <div className="mb-7 flex flex-col justify-between gap-5 rounded-[15px] bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-bold tracking-tight text-[#10233D]">
              {role.name}
            </h1>

            <span className="rounded-full bg-[#E5EEFF] px-5 py-1.5 text-[12px] font-medium text-[#3D4A42]">
              {role.isBuiltIn ? 'System' : 'Custom'}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate(`/roles/${role.id}/duplicate`)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#EEF3FF] px-2.5 py-2 text-[13px] font-semibold text-[#10233D] transition hover:bg-[#E3EBFC]"
          >
            <FiCopy size={14} />
            Duplicate Role
          </button>

          <button
            type="button"
            onClick={() => navigate(`/roles/${role.id}/edit`)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#007653] px-2.5 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#006347]"
          >
            <FiEdit2 size={14} />
            Edit Role
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-7 overflow-x-auto rounded-[5px] bg-white px-5 pt-3.75">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`whitespace-nowrap border-b-2 px-1 pb-4 text-sm font-medium transition-colors ${
              tab === item
                ? 'border-[#008568] text-[#008568]'
                : 'border-transparent text-[#52677F] hover:text-[#10233D]'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'Overview' && (
        <div className="rounded-2xl border border-[#E0E9F6] bg-white p-6 shadow-[0_1px_3px_rgba(20,40,70,0.04)]">
          <h2 className="mb-8 text-base font-bold text-[#10233D]">
            Role information
          </h2>

          <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['Role type', role.isBuiltIn ? 'System' : 'Custom'],
              ['Created', createdLog ? formatDate(createdLog.timestampUtc) : '—'],
              [
                'Last updated',
                lastUpdatedLog ? formatDate(lastUpdatedLog.timestampUtc) : '—',
              ],
              ['Assigned employees', assignedValue],
              ['Permissions enabled', permissionsValue],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs font-semibold text-[#52635A]">{label}</p>
                <p className="mt-2 text-sm text-[#172B45]">{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Permissions */}
      {tab === 'Permissions' && (
        catalogPending ? (
          <div className="rounded-2xl border border-[#DFE8F6] bg-white p-8 text-center text-sm text-slate-400">
            Loading permissions...
          </div>
        ) : catalogError ? (
          <div className="rounded-2xl border border-[#DFE8F6] bg-white p-8 text-center">
            <p role="alert" className="text-sm text-red-600">
              {parseApiError(catalogError).message || LOAD_ERROR}
            </p>
            <Btn variant="primary" className="mt-4" onClick={onRetryCatalog}>
              Retry
            </Btn>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#DFE8F6] bg-white shadow-[0_1px_3px_rgba(20,40,70,0.04)]">
            {/* Heading */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F6F8FD] px-7 py-5">
              <div>
                <h2 className="text-base font-bold text-[#10233D]">
                  Permission Matrix
                </h2>
                <p className="mt-1.5 text-sm text-[#607D70]">
                  Manage module access and permissions for this role.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-bold text-[#172B45]">
                  {count} of {catalog.length} enabled
                </span>
                <span className="text-[#A6B4C4]">·</span>
                <span className="text-[#607D70]">
                  {accessibleModules} of {permissionGroups.length} modules
                  accessible
                </span>
              </div>
            </div>

            {/* Search */}
            <div className="bg-white px-7 py-4">
              <div className="relative w-full max-w-108.75">
                <FiSearch
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8295AD]"
                />
                <input
                  type="text"
                  value={searchModule}
                  onChange={(e) => setSearchModule(e.target.value)}
                  placeholder="Search modules or resources..."
                  className="h-11 w-full rounded-lg border border-transparent bg-[#EEF2FF] pl-11 pr-4 text-sm text-[#263A54] outline-none placeholder:text-[#8295AD] focus:border-[#A6DCCB] focus:ring-2 focus:ring-[#DDF5EC]"
                />
              </div>
            </div>

            {/* Modules */}
            <div className="space-y-4 px-7 pb-7">
              {availableModules.map((module) => {
                const Icon = moduleIcons[module.name] || FiGrid
                const resources = Object.values(module.resources)

                const modulePermissionCount = resources.reduce(
                  (total, resource) => total + resource.actions.length,
                  0,
                )

                return (
                  <div
                    key={module.id}
                    className="overflow-hidden rounded-xl border border-[#DFE8F6] bg-white"
                  >
                    {/* Module Header */}
                    <div className="flex items-center gap-3 border-b border-[#EAF0F8] bg-[#F6F8FD] px-5 py-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#527361]">
                        <Icon size={19} />
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-[#10233D]">
                          {module.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#607D70]">
                          {resources.length} resources · {modulePermissionCount}{' '}
                          permissions
                        </p>
                      </div>
                    </div>

                    {/* Resources */}
                    <div>
                      {resources.map((resource) => (
                        <div
                          key={resource.id}
                          className="flex flex-wrap items-center gap-x-10 gap-y-3 border-b border-[#EAF0F8] px-5 py-4 last:border-0 hover:bg-[#FAFBFE]"
                        >
                          {/* Resource Name */}
                          <div className="w-full min-w-37.5 sm:w-55">
                            <p className="text-sm font-semibold text-[#10233D]">
                              {resource.name}
                            </p>
                          </div>

                          {/* Resource Permissions */}
                          <div className="flex flex-1 flex-wrap items-center gap-x-8 gap-y-3">
                            {resource.actions.map((action) => (
                              <label
                                key={action.code}
                                className={`inline-flex items-center gap-2.5 text-sm text-[#52677F] ${
                                  role.isBuiltIn || saveMutation.isPending
                                    ? 'cursor-not-allowed opacity-60'
                                    : 'cursor-pointer'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={draft.includes(action.code)}
                                  disabled={
                                    role.isBuiltIn || saveMutation.isPending
                                  }
                                  onChange={() => togglePermission(action.code)}
                                  className="h-5 w-5 shrink-0 cursor-pointer appearance-none rounded-[5px] border border-[#CBD5E1] bg-[#EEF2FF] transition-colors checked:border-[#55D6A5] checked:bg-[#55D6A5] checked:after:block checked:after:text-center checked:after:text-[13px] checked:after:font-bold checked:after:leading-4.5 checked:after:text-[#07543D] checked:after:content-['✓'] disabled:cursor-not-allowed"
                                />
                                <span>{action.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}

              {availableModules.length === 0 && (
                <div className="py-12 text-center text-sm text-slate-400">
                  No modules or resources found.
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAF0F8] bg-[#F7F9FD] px-7 py-4">
              <div>
                <p className="flex items-center gap-2 text-xs text-[#607D70]">
                  <span className="text-[#009B78]">ⓘ</span>
                  {role.isBuiltIn
                    ? 'Built-in roles cannot be modified. Duplicate this role to customize access.'
                    : "Changes to permissions will affect this role's access."}
                </p>
                {saveError && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {saveError}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setDraft([...baseline])
                    setSaveError('')
                  }}
                  disabled={
                    !isDirty || role.isBuiltIn || saveMutation.isPending
                  }
                  className="font-medium text-[#52677F] hover:text-[#008568] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Reset Matrix to Baseline
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="font-semibold text-[#008568] hover:text-emerald-800"
                >
                  Export Scope Audit (PDF)
                </button>

                {!role.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setSaveError('')
                      saveMutation.mutate()
                    }}
                    disabled={!isDirty || saveMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#007653] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#006347] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saveMutation.isPending && (
                      <FiLoader size={13} className="animate-spin" />
                    )}
                    Save Changes
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* Assigned Employees */}
      {tab === 'Assigned Employees' && (
        <div className="overflow-hidden rounded-2xl border border-[#E5ECF8] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-187.5 border-collapse">
              <thead>
                <tr className="bg-[#EEF2FF] text-left text-xs font-semibold text-[#52635A]">
                  <th className="px-7 py-4">Employee</th>
                  <th className="px-5 py-4">ID</th>
                  <th className="px-5 py-4">Job Title</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-7 py-4"></th>
                </tr>
              </thead>

              <tbody>
                {usersPending ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-10 text-center text-sm text-slate-400"
                    >
                      Loading employees...
                    </td>
                  </tr>
                ) : usersError ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-10 text-center text-sm text-slate-400"
                    >
                      Employee list is unavailable.
                    </td>
                  </tr>
                ) : assignedEmployeesList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-10 text-center text-sm text-slate-400"
                    >
                      No employees assigned to this role.
                    </td>
                  </tr>
                ) : (
                  assignedEmployeesList.map((employee) => (
                    <tr
                      key={employee.id}
                      className="border-b border-[#E5ECF8] last:border-0"
                    >
                      <td className="px-7 py-4 text-sm font-semibold text-[#10233D]">
                        {employee.fullName}
                      </td>

                      <td
                        className="px-5 py-4 text-xs text-[#60758F]"
                        title={employee.id}
                      >
                        {shortId(employee.id)}
                      </td>

                      <td className="px-5 py-4 text-sm text-[#52635A]">—</td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            employee.isActive
                              ? 'bg-[#C1EED5] text-[#426D56]'
                              : 'bg-[#E5EEFF] text-[#52635A]'
                          }`}
                        >
                          {employee.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-7 py-3 text-right">
                        <button
                          type="button"
                          disabled={!canViewUsers}
                          onClick={() => navigate(`/users/${employee.id}`)}
                          className="rounded-lg bg-[#EEF3FF] px-5 py-2.5 text-xs font-semibold text-[#10233D] transition hover:bg-[#E3EBFC] disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Activity History */}
      {tab === 'Activity History' && (
        <div className="overflow-hidden rounded-xl border border-[#E5ECF8] bg-white shadow-sm">
          {!canAudit ? (
            <p className="py-10 text-center text-sm text-slate-400">
              {NO_PERMISSION}
            </p>
          ) : auditPending ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Loading activity...
            </p>
          ) : auditError ? (
            <p role="alert" className="py-10 text-center text-sm text-red-600">
              {parseApiError(auditError).message || LOAD_ERROR}
            </p>
          ) : activityLogs.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No activity history available.
            </p>
          ) : (
            activityLogs.map((log, index) => (
              <div
                key={log.id || `${log.action}-${log.timestampUtc}`}
                className={`flex items-center justify-between gap-4 px-7 py-5 ${
                  index % 2 === 1 ? 'bg-[#F8FAFD]' : ''
                }`}
              >
                <div className="flex items-start gap-4">
                  <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full bg-[#55D6A5]" />

                  <div>
                    <p className="text-sm font-semibold text-[#172B45]">
                      {log.action === 'Role.Created'
                        ? 'Role created'
                        : 'Role permissions updated'}
                    </p>

                    <p className="mt-1 text-sm text-[#52635A]">
                      By{' '}
                      {users.find((user) => user.id === log.userId)?.fullName ||
                        'Unknown User'}
                    </p>
                  </div>
                </div>

                <span className="whitespace-nowrap text-sm text-[#52635A]">
                  {formatDate(log.timestampUtc)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
