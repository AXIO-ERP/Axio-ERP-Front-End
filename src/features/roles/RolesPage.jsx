import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import {
  FiChevronDown,
  FiCopy,
  FiEdit2,
  FiFilter,
  FiLoader,
  FiLock,
  FiMoreHorizontal,
  FiPlus,
  FiSearch,
  FiShield,
  FiSliders,
  FiTrash2,
  FiUsers,
} from 'react-icons/fi'
import { deleteRole } from '@/api/rolesApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { parseApiError } from '@/features/users/errors.js'
import { useAllUsers, usePermissionCatalog, useRoles } from '@/features/users/hooks.js'
import { formatDate } from '@/shared/format.js'
import { Card, InPlaceMessage, LOAD_ERROR, Modal } from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import { useInvalidateRoles, useRolesAudit } from './hooks.js'

const EMPTY_LIST = []
const EMPTY_DATA = {}

const ROLE_DISPLAY_DATA = {
  Admin: { name: 'Administrator' },
  CEO: { name: 'Business Owner' },
  Employee: { name: 'Employee (Self-service)' },
  Finance: { name: 'Finance Controller' },
  HR: { name: 'HR Manager' },
  Manager: { name: 'Manager' },
  Purchasing: { name: 'Purchasing Officer' },
  Sales: { name: 'Sales Lead' },
  Warehouse: { name: 'Inventory Manager' },
}

const roleDisplayName = (role) => ROLE_DISPLAY_DATA[role.name]?.name || role.name

function EmptyState({ title, description }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="text-sm font-semibold text-[#10233D]">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  )
}

export default function RolesPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const canManage = useHasPermission('identity.role.manage')
  const canAudit = useHasPermission('identity.audit.read')

  const rolesQuery = useRoles(true)
  const catalogQuery = usePermissionCatalog(true)
  const usersQuery = useAllUsers({})

  const roles = rolesQuery.data ?? EMPTY_LIST
  const permissions = catalogQuery.data ?? EMPTY_LIST
  const users = usersQuery.data?.items ?? EMPTY_LIST

  const auditQuery = useRolesAudit(
    roles.map((role) => role.id),
    canAudit,
  )
  const auditLogsByRole = auditQuery.data ?? EMPTY_DATA

  const invalidateRoles = useInvalidateRoles()

  const [query, setQuery] = useState('')
  const [type, setType] = useState('All types')
  const [assignedCount, setAssignedCount] = useState('Any assigned count')
  const [sort, setSort] = useState('Recently created')
  const [menu, setMenu] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('[data-role-menu]')) {
        setMenu(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const assignedCountFor = (role) =>
    users.filter((user) => user.roles?.includes(role.name)).length

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()

    const createdTime = (role) => {
      const createdLog = (auditLogsByRole[role.id] || []).find(
        (log) => log.action === 'Role.Created',
      )
      return createdLog?.timestampUtc ? new Date(createdLog.timestampUtc).getTime() : 0
    }

    const result = roles.filter((role) => {
      const roleType = role.isBuiltIn ? 'System' : 'Custom'
      const assigned = users.filter((user) => user.roles?.includes(role.name)).length

      const matchesSearch =
        role.name.toLowerCase().includes(term) ||
        roleDisplayName(role).toLowerCase().includes(term)

      const matchesType = type === 'All types' || roleType === type

      let matchesAssigned = true
      if (assignedCount === 'None(0)') {
        matchesAssigned = assigned === 0
      } else if (assignedCount === '1 - 3') {
        matchesAssigned = assigned >= 1 && assigned <= 3
      } else if (assignedCount === 'More than 4') {
        matchesAssigned = assigned > 4
      }

      return matchesSearch && matchesType && matchesAssigned
    })

    if (sort === 'Role name') {
      result.sort((a, b) => a.name.localeCompare(b.name))
    } else if (sort === 'Most assigned') {
      result.sort(
        (a, b) =>
          users.filter((user) => user.roles?.includes(b.name)).length -
          users.filter((user) => user.roles?.includes(a.name)).length,
      )
    } else if (sort === 'Recently created') {
      result.sort((a, b) => createdTime(b) - createdTime(a))
    }

    return result
  }, [roles, users, auditLogsByRole, query, type, assignedCount, sort])

  const deleteMutation = useMutation({
    mutationFn: (roleId) => deleteRole(roleId),
    onSuccess: async () => {
      await invalidateRoles()
      setDeleteTarget(null)
      setMenu(null)
      toast('Role deleted')
    },
    onError: (error) => {
      setDeleteError(parseApiError(error).message || 'Failed to delete role.')
    },
  })

  const askDelete = (role) => {
    setMenu(null)

    if (role.isBuiltIn) {
      toast('Built-in roles cannot be deleted.')
      return
    }

    setDeleteError('')
    setDeleteTarget(role)
  }

  if (rolesQuery.isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-[#5B6B7F]">
        <FiLoader className="animate-spin" size={15} />
        Loading roles...
      </p>
    )
  }

  if (rolesQuery.isError) {
    return (
      <InPlaceMessage
        message={parseApiError(rolesQuery.error).message || LOAD_ERROR}
        onRetry={() => rolesQuery.refetch()}
      />
    )
  }

  return (
    <>
      {/* Page Heading */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-blue-100 bg-white px-5 py-5 shadow-sm sm:flex-row sm:items-center sm:px-6">
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-slate-900">
            Roles &amp; Permissions
          </h1>

          <p className="mt-1 max-w-xs text-[14px] leading-5 text-slate-600">
            Control employee access through
            <br />
            customizable roles.
          </p>
        </div>

        {canManage && (
          <Link
            to="/roles/new"
            className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg bg-[#60D9A7] px-4 py-2.5 text-xs font-semibold text-[#044B36] transition hover:bg-emerald-400 sm:self-center"
          >
            <FiPlus size={14} />
            Create Role
          </Link>
        )}
      </div>

      {/* Statistics Cards */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total Roles',
            value: roles.length,
            note: 'Active',
            icon: FiShield,
            noteColor: 'text-emerald-700',
          },
          {
            label: 'System Roles',
            value: roles.filter((role) => role.isBuiltIn).length,
            note: 'Default lock',
            icon: FiLock,
            noteColor: 'text-slate-400',
          },
          {
            label: 'Custom Roles',
            value: roles.filter((role) => !role.isBuiltIn).length,
            note: 'Configurable',
            icon: FiSliders,
            noteColor: 'text-emerald-700',
          },
          {
            label: 'Assigned Employees',
            value: users.filter((user) => user.roles?.length > 0).length,
            note: '100% covered',
            icon: FiUsers,
            noteColor: 'text-emerald-800',
          },
        ].map((item) => (
          <div
            key={item.label}
            className="flex h-[76px] flex-col justify-between rounded-lg border border-slate-100 bg-white px-3.5 py-2.5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold tracking-wide text-slate-600">
                {item.label}
              </p>

              <item.icon size={15} className="text-slate-500" />
            </div>

            <div className="flex items-end justify-between">
              <p className="text-[23px] font-bold leading-none text-[#14283D]">
                {item.value}
              </p>

              <span className={`text-[11px] font-medium ${item.noteColor}`}>
                {item.note}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Roles Table */}
      <Card padded={false}>
        {/* Search and Filters */}
        <div className="flex flex-col gap-2 border-b border-slate-100 p-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <FiSearch
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by role name..."
              className="w-full rounded-lg border border-transparent bg-[#EEF3FF] py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-emerald-400"
            />
          </div>

          {/* Type Filter */}
          <div className="relative">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full appearance-none rounded-lg border border-transparent bg-[#EEF3FF] px-3 py-2.5 pr-8 text-xs outline-none focus:border-emerald-400 xl:w-[110px]"
            >
              <option>All types</option>
              <option>Custom</option>
              <option>System</option>
            </select>

            <FiChevronDown
              size={13}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
          </div>

          {/* Assigned Employees Filter */}
          <div className="relative">
            <select
              value={assignedCount}
              onChange={(e) => setAssignedCount(e.target.value)}
              className="w-full appearance-none rounded-lg border border-transparent bg-[#EEF3FF] px-3 py-2.5 pr-8 text-xs outline-none focus:border-emerald-400 xl:w-[145px]"
            >
              <option>Any assigned count</option>
              <option>None(0)</option>
              <option>1 - 3</option>
              <option>More than 4</option>
            </select>

            <FiChevronDown
              size={13}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
          </div>

          {/* Sorting */}
          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full appearance-none rounded-lg border border-transparent bg-[#EEF3FF] px-3 py-2.5 pr-9 text-xs outline-none focus:border-emerald-400 xl:w-[150px]"
            >
              <option value="Recently created">Sort: Recently created</option>
              <option value="Role name">Sort: Role name</option>
              <option value="Most assigned">Sort: Most assigned</option>
            </select>

            <FiFilter
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-[#F3F6FC] text-[12px] uppercase tracking-wide text-slate-600">
              <tr>
                {[
                  'Role name',
                  'Type',
                  'Assigned',
                  'Permissions',
                  'Created',
                  'Updated',
                  '',
                ].map((heading, index) => (
                  <th
                    key={index}
                    className="px-3 py-3 text-[12px] font-semibold text-[#3D4A42]"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filtered.map((role) => {
                const logs = auditLogsByRole[role.id] || []
                const createdLog = logs.find((log) => log.action === 'Role.Created')
                const latestUpdate = logs
                  .filter((log) => log.action === 'Role.PermissionsChanged')
                  .sort(
                    (a, b) => new Date(b.timestampUtc) - new Date(a.timestampUtc),
                  )[0]

                return (
                  <tr
                    key={role.id}
                    onClick={() => navigate(`/roles/${role.id}`)}
                    className="cursor-pointer text-xs transition-colors hover:bg-emerald-50/40"
                  >
                    <td className="px-3 py-4 text-[14px] font-semibold">
                      <Link
                        to={`/roles/${role.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="hover:text-emerald-700"
                      >
                        {roleDisplayName(role)}
                      </Link>
                    </td>

                    <td className="px-4 py-4">
                      <span className="rounded-full bg-[#DCE9FF] px-3 py-1 text-[11px] font-bold tracking-wider text-[#006C4C]">
                        {role.isBuiltIn ? 'System' : 'Custom'}
                      </span>
                    </td>

                    <td className="px-3 py-4 text-[14px] text-[#0B1C30]">
                      {assignedCountFor(role)}
                    </td>

                    <td className="px-3 py-4 text-[13px] text-[#0B1C30]">
                      {role.permissions?.length || 0} of{' '}
                      {catalogQuery.isPending
                        ? '…'
                        : catalogQuery.isError
                          ? '—'
                          : permissions.length}
                    </td>

                    <td className="px-3 py-4 text-[13px] text-[#3D4A42]">
                      {createdLog ? formatDate(createdLog.timestampUtc) : '—'}
                    </td>

                    <td className="px-3 py-4 text-[13px] text-[#3D4A42]">
                      {latestUpdate ? formatDate(latestUpdate.timestampUtc) : '—'}
                    </td>

                    {/* Actions */}
                    <td
                      data-role-menu
                      className="relative px-3 py-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setMenu(menu === role.id ? null : role.id)}
                        className="rounded p-1 hover:bg-slate-100"
                      >
                        <FiMoreHorizontal size={16} />
                      </button>

                      {menu === role.id && (
                        <div className="absolute right-8 top-8 z-20 w-48 rounded-lg border border-slate-100 bg-white p-1 shadow-lg">
                          <Link
                            onClick={() => setMenu(null)}
                            to={`/roles/${role.id}`}
                            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] text-[#14283D] hover:bg-slate-50"
                          >
                            <FiShield size={18} className="text-slate-500" />
                            View Details
                          </Link>

                          {canManage && (
                            <>
                              <Link
                                onClick={() => setMenu(null)}
                                to={`/roles/${role.id}/edit`}
                                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] text-[#14283D] hover:bg-slate-50"
                              >
                                <FiEdit2 size={18} className="text-slate-500" />
                                Edit Role
                              </Link>

                              <Link
                                to={`/roles/${role.id}/duplicate`}
                                onClick={() => setMenu(null)}
                                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] text-[#14283D] hover:bg-slate-50"
                              >
                                <FiCopy size={18} className="text-slate-500" />
                                Duplicate Role
                              </Link>

                              <div className="my-1 border-t border-slate-200" />

                              <button
                                type="button"
                                onClick={() => askDelete(role)}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-[13px] text-red-600 hover:bg-red-50"
                              >
                                <FiTrash2 size={16} />
                                Delete Role
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {!filtered.length && (
            <EmptyState
              title="No roles found"
              description="Try another search term or filter."
            />
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 px-4 py-3 text-[11px] text-slate-500">
          Showing {filtered.length} of {roles.length} roles
        </div>
      </Card>

      {deleteTarget && (
        <Modal
          onClose={() => {
            if (!deleteMutation.isPending) setDeleteTarget(null)
          }}
        >
          <h2 className="text-lg font-semibold text-[#0B1C30]">
            Delete role &quot;{roleDisplayName(deleteTarget)}&quot;?
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            This action cannot be undone. The role must not be assigned to any
            employee.
          </p>

          {deleteError && (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {deleteError}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(deleteTarget.id)}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {deleteMutation.isPending && (
                <FiLoader size={14} className="animate-spin" />
              )}
              Delete Role
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
