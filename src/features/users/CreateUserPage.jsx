import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { createUser } from '@/api/usersApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import EmployeeSection from '@/features/users/EmployeeSection.jsx'
import {
  MANAGER_ROLE,
  RolesSection,
  ScopeSection,
  SectionCard,
} from '@/features/users/RoleScopeSections.jsx'
import { failureMessage, parseApiError } from '@/features/users/errors.js'
import { useInvalidateUsers, useRoles } from '@/features/users/hooks.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import FormField from '@/shared/ui/FormField.jsx'
import { Btn, inputClass } from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'

const EMPTY = { fullName: '', email: '', password: '', roleIds: [], scopes: [] }
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const toggleItem = (list, item) =>
  list.includes(item) ? list.filter((value) => value !== item) : [...list, item]

// Required-field checks only. The password policy and every other rule are the server's,
// and its messages are shown under the matching field.
function validate(form) {
  const errors = {}
  if (!form.fullName.trim()) errors.fullName = 'Required'
  if (!form.email.trim()) errors.email = 'Required'
  else if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address'
  if (!form.password) errors.password = 'Required'
  if (form.roleIds.length === 0) errors.roleIds = 'Select at least one role'
  return errors
}

export default function CreateUserPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const invalidate = useInvalidateUsers()
  const canReadRoles = useHasPermission('identity.role.read')
  const roles = useRoles(canReadRoles)

  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)

  const create = useMutation({ mutationFn: createUser })

  const managerSelected = Boolean(
    roles.data?.some((role) => role.name === MANAGER_ROLE && form.roleIds.includes(role.id)),
  )

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  async function submit(addAnother) {
    const localErrors = validate(form)
    setErrors(localErrors)
    if (Object.keys(localErrors).length > 0) return

    try {
      await create.mutateAsync({
        email: form.email.trim(),
        fullName: form.fullName.trim(),
        password: form.password,
        roleIds: form.roleIds,
        scopes: managerSelected ? form.scopes : [],
      })
      await invalidate()
      toast('User created')
      if (addAnother) {
        setForm(EMPTY)
        setErrors({})
      } else {
        navigate('/users')
      }
    } catch (error) {
      const parsed = parseApiError(error)
      const fieldErrors = { ...parsed.fields }
      if (parsed.code === 'USER_EMAIL_EXISTS') fieldErrors.email = parsed.message
      setErrors(fieldErrors)
      // Field errors are shown inline. Anything else goes to the toast; the form keeps its data.
      if (Object.keys(fieldErrors).length === 0) toast(failureMessage('create user', error))
    }
  }

  return (
    <>
      <PageHead title="Create User" subtitle="Add a new user account." />

      <SectionCard title="User details">
        <div className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-2 max-[620px]:grid-cols-1">
          <FormField label="Full name" required error={errors.fullName}>
            <input
              className={inputClass}
              value={form.fullName}
              maxLength={200}
              autoComplete="off"
              onChange={update('fullName')}
            />
          </FormField>
          <FormField label="Email" required error={errors.email}>
            <input
              type="email"
              className={inputClass}
              value={form.email}
              maxLength={256}
              autoComplete="off"
              onChange={update('email')}
            />
          </FormField>
          <FormField label="Password" required error={errors.password}>
            <span className="relative block">
              <input
                type={showPassword ? 'text' : 'password'}
                className={`${inputClass} pr-10`}
                value={form.password}
                maxLength={128}
                placeholder="At least 10 characters"
                autoComplete="new-password"
                onChange={update('password')}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((shown) => !shown)}
                className="absolute right-[10px] top-1/2 -translate-y-1/2 cursor-pointer text-xs text-[#5B6B7F]"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </FormField>
        </div>
      </SectionCard>

      <EmployeeSection />

      <RolesSection
        roles={roles}
        selectedIds={form.roleIds}
        onToggle={(id) => setForm((current) => ({ ...current, roleIds: toggleItem(current.roleIds, id) }))}
        error={errors.roleIds}
        subtitle="Select one or more roles for this user."
      />

      {managerSelected && (
        <ScopeSection
          selected={form.scopes}
          onToggle={(scope) => setForm((current) => ({ ...current, scopes: toggleItem(current.scopes, scope) }))}
        />
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-[#E4E9F1] bg-white p-4">
        <Btn disabled={create.isPending} onClick={() => navigate('/users')}>
          Cancel
        </Btn>
        <Btn disabled={create.isPending} onClick={() => submit(true)}>
          Create &amp; Add Another
        </Btn>
        <Btn variant="primary" disabled={create.isPending} onClick={() => submit(false)}>
          Create User
        </Btn>
      </div>
    </>
  )
}
