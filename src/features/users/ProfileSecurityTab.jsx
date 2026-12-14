import { useHasPermission } from '@/features/auth/usePermission.js'
import { useSession } from '@/features/auth/sessionContext.js'
import { actorLabel } from '@/features/users/audit.js'
import { formatDateTime } from '@/shared/format.js'
import { Btn, Card, KeyValue, Pill, UNAVAILABLE } from '@/shared/ui/primitives.jsx'

// Real data: the last password change and who made it come from the audit log
// ("User.PasswordChanged"). The backend exposes no password status, failed-attempt count,
// lock state or session list, so those rows show "—" instead of invented values.
export default function ProfileSecurityTab({ user, audit, canAudit, names, status }) {
  const { user: me } = useSession()
  const canUpdate = useHasPermission('identity.user.update')

  const change = audit.data?.items.find((entry) => entry.action === 'User.PasswordChanged')
  const known = canAudit && audit.isSuccess

  return (
    <div className="grid grid-cols-2 gap-5 max-[900px]:grid-cols-1">
      <Card flush>
        <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Authentication security</h3>
        <KeyValue label="Password status">—</KeyValue>
        <KeyValue label="Last password change">{known && change ? formatDateTime(change.timestampUtc) : '—'}</KeyValue>
        <KeyValue label="Password changed by">{known && change ? actorLabel(change, names) : '—'}</KeyValue>
        <KeyValue label="Failed attempts">—</KeyValue>
        <KeyValue label="Account lock">—</KeyValue>
        <KeyValue label="Active sessions">—</KeyValue>
      </Card>

      <Card flush>
        <h3 className="m-0 text-[1.17em] font-bold">Security actions</h3>
        <p className="mb-4 mt-1 text-[#5B6B7F]">
          Security-sensitive actions are logged and may terminate active sessions.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {/* BACKEND DEPENDENCY: no endpoint lets an administrator set a user's password. */}
          <Btn aria-disabled="true" title={UNAVAILABLE}>
            Change Password
          </Btn>
          {canUpdate && user.id !== me?.id && (
            <Btn variant={user.isActive ? 'danger' : 'default'} disabled={status.pending} onClick={() => status.toggle(user)}>
              {user.isActive ? 'Suspend Account' : 'Reactivate Account'}
            </Btn>
          )}
          {!user.isActive && <Pill tone="bad">Inactive</Pill>}
        </div>
      </Card>
    </div>
  )
}
