import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { activateUser, deactivateUser } from '@/api/usersApi.js'
import { useHasPermission } from '@/features/auth/usePermission.js'
import { useSession } from '@/features/auth/sessionContext.js'
import { SCOPE_OPTIONS } from '@/features/users/RoleScopeSections.jsx'
import RowMenu from '@/features/users/RowMenu.jsx'
import { parseApiError } from '@/features/users/errors.js'
import {
  MAX_ALL_USERS,
  useAllUsers,
  useInvalidateUsers,
  useLoginDirectory,
  useRoles,
  useUserCount,
  useUsers,
} from '@/features/users/hooks.js'
import { useAccountStatus } from '@/features/users/useAccountStatus.jsx'
import { formatDate, formatDateTime, shortId } from '@/shared/format.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import FilterDropdown from '@/shared/ui/FilterDropdown.jsx'
import {
  Avatar,
  Btn,
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  Modal,
  NO_PERMISSION,
  Pill,
  inputClass,
  selectClass,
  tdClass,
  thClass,
} from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'

const PAGE_SIZES = [10, 25, 50]
const STATUS_OPTIONS = ['All statuses', 'Active', 'Inactive']
const ALL_ROLES = 'All roles'
const ALL_SCOPES = 'All departments'
const LOGIN_OPTIONS = ['All', 'Has logged in', 'Never logged in']

function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

// Summary cards: two separate requests (Active, Inactive). Total = Active + Inactive.
// They are NOT an atomic snapshot, so Total may lag by a moment if users change between
// the two requests. If either request fails, Total is not shown (never a partial sum).
function SummaryCards() {
  const active = useUserCount(true)
  const inactive = useUserCount(false)
  const both = active.isSuccess && inactive.isSuccess

  const cards = [
    { label: 'Total Users', value: both ? active.data + inactive.data : null, failed: active.isError || inactive.isError },
    { label: 'Active Users', value: active.isSuccess ? active.data : null, failed: active.isError },
    { label: 'Inactive Users', value: inactive.isSuccess ? inactive.data : null, failed: inactive.isError },
  ]

  return (
    <div className="mb-5 grid grid-cols-3 gap-4 max-[620px]:grid-cols-1">
      {cards.map((card) => (
        <Card key={card.label} flush>
          <div className="text-[#5B6B7F]">{card.label}</div>
          <div className="mt-1 text-[28px] font-bold leading-tight">{card.value ?? '—'}</div>
          {card.failed && <div className="mt-1 text-xs text-[#E5484D]">Couldn’t load</div>}
        </Card>
      ))}
    </div>
  )
}

function pageButtons(current, total) {
  const numbers = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b)
  const items = []
  numbers.forEach((n, index) => {
    if (index > 0 && n - numbers[index - 1] > 1) items.push(`gap-${n}`)
    items.push(n)
  })
  return items
}

const pagerButton =
  'min-w-8 cursor-pointer rounded-lg border px-[10px] py-1 disabled:cursor-not-allowed disabled:opacity-50'

function Pager({ page, totalPages, onPage }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className={`${pagerButton} border-[#E4E9F1] bg-white`}
      >
        ‹
      </button>
      {pageButtons(page, totalPages).map((item) =>
        typeof item === 'string' ? (
          <span key={item} className="px-1 text-[#5B6B7F]">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPage(item)}
            className={`${pagerButton} ${
              item === page
                ? 'border-[#60D9A7] bg-[#60D9A7] font-semibold text-[#06251A]'
                : 'border-[#E4E9F1] bg-white'
            }`}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        className={`${pagerButton} border-[#E4E9F1] bg-white`}
      >
        ›
      </button>
    </div>
  )
}

// CSV of every user (all pages, up to the cap), from the same data the list uses.
function csvOf(users) {
  const cell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const rows = users.map((user) =>
    [user.fullName, user.id, user.email, user.roles.join('; '), user.scopes.join('; '), user.isActive ? 'Active' : 'Inactive', formatDate(user.createdAtUtc)]
      .map(cell)
      .join(','),
  )
  return [['Name', 'User ID', 'Email', 'Roles', 'Scopes', 'Status', 'Created'].map(cell).join(','), ...rows].join('\n')
}

function ExportDialog({ onClose }) {
  const toast = useToast()
  const all = useAllUsers({}, true)
  const csv = all.data ? csvOf(all.data.items) : ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(csv)
      toast('Copied to clipboard')
    } catch {
      toast('Couldn’t copy to the clipboard.')
    }
  }

  return (
    <Modal onClose={onClose}>
      <h3 className="mb-1 mt-0 text-[1.17em] font-bold">Export Users</h3>
      {all.isPending ? (
        <p className="text-[#5B6B7F]">Loading…</p>
      ) : all.isError ? (
        <InPlaceMessage message={LOAD_ERROR} onRetry={() => all.refetch()} />
      ) : (
        <>
          <p className="mt-0 text-[#5B6B7F]">
            {all.data.items.length} users as CSV.
            {!all.data.complete && ` Only the first ${MAX_ALL_USERS.toLocaleString()} of ${all.data.total.toLocaleString()} users are included.`}
          </p>
          <textarea
            readOnly
            value={csv}
            aria-label="Users as CSV"
            className={`${inputClass} h-[180px] font-mono text-xs`}
          />
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        <Btn onClick={onClose}>Close</Btn>
        <Btn variant="primary" disabled={!all.data} onClick={copy}>
          Copy CSV
        </Btn>
      </div>
    </Modal>
  )
}

export default function UsersListTab() {
  const navigate = useNavigate()
  const toast = useToast()
  const invalidate = useInvalidateUsers()
  const { user: me } = useSession()
  const canCreate = useHasPermission('identity.user.create')
  const canUpdate = useHasPermission('identity.user.update')
  const canReadRoles = useHasPermission('identity.role.read')
  const canAudit = useHasPermission('identity.audit.read')
  const status = useAccountStatus()
  const roles = useRoles(canReadRoles)
  const logins = useLoginDirectory(canAudit)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(STATUS_OPTIONS[0])
  const [roleFilter, setRoleFilter] = useState(ALL_ROLES)
  const [scopeFilter, setScopeFilter] = useState(ALL_SCOPES)
  const [loginFilter, setLoginFilter] = useState(LOGIN_OPTIONS[0])
  const [moreOpen, setMoreOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])
  const [selected, setSelected] = useState([])
  const [exporting, setExporting] = useState(false)
  const [bulk, setBulk] = useState({ pending: false, confirmSuspend: false })
  const debouncedSearch = useDebounced(search)

  const isManager = roleFilter === 'Manager'
  const roleActive = roleFilter !== ALL_ROLES
  const scopeActive = isManager && scopeFilter !== ALL_SCOPES
  const loginActive = loginFilter !== LOGIN_OPTIONS[0]
  // The API cannot filter by role, scope or sign-in. While one of these is active the
  // complete set matching the server-side filters is loaded and filtered, then paged here.
  // Filtering one page would be misleading.
  const clientMode = roleActive || scopeActive || loginActive

  const serverFilters = {
    search: debouncedSearch.trim().slice(0, 100) || undefined,
    isActive: statusFilter === 'Active' ? true : statusFilter === 'Inactive' ? false : undefined,
  }

  const paged = useUsers({ page, pageSize, ...serverFilters }, !clientMode)
  const all = useAllUsers(serverFilters, clientMode)

  const lastLoginOf = (user) => logins.data?.lastLogin.get(user.id)

  const filtered = useMemo(() => {
    if (!clientMode || !all.data) return []
    return all.data.items.filter((user) => {
      if (roleActive && !user.roles.includes(roleFilter)) return false
      if (scopeActive && !user.scopes.includes(scopeFilter)) return false
      if (loginFilter === 'Has logged in' && !logins.data?.lastLogin.has(user.id)) return false
      if (loginFilter === 'Never logged in' && logins.data?.lastLogin.has(user.id)) return false
      return true
    })
  }, [clientMode, all.data, roleActive, roleFilter, scopeActive, scopeFilter, loginFilter, logins.data])

  const waitingForLogins = loginActive && logins.isPending
  const list = clientMode
    ? {
        isPending: all.isPending || waitingForLogins,
        isError: all.isError || (loginActive && logins.isError),
        error: all.error ?? logins.error,
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        total: filtered.length,
        refetch: () => {
          all.refetch()
          if (loginActive) logins.refetch()
        },
      }
    : {
        isPending: paged.isPending,
        isError: paged.isError && !paged.data,
        error: paged.error,
        items: paged.data?.items ?? [],
        total: paged.data?.meta?.totalCount ?? 0,
        refetch: () => paged.refetch(),
      }

  const totalPages = Math.max(1, Math.ceil(list.total / pageSize))
  const from = list.total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, list.total)
  const visibleSelected = list.items.filter((user) => selected.includes(user.id))
  const allVisibleSelected = list.items.length > 0 && visibleSelected.length === list.items.length

  const resetView = () => {
    setPage(1)
    setSelected([])
  }

  function menuItems(user) {
    const entries = [{ label: 'View Profile', onSelect: () => navigate(`/users/${user.id}`) }]
    if (canUpdate) {
      entries.push({ label: 'Edit User', onSelect: () => navigate(`/users/${user.id}/edit`) })
      if (user.id !== me?.id) {
        entries.push({
          label: user.isActive ? 'Suspend Account' : 'Reactivate Account',
          danger: user.isActive,
          onSelect: () => status.toggle(user),
        })
      }
    }
    return entries
  }

  // Bulk actions: one backend call per account (there is no bulk endpoint). The summary
  // appears only after every call has answered; you cannot suspend your own account.
  async function runBulk(activate) {
    const targets = visibleSelected.filter((user) => (activate ? !user.isActive : user.isActive && user.id !== me?.id))
    setBulk({ pending: true, confirmSuspend: false })
    let done = 0
    let failure = null
    for (const user of targets) {
      try {
        await (activate ? activateUser(user.id) : deactivateUser(user.id))
        done += 1
      } catch (error) {
        failure ??= parseApiError(error).message
      }
    }
    await invalidate()
    setBulk({ pending: false, confirmSuspend: false })
    setSelected([])

    const verb = activate ? 'reactivate' : 'suspend'
    if (targets.length === 0) toast(`No selected account can be ${activate ? 'reactivated' : 'suspended'}.`)
    else if (failure) toast(`Couldn’t ${verb} ${targets.length - done} of ${targets.length} accounts: ${failure}`)
    else toast(`${done} ${done === 1 ? 'account' : 'accounts'} ${activate ? 'reactivated' : 'suspended'}`)
  }

  const lastLoginCell = (user) => {
    if (!canAudit) return '—'
    const last = lastLoginOf(user)
    if (last) return formatDateTime(last)
    if (logins.isSuccess && logins.data.complete) return 'Never'
    return '—'
  }

  let body
  if (list.isPending) {
    body = (
      <tr>
        <td colSpan={8} className={`${tdClass} text-center text-[#5B6B7F]`}>
          Loading…
        </td>
      </tr>
    )
  } else if (list.items.length === 0) {
    body = (
      <tr>
        <td colSpan={8} className={`${tdClass} text-center text-[#5B6B7F]`}>
          No users found.
        </td>
      </tr>
    )
  } else {
    body = list.items.map((user) => (
      <tr
        key={user.id}
        onClick={() => navigate(`/users/${user.id}`)}
        className="cursor-pointer hover:[&>td]:bg-[#EEF3FB]"
      >
        <td className={tdClass} onClick={(event) => event.stopPropagation()}>
          <input
            type="checkbox"
            aria-label={`Select ${user.fullName}`}
            checked={selected.includes(user.id)}
            onChange={() =>
              setSelected((current) =>
                current.includes(user.id) ? current.filter((id) => id !== user.id) : [...current, user.id],
              )
            }
          />
        </td>
        <td className={tdClass}>
          <span className="flex items-center gap-[10px]">
            <Avatar name={user.fullName} />
            <b>{user.fullName}</b>
          </span>
        </td>
        <td className={`${tdClass} font-semibold text-[#0B6B4A]`} title={user.id}>
          {shortId(user.id)}
        </td>
        <td className={tdClass}>{user.email}</td>
        <td className={tdClass}>
          <span className="flex flex-wrap gap-1">
            {user.roles.length ? user.roles.map((role) => <Pill key={role}>{role}</Pill>) : '—'}
          </span>
        </td>
        <td className={`${tdClass} text-[#5B6B7F]`}>{lastLoginCell(user)}</td>
        <td className={tdClass}>
          <Pill tone={user.isActive ? 'ok' : 'bad'}>{user.isActive ? 'Active' : 'Inactive'}</Pill>
        </td>
        <td className={tdClass} onClick={(event) => event.stopPropagation()}>
          <RowMenu label={`Actions for ${user.fullName}`} items={menuItems(user)} />
        </td>
      </tr>
    ))
  }

  const roleOptions = roles.data ? [ALL_ROLES, ...roles.data.map((role) => role.name)] : [ALL_ROLES]
  const loginDropdown = (
    <FilterDropdown
      icon="layers"
      options={LOGIN_OPTIONS}
      value={loginFilter}
      interactive={canAudit}
      onChange={(value) => {
        setLoginFilter(value)
        resetView()
      }}
    />
  )

  return (
    <>
      <PageHead
        title="User Management"
        subtitle="Manage users, roles, department access, authentication, and security."
        actions={
          <>
            <Btn onClick={() => setExporting(true)}>Export Users</Btn>
            {canCreate && (
              <Btn variant="primary" onClick={() => navigate('/users/new')}>
                + Create User
              </Btn>
            )}
          </>
        }
      />

      <SummaryCards />

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search users"
            placeholder="Search by name or email"
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value)
              resetView()
            }}
            className={`${inputClass} min-w-[220px] flex-1`}
          />
          <FilterDropdown
            icon="status"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value)
              resetView()
            }}
          />
          <span title={canReadRoles ? undefined : NO_PERMISSION}>
            <FilterDropdown
              icon="role"
              options={roleOptions}
              value={roleFilter}
              interactive={Boolean(roles.data)}
              onChange={(value) => {
                setRoleFilter(value)
                setScopeFilter(ALL_SCOPES)
                if (value !== 'Manager') setMoreOpen(false)
                resetView()
              }}
            />
          </span>
          {isManager && (
            <FilterDropdown
              icon="layers"
              options={[ALL_SCOPES, ...SCOPE_OPTIONS]}
              value={scopeFilter}
              onChange={(value) => {
                setScopeFilter(value)
                resetView()
              }}
            />
          )}
          {isManager ? (
            <Btn onClick={() => setMoreOpen((open) => !open)}>More filters</Btn>
          ) : (
            <span title={canAudit ? undefined : NO_PERMISSION}>{loginDropdown}</span>
          )}
        </div>
        {isManager && moreOpen && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span title={canAudit ? undefined : NO_PERMISSION}>{loginDropdown}</span>
          </div>
        )}
        {clientMode && all.data && !all.data.complete && (
          <p className="mb-0 mt-3 text-[#5B6B7F]">
            Filters were applied to the first {MAX_ALL_USERS.toLocaleString()} of {all.data.total.toLocaleString()} users.
          </p>
        )}
        {loginFilter === 'Never logged in' && logins.data && !logins.data.complete && (
          <p className="mb-0 mt-3 text-[#5B6B7F]">
            Only the latest part of the audit history was checked, so this may include users who signed in earlier.
          </p>
        )}
      </Card>

      {selected.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#E4E9F1] bg-white p-4">
          <b>{selected.length} selected</b>
          {canUpdate && (
            <>
              <Btn variant="danger" disabled={bulk.pending} onClick={() => setBulk({ ...bulk, confirmSuspend: true })}>
                Suspend
              </Btn>
              <Btn disabled={bulk.pending} onClick={() => runBulk(true)}>
                Reactivate
              </Btn>
            </>
          )}
          <Btn disabled={bulk.pending} onClick={() => setSelected([])}>
            Clear selection
          </Btn>
        </div>
      )}

      {list.isError ? (
        list.error?.response?.status === 403 ? (
          <InPlaceMessage tone="muted" message={NO_PERMISSION} />
        ) : (
          <InPlaceMessage message={LOAD_ERROR} onRetry={list.refetch} />
        )
      ) : (
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>
                    <input
                      type="checkbox"
                      aria-label="Select all users on this page"
                      checked={allVisibleSelected}
                      onChange={() => setSelected(allVisibleSelected ? [] : list.items.map((user) => user.id))}
                    />
                  </th>
                  <th className={thClass}>User</th>
                  <th className={thClass}>User ID</th>
                  <th className={thClass}>Email</th>
                  <th className={thClass}>Roles</th>
                  <th className={thClass}>Last login</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass} />
                </tr>
              </thead>
              <tbody>{body}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E9F1] p-3">
            <span className="text-[#5B6B7F]">
              Showing {from}–{to} of {list.total} users
            </span>
            <span className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value))
                  resetView()
                }}
                className={selectClass}
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size} / page
                  </option>
                ))}
              </select>
              <Pager
                page={page}
                totalPages={totalPages}
                onPage={(next) => {
                  setPage(next)
                  setSelected([])
                }}
              />
            </span>
          </div>
        </Card>
      )}

      {exporting && <ExportDialog onClose={() => setExporting(false)} />}

      {bulk.confirmSuspend && (
        <Modal onClose={() => setBulk({ ...bulk, confirmSuspend: false })}>
          <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Suspend selected accounts?</h3>
          <p className="m-0 text-[#5B6B7F]">
            The selected accounts will not be able to sign in or refresh their session until they are reactivated.
            Your own account is skipped.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            <Btn onClick={() => setBulk({ ...bulk, confirmSuspend: false })}>Cancel</Btn>
            <Btn variant="primary" onClick={() => runBulk(false)}>
              Suspend accounts
            </Btn>
          </div>
        </Modal>
      )}

      {status.dialog}
    </>
  )
}
