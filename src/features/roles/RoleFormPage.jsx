import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FiLoader, FiSearch } from 'react-icons/fi'
import { createRole, updateRolePermissions } from '@/api/rolesApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { parseApiError } from '@/features/users/errors.js'
import {
  useAllUsers,
  usePermissionCatalog,
} from '@/features/users/hooks.js'
import {
  Avatar,
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  Modal,
} from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'
import { groupPermissions } from './groupPermissions.js'
import { useRole } from './hooks.js'

const EMPTY_LIST = []

function PageHeading({ title, description, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-2">
      <div>
        <h1 className="text-[22px] font-bold leading-tight text-[#10233D]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-[13px] text-[#607D70]">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}

export default function RoleFormPage({ mode = 'create' }) {
  const { id } = useParams()
  const isEdit = mode === 'edit'
  const isDuplicate = mode === 'duplicate'
  const needsRole = isEdit || isDuplicate

  const roleQuery = useRole(id, needsRole && Boolean(id))
  const catalogQuery = usePermissionCatalog(true)

  const canReadUsers = useHasPermission('identity.user.read')
  const usersQuery = useAllUsers({}, canReadUsers)

  if ((needsRole && roleQuery.isPending) || catalogQuery.isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-[#5B6B7F]">
        <FiLoader className="animate-spin" size={15} />
        Loading role...
      </p>
    )
  }

  if (needsRole && roleQuery.isError) {
    return (
      <InPlaceMessage
        message={parseApiError(roleQuery.error).message || LOAD_ERROR}
        onRetry={() => roleQuery.refetch()}
      />
    )
  }

  if (catalogQuery.isError) {
    return (
      <InPlaceMessage
        message={parseApiError(catalogQuery.error).message || LOAD_ERROR}
        onRetry={() => catalogQuery.refetch()}
      />
    )
  }

  if (needsRole && !roleQuery.data) {
    return (
      <Card padded={false} flush className="p-8">
        <p className="font-semibold">Role not found.</p>
        <Link
          to="/roles"
          className="mt-4 inline-flex rounded-lg border border-[#60D9A7] bg-[#60D9A7] px-3.5 py-2 font-semibold text-[#06251A]"
        >
          Back to roles
        </Link>
      </Card>
    )
  }

  const users = usersQuery.data?.items ?? EMPTY_LIST

  return (
    <RoleForm
      key={`${mode}-${id ?? 'new'}-${roleQuery.data?.id ?? 'new'}`}
      mode={mode}
      role={roleQuery.data}
      permissions={catalogQuery.data ?? EMPTY_LIST}
      users={users}
      usersPending={canReadUsers && usersQuery.isPending}
      usersUnavailable={!canReadUsers || usersQuery.isError}
    />
  )
}

function RoleForm({
  mode,
  role,
  permissions,
  users,
  usersPending,
  usersUnavailable,
}) {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()

  const isEdit = mode === 'edit'
  const isDuplicate = mode === 'duplicate'
  const locked = isEdit && Boolean(role?.isBuiltIn)

  const [initialName] = useState(() =>
    isDuplicate ? `${role?.name ?? ''} Copy` : isEdit ? role?.name ?? '' : '',
  )
  const [initialMatrix] = useState(() =>
    Array.isArray(role?.permissions) ? [...role.permissions] : [],
  )

  const [name, setName] = useState(initialName)
  const [matrix, setMatrix] = useState(initialMatrix)
  const [moduleSearch, setModuleSearch] = useState('')
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [error, setError] = useState('')
  const [pendingPath, setPendingPath] = useState(null)

  const saveMutation = useMutation({
    mutationFn: () => {
      if (isEdit) return updateRolePermissions(id, matrix)
      return createRole({ name: name.trim(), permissionCodes: matrix })
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['roles'] }),
        queryClient.invalidateQueries({ queryKey: ['audit'] }),
      ])
      toast(
        isEdit ? 'Role permissions updated' : isDuplicate ? 'Role duplicated' : 'Role created',
      )

      if (isEdit) {
        navigate(`/roles/${id}`)
      } else {
        navigate(saved?.id ? `/roles/${saved.id}` : '/roles')
      }
    },
    onError: (saveError) => {
      setError(parseApiError(saveError).message || 'Failed to save role.')
    },
  })

  const permissionGroups = useMemo(
    () => groupPermissions(permissions),
    [permissions],
  )

  const visibleModules = useMemo(
    () =>
      permissionGroups.filter((module) => {
        const query = moduleSearch.trim().toLowerCase()

        return (
          module.name.toLowerCase().includes(query) ||
          Object.values(module.resources).some((resource) =>
            resource.name.toLowerCase().includes(query),
          )
        )
      }),
    [permissionGroups, moduleSearch],
  )

  const isDirty =
    name !== initialName ||
    [...matrix].sort().join('|') !== [...initialMatrix].sort().join('|')

  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (!isDirty || saveMutation.isPending) return

      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty, saveMutation.isPending])

  const enabledPermissions = matrix.length
  const totalPermissions = permissions.length
  const allPermissionsSelected =
    totalPermissions > 0 && enabledPermissions === totalPermissions

  const togglePermission = (permissionCode) => {
    setMatrix((current) =>
      current.includes(permissionCode)
        ? current.filter((code) => code !== permissionCode)
        : [...current, permissionCode],
    )
  }

  const toggleAllPermissions = () => {
    const allCodes = permissions.map((permission) => permission.code)

    setMatrix((current) =>
      current.length === allCodes.length ? [] : allCodes,
    )
  }

  const attemptLeave = (target) => {
    if (saveMutation.isPending) return
    if (isDirty) {
      setPendingPath(target)
      return
    }
    navigate(target)
  }

  const discardChanges = () => {
    const target = pendingPath
    setPendingPath(null)
    if (target) navigate(target)
  }

  const save = () => {
    if (saveMutation.isPending || locked) return

    if (!name.trim()) {
      setError('Role name is required.')
      return
    }

    setError('')
    saveMutation.mutate()
  }

  const assignedEmployees =
    isEdit && role
      ? users.filter((employee) => employee.roles?.includes(role.name))
      : EMPTY_LIST

  const employeeTerm = employeeSearch.trim().toLowerCase()
  const visibleEmployees = assignedEmployees.filter((employee) => {
    if (!employeeTerm) return true
    return (
      employee.fullName?.toLowerCase().includes(employeeTerm) ||
      employee.email?.toLowerCase().includes(employeeTerm) ||
      String(employee.id).toLowerCase().includes(employeeTerm)
    )
  })

  const saveDisabled = saveMutation.isPending || locked

  return (
    <>
      <div className="mb-4 rounded-lg bg-white px-5 py-2.5">
        <PageHeading
          title={
            isEdit
              ? `Edit Role — ${role?.name || 'Role'}`
              : isDuplicate
                ? 'Duplicate Role'
                : 'Create Role'
          }
          description={
            isDuplicate
              ? 'A new custom role pre-filled from an existing one.'
              : isEdit
                ? 'Update role details and configure module permissions.'
                : 'Define a custom role and the access it grants'
          }
          action={
            mode === 'create' ? null : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => save()}
                  disabled={saveDisabled}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-[#002114] hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saveMutation.isPending && (
                    <FiLoader size={14} className="animate-spin" />
                  )}
                  {isDuplicate ? 'Create Duplicate' : 'Save Changes'}
                </button>

                <button
                  type="button"
                  onClick={() => attemptLeave('/roles')}
                  disabled={saveMutation.isPending}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            )
          }
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        className="space-y-5 pb-8"
      >
        {/* Basic Information */}
        <Card padded={false} flush className="p-5">
          <div className="mb-4 flex items-center gap-24">
            <h2 className="text-[16px] font-semibold text-[#0B1C30]">
              Basic Information
            </h2>

            <span className="rounded-full bg-[#EEF2FF] px-2 py-1 text-[11px] font-semibold text-[#4338CA]">
              {locked ? 'System role' : 'Custom role'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <label className="text-[12px] font-semibold text-[#0B1C30]">
              Role name *
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setError('')
                }}
                disabled={isEdit}
                placeholder="e.g. Warehouse Supervisor"
                className="mt-2 w-full rounded-lg border border-slate-200 bg-[#EFF4FF] px-3 py-2.5 text-xs font-normal text-[#0B1C30] outline-none focus:border-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              />
            </label>

            {isEdit && (
              <p className="-mt-2 text-[11px] text-slate-400">
                Role names can’t be changed after creation.
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs text-red-600">
              {error}
            </p>
          )}

          {locked && (
            <p className="mt-3 text-xs text-amber-700">
              Built-in roles cannot be modified. Duplicate this role to create a
              customizable copy.
            </p>
          )}
        </Card>

        {/* Permissions Configuration */}
        <Card padded={false} flush className="p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-[16px] font-semibold text-[#0B1C30]">
              Permissions Configuration
            </h2>
            <div className="mt-4 flex items-center justify-between text-[13px] text-[#3D4A42]">
              <span>
                {enabledPermissions} of {totalPermissions} permissions enabled
              </span>

              <span className="ml-4">{permissionGroups.length} modules</span>
            </div>
          </div>
          <hr />
          <div className="flex flex-wrap items-center gap-4 pt-3">
            <div className="relative flex-1">
              <FiSearch
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={moduleSearch}
                onChange={(e) => setModuleSearch(e.target.value)}
                placeholder="Search modules..."
                className="w-full rounded-lg border border-slate-200 bg-[#EFF4FF] py-2 pl-8 pr-3 text-[14px] outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="button"
              onClick={toggleAllPermissions}
              disabled={locked || saveMutation.isPending}
              className="rounded-lg border border-slate-200 bg-[#EFF4FF] px-3 py-2 text-[14px] font-semibold text-[#0B1C30] hover:bg-[#E0EAFF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {allPermissionsSelected
                ? 'Deselect All'
                : 'Select All Permissions'}
            </button>

            <button
              type="button"
              onClick={() => setMatrix([])}
              disabled={locked || saveMutation.isPending}
              className="rounded-lg border border-slate-200 bg-[#EFF4FF] px-3 py-2 text-[14px] font-semibold text-[#0B1C30] hover:bg-[#E0EAFF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Clear All
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {visibleModules.map((module) => {
              const resources = Object.values(module.resources)
              const allModuleSelected = resources.every((resource) =>
                resource.actions.every((action) =>
                  matrix.includes(action.code),
                ),
              )

              return (
                <div
                  key={module.id}
                  className="overflow-hidden rounded-xl border border-[#DFE8F6] bg-white"
                >
                  {/* Module Header */}
                  <div className="flex items-center justify-between border-b border-[#EAF0F8] bg-white px-5 py-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#10233D]">
                        {module.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#607D70]">
                        {resources.length} resources
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={locked || saveMutation.isPending}
                      onClick={() => {
                        const moduleCodes = resources.flatMap((resource) =>
                          resource.actions.map((action) => action.code),
                        )

                        setMatrix((current) =>
                          allModuleSelected
                            ? current.filter(
                                (code) => !moduleCodes.includes(code),
                              )
                            : [...new Set([...current, ...moduleCodes])],
                        )
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#EFF4FF] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {allModuleSelected ? 'Deselect Module' : 'Select Module'}
                    </button>
                  </div>

                  {/* Resources */}
                  <div>
                    {resources.map((resource) => (
                      <div
                        key={resource.id}
                        className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-[#EAF0F8] px-5 py-4 last:border-0"
                      >
                        {/* Resource Name */}
                        <div className="w-full min-w-37.5 sm:w-50">
                          <p className="text-sm font-semibold text-[#10233D]">
                            {resource.name}
                          </p>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-1 flex-wrap items-center gap-x-7 gap-y-3">
                          {resource.actions.map((action) => (
                            <label
                              key={action.code}
                              className={`inline-flex items-center gap-2 text-sm text-[#52677F] ${
                                locked || saveMutation.isPending
                                  ? 'cursor-not-allowed opacity-60'
                                  : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={matrix.includes(action.code)}
                                disabled={locked || saveMutation.isPending}
                                onChange={() => togglePermission(action.code)}
                                className="custom-checkbox"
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

            {visibleModules.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                No modules or resources found.
              </p>
            )}
          </div>
        </Card>

        {/* Employee Assignment */}
        <Card padded={false} flush className="p-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0B1C30]">
                Employee Assignment
                <span className="ml-1 text-[13px] font-normal text-[#3D4A42]">
                  (optional)
                </span>
              </h2>
            </div>

            <span className="text-[13px] text-[#3D4A42]">
              {isEdit
                ? `${assignedEmployees.length} assigned`
                : 'Assign after saving'}
            </span>
          </div>

          {isEdit ? (
            <>
              <div className="relative mt-4">
                <FiSearch
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  placeholder="Search employees by name or ID..."
                  className="w-full rounded-lg border border-slate-200 bg-[#EFF4FF] py-2.5 pl-8 pr-3 text-[13px] text-[#6D7A72] outline-none focus:border-emerald-400"
                />
              </div>

              <div className="mt-3 divide-y divide-slate-100">
                {usersUnavailable ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Employee list is unavailable.
                  </p>
                ) : usersPending ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Loading employees...
                  </p>
                ) : visibleEmployees.length > 0 ? (
                  visibleEmployees.map((employee) => (
                    <div
                      key={employee.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={employee.fullName} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#10233D]">
                            {employee.fullName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {employee.email}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium ${
                          employee.isActive
                            ? 'bg-[#C1EED5] text-[#426D56]'
                            : 'bg-[#E5EEFF] text-[#52635A]'
                        }`}
                      >
                        {employee.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-xs text-slate-400">
                    {assignedEmployees.length > 0
                      ? 'No employees found.'
                      : 'No employees assigned to this role yet.'}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="mt-4 text-xs text-slate-500">
              Employees can be assigned to this role from User Management after
              the role is created.
            </p>
          )}
        </Card>

        {mode === 'create' && (
          <div className="flex justify-start gap-3 pt-4">
            <button
              type="button"
              onClick={() => save()}
              disabled={saveDisabled}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saveMutation.isPending && (
                <FiLoader size={14} className="animate-spin" />
              )}
              Create Role
            </button>

            <button
              type="button"
              onClick={() => attemptLeave('/roles')}
              disabled={saveMutation.isPending}
              className="rounded-lg px-5 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        )}
      </form>

      {pendingPath !== null && (
        <Modal onClose={() => setPendingPath(null)}>
          <h2 className="text-lg font-semibold text-[#0B1C30]">
            Discard unsaved changes?
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            You have unsaved changes. Are you sure you want to leave this page?
            Your changes will be lost.
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setPendingPath(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Keep editing
            </button>

            <button
              type="button"
              onClick={discardChanges}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Discard changes
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
