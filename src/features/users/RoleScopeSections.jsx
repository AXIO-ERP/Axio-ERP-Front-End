import { Card, InPlaceMessage, LOAD_ERROR, NO_PERMISSION } from '@/shared/ui/primitives.jsx'

// Scopes the backend accepts (PUT /users/{id}/scopes, POST /users). There is no endpoint
// listing them, so they are fixed here. The design's other department names are not valid
// backend values and are intentionally not offered.
export const SCOPE_OPTIONS = ['Sales', 'Purchasing', 'Warehouse', 'Finance']

// The Manager role is the only one whose permissions depend on department scopes.
export const MANAGER_ROLE = 'Manager'

export function SectionCard({ title, subtitle, children }) {
  return (
    <Card>
      <h3 className="m-0 text-[1.17em] font-bold">{title}</h3>
      {subtitle && <p className="mb-4 mt-1 text-[#5B6B7F]">{subtitle}</p>}
      {children}
    </Card>
  )
}

function CheckCard({ checked, disabled, onChange, children }) {
  return (
    <label
      className={`flex items-start justify-between gap-[14px] rounded-[10px] p-[14px] ${
        disabled ? 'cursor-default' : 'cursor-pointer'
      } ${
        checked
          ? 'border-[1.5px] border-[#60D9A7] bg-[rgba(96,217,167,.08)]'
          : 'border border-[#E4E9F1] bg-white hover:border-[#cbd5e1]'
      }`}
    >
      <span className="min-w-0 font-semibold">{children}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={disabled ? undefined : onChange}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`mt-[2px] grid h-5 w-5 flex-none place-items-center rounded-md border-[1.5px] ${
          checked ? 'border-[#60D9A7] bg-[#60D9A7] text-[#06251A]' : 'border-[#cbd5e1] bg-white'
        }`}
      >
        {checked && (
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m5 12 5 5L20 7" />
          </svg>
        )}
      </span>
    </label>
  )
}

const gridClass = 'grid grid-cols-3 gap-4 max-[900px]:grid-cols-2 max-[620px]:grid-cols-1'

// roles: the query result of GET /roles. Role names come with ids; writes use ids.
export function RolesSection({ roles, selectedIds, onToggle, error, disabled = false, subtitle }) {
  let body
  if (roles.isPending && roles.fetchStatus !== 'idle') {
    body = <p className="m-0 text-[#5B6B7F]">Loading…</p>
  } else if (roles.isError) {
    body =
      roles.error?.response?.status === 403 ? (
        <InPlaceMessage tone="muted" message={NO_PERMISSION} />
      ) : (
        <InPlaceMessage message={LOAD_ERROR} onRetry={() => roles.refetch()} />
      )
  } else if (!roles.data) {
    body = <InPlaceMessage tone="muted" message={NO_PERMISSION} />
  } else {
    body = (
      <div className={gridClass}>
        {roles.data.map((role) => (
          <CheckCard
            key={role.id}
            checked={selectedIds.includes(role.id)}
            disabled={disabled}
            onChange={() => onToggle(role.id)}
          >
            {role.name}
          </CheckCard>
        ))}
      </div>
    )
  }

  return (
    <SectionCard title="Roles" subtitle={subtitle}>
      {body}
      {error && (
        <div role="alert" className="mt-2 text-xs text-[#E5484D]">
          {error}
        </div>
      )}
    </SectionCard>
  )
}

export function ScopeSection({ selected, onToggle, disabled = false }) {
  return (
    <SectionCard
      title="Department scope"
      subtitle="Manager access is limited to the departments selected here."
    >
      <div className={gridClass}>
        {SCOPE_OPTIONS.map((scope) => (
          <CheckCard
            key={scope}
            checked={selected.includes(scope)}
            disabled={disabled}
            onChange={() => onToggle(scope)}
          >
            {scope}
          </CheckCard>
        ))}
      </div>
    </SectionCard>
  )
}
