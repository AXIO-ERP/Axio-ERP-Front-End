import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { setUserRoles, setUserScopes, updateUser } from '@/api/usersApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import EmployeeSection from '@/features/users/EmployeeSection.jsx'
import {
  MANAGER_ROLE,
  RolesSection,
  ScopeSection,
  SectionCard,
} from '@/features/users/RoleScopeSections.jsx'
import { failureMessage, parseApiError } from '@/features/users/errors.js'
import { useInvalidateUsers, useRoles, useUser } from '@/features/users/hooks.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import FormField from '@/shared/ui/FormField.jsx'
import {
  Btn,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  inputClass,
} from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'

const toggleItem = (list, item) =>
  list.includes(item) ? list.filter((value) => value !== item) : [...list, item]

const sameSet = (a, b) => a.length === b.length && a.every((item) => b.includes(item))

function EditForm({ user, roles }) {
  const navigate = useNavigate()
  const toast = useToast()
  const invalidate = useInvalidateUsers()
  const canAssign = useHasPermission('identity.user.assignRole')

  // Role names -> ids once the role list is available (writes take ids).
  const initialRoleIds = roles.data
    ? roles.data.filter((role) => user.roles.includes(role.name)).map((role) => role.id)
    : []

  const [fullName, setFullName] = useState(user.fullName)
  const [roleIds, setRoleIds] = useState(initialRoleIds)
  const [scopes, setScopes] = useState(user.scopes)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const rolesReady = Boolean(roles.data)
  const managerSelected = Boolean(
    roles.data?.some((role) => role.name === MANAGER_ROLE && roleIds.includes(role.id)),
  )

  async function save() {
    const localErrors = {}
    if (!fullName.trim()) localErrors.fullName = 'Required'
    if (canAssign && rolesReady && roleIds.length === 0) localErrors.roleIds = 'Select at least one role'
    setErrors(localErrors)
    if (Object.keys(localErrors).length > 0) return

    // Only what the backend can store, and only what actually changed.
    const calls = []
    if (fullName.trim() !== user.fullName) calls.push(() => updateUser(user.id, { fullName: fullName.trim() }))
    if (canAssign && rolesReady && !sameSet(roleIds, initialRoleIds)) calls.push(() => setUserRoles(user.id, roleIds))
    if (canAssign && !sameSet(scopes, user.scopes)) calls.push(() => setUserScopes(user.id, scopes))

    if (calls.length === 0) return // nothing to save: no request and no success message

    setSaving(true)
    try {
      for (const call of calls) await call() // sequential: stop at the first failure
      await invalidate()
      toast('Changes saved')
      navigate(`/users/${user.id}`)
    } catch (error) {
      await invalidate() // show whatever was saved before the failure
      const parsed = parseApiError(error)
      if (Object.keys(parsed.fields).length > 0) setErrors(parsed.fields)
      else toast(failureMessage('save changes', error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHead title="Edit User" subtitle={user.fullName} />

      <SectionCard title="User details">
        <div className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-2 max-[620px]:grid-cols-1">
          <FormField label="Full name" required error={errors.fullName}>
            <input
              className={inputClass}
              value={fullName}
              maxLength={200}
              onChange={(event) => setFullName(event.target.value)}
            />
          </FormField>
          {/* STATIC: the backend cannot change an email address. Shows the real value, never sent. */}
          <FormField label="Email">
            <input className={inputClass} value={user.email} readOnly />
          </FormField>
          {/* STATIC: no endpoint lets an admin set a password. Never sent. */}
          <FormField label="Password">
            <input type="password" className={inputClass} value="" readOnly />
          </FormField>
        </div>
      </SectionCard>

      <EmployeeSection />

      <RolesSection
        roles={roles}
        selectedIds={roleIds}
        onToggle={(id) => setRoleIds((current) => toggleItem(current, id))}
        error={errors.roleIds}
        disabled={!canAssign}
        subtitle="Select one or more roles for this user."
      />

      {managerSelected && (
        <ScopeSection
          selected={scopes}
          disabled={!canAssign}
          onToggle={(scope) => setScopes((current) => toggleItem(current, scope))}
        />
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-[#E4E9F1] bg-white p-4">
        <Btn disabled={saving} onClick={() => navigate(`/users/${user.id}`)}>
          Cancel
        </Btn>
        <Btn variant="primary" disabled={saving} onClick={save}>
          Save Changes
        </Btn>
      </div>
    </>
  )
}

export default function EditUserPage() {
  const { id } = useParams()
  const canReadRoles = useHasPermission('identity.role.read')
  const user = useUser(id)
  const roles = useRoles(canReadRoles)

  if (user.isPending) return <p className="text-[#5B6B7F]">Loading…</p>
  if (user.isError) {
    const status = user.error?.response?.status
    if (status === 404) return <InPlaceMessage tone="muted" message="User not found." />
    if (status === 403) return <InPlaceMessage tone="muted" message={NO_PERMISSION} />
    return <InPlaceMessage message={LOAD_ERROR} onRetry={() => user.refetch()} />
  }

  // The form's initial role selection needs the role list, so wait for it when it can load.
  if (canReadRoles && roles.isPending) return <p className="text-[#5B6B7F]">Loading…</p>

  // Remounts if the roles arrive later (after a retry) so the initial selection is correct.
  return <EditForm key={`${user.data.id}-${roles.data ? 'roles' : 'no-roles'}`} user={user.data} roles={roles} />
}
