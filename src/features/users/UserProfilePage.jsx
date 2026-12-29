import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useHasPermission } from '@/features/auth/usePermission.js'
import ProfileActivityTab from '@/features/users/ProfileActivityTab.jsx'
import ProfilePermissionsTab from '@/features/users/ProfilePermissionsTab.jsx'
import ProfileSecurityTab from '@/features/users/ProfileSecurityTab.jsx'
import ProfileSessionsTab from '@/features/users/ProfileSessionsTab.jsx'
import { actionLabel, namesNeeded } from '@/features/users/audit.js'
import { useEffectivePermissions, useUser, useUserAudit, useUserNames } from '@/features/users/hooks.js'
import { useAccountStatus } from '@/features/users/useAccountStatus.jsx'
import { formatDate, formatDateTime } from '@/shared/format.js'
import {
  Avatar,
  Btn,
  Card,
  InPlaceMessage,
  KeyValue,
  LOAD_ERROR,
  NO_PERMISSION,
  Pill,
  Pills,
} from '@/shared/ui/primitives.jsx'
import TabBar from '@/shared/ui/TabBar.jsx'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'permissions', label: 'Roles & Permissions' },
  { key: 'security', label: 'Security' },
  { key: 'activity', label: 'Activity Log' },
  { key: 'sessions', label: 'Sessions' },
]

function HistoryCard({ audit, canAudit }) {
  let body
  if (!canAudit) body = <p className="m-0 text-[#5B6B7F]">{NO_PERMISSION}</p>
  else if (audit.isPending) body = <p className="m-0 text-[#5B6B7F]">Loading…</p>
  else if (audit.isError) {
    body =
      audit.error?.response?.status === 403 ? (
        <p className="m-0 text-[#5B6B7F]">{NO_PERMISSION}</p>
      ) : (
        <InPlaceMessage message={LOAD_ERROR} onRetry={() => audit.refetch()} />
      )
  } else if (audit.data.items.length === 0) body = <p className="m-0 text-[#5B6B7F]">No history recorded.</p>
  else {
    body = (
      <ul className="m-0 list-none p-0">
        {audit.data.items.slice(0, 5).map((entry) => (
          <li key={entry.id} className="flex gap-3 border-b border-[#E4E9F1] py-2 last:border-b-0">
            <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-[#60D9A7]" />
            <span className="min-w-0">
              <b>{actionLabel(entry.action)}</b>
              <span className="block text-xs text-[#5B6B7F]">{formatDateTime(entry.timestampUtc)}</span>
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <Card flush className="col-span-full">
      <h3 className="mb-3 mt-0 text-[1.17em] font-bold">History</h3>
      {body}
    </Card>
  )
}

function Overview({ user, effective, audit, canAudit }) {
  const data = effective.data
  const custom = data ? data.activeGrants.length + data.activeDenies.length : 0
  const inherited = data ? Math.max(0, data.managedPermissions.length - data.activeDenies.length) : 0

  // Last sign-in from the user's audit rows; "Never" only when the whole history was read.
  const login = audit.data?.items.find((entry) => entry.action === 'User.LoggedIn')
  let lastLogin = '—'
  if (canAudit && audit.isSuccess) {
    lastLogin = login ? formatDateTime(login.timestampUtc) : audit.data.complete ? 'Never' : '—'
  }

  return (
    <div className="grid grid-cols-2 gap-5 max-[900px]:grid-cols-1">
      <Card flush>
        <h3 className="mb-3 mt-0 text-[1.17em] font-bold">User information</h3>
        <KeyValue label="User ID">
          <span className="break-all">{user.id}</span>
        </KeyValue>
        <KeyValue label="Full name">{user.fullName}</KeyValue>
        <KeyValue label="Email">{user.email}</KeyValue>
        <KeyValue label="Created">{formatDate(user.createdAtUtc)}</KeyValue>
        {/* BACKEND DEPENDENCY: UserDto has no created-by or last-updated fields. */}
        <KeyValue label="Created by">—</KeyValue>
        <KeyValue label="Last updated">—</KeyValue>
      </Card>

      <Card flush>
        <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Current access</h3>
        <KeyValue label="Assigned roles">
          <Pills values={user.roles} />
        </KeyValue>
        <KeyValue label="Department scope">
          <Pills values={user.scopes} />
        </KeyValue>
        <KeyValue label="Effective permissions">
          {data ? `${inherited} inherited · ${custom} custom` : '—'}
        </KeyValue>
        <KeyValue label="Last login">{lastLogin}</KeyValue>
      </Card>

      <HistoryCard audit={audit} canAudit={canAudit} />
    </div>
  )
}

function Profile({ user }) {
  const navigate = useNavigate()
  const canUpdate = useHasPermission('identity.user.update')
  const canAudit = useHasPermission('identity.audit.read')
  const status = useAccountStatus()
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const tab = TABS.some((item) => item.key === requested) ? requested : TABS[0].key

  // Effective permissions exist only for active users (the backend answers 404 otherwise).
  const effective = useEffectivePermissions(user.id, user.isActive)
  // One audit query (everything recorded about this user) feeds Overview, Security and Activity.
  const audit = useUserAudit(user.id, canAudit)
  const names = useUserNames(namesNeeded(audit.data?.items ?? []))

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={user.fullName} large />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="m-0 text-[26px] font-bold">{user.fullName}</h1>
              <Pill tone={user.isActive ? 'ok' : 'bad'}>{user.isActive ? 'Active' : 'Inactive'}</Pill>
            </div>
            <p className="m-0 mt-1 text-[#5B6B7F]">
              <span className="break-all">{user.id}</span>
              <br />
              <span className="break-all">{user.email}</span>
            </p>
          </div>
          {canUpdate && (
            <Btn variant="primary" onClick={() => navigate(`/users/${user.id}/edit`)}>
              Edit User
            </Btn>
          )}
        </div>
      </Card>

      <TabBar
        tabs={TABS}
        current={tab}
        onChange={(key) => setParams(key === TABS[0].key ? {} : { tab: key })}
      />

      {tab === 'overview' && <Overview user={user} effective={effective} audit={audit} canAudit={canAudit} />}
      {tab === 'permissions' && <ProfilePermissionsTab user={user} effective={effective} />}
      {tab === 'security' && (
        <ProfileSecurityTab user={user} audit={audit} canAudit={canAudit} names={names} status={status} />
      )}
      {tab === 'activity' && <ProfileActivityTab audit={audit} canAudit={canAudit} names={names} />}
      {tab === 'sessions' && <ProfileSessionsTab user={user} />}

      {status.dialog}
    </>
  )
}

export default function UserProfilePage() {
  const { id } = useParams()
  const user = useUser(id)

  if (user.isPending) return <p className="text-[#5B6B7F]">Loading…</p>
  if (user.isError) {
    const code = user.error?.response?.status
    if (code === 404) return <InPlaceMessage tone="muted" message="User not found." />
    if (code === 403) return <InPlaceMessage tone="muted" message={NO_PERMISSION} />
    return <InPlaceMessage message={LOAD_ERROR} onRetry={() => user.refetch()} />
  }

  return <Profile user={user.data} />
}
