import { useHasPermission } from '@/features/auth/usePermission.js'
import { useUserCount, useUsers } from '@/features/users/hooks.js'
import { useAccountStatus } from '@/features/users/useAccountStatus.jsx'
import PageHead from '@/shared/layout/PageHead.jsx'
import {
  Avatar,
  Btn,
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  Pill,
  UNAVAILABLE,
} from '@/shared/ui/primitives.jsx'

// The backend exposes no lockout, failed-login or session data, so those statistics
// cannot be shown. They keep the design's cards with "—" instead of invented numbers.
const STATS = ['Locked Accounts', 'Failed Logins', 'Active Sessions']

// The password policy is fixed in the server's configuration and no endpoint returns it.
const POLICY = ['Minimum password length', 'Session timeout', 'Account lockout', 'Password reset link']

export default function UsersSecurityTab() {
  const canUpdate = useHasPermission('identity.user.update')
  const status = useAccountStatus()
  const suspended = useUsers({ page: 1, pageSize: 10, isActive: false })
  const count = useUserCount(false)

  let attention
  if (suspended.isPending) attention = <p className="m-0 text-[#5B6B7F]">Loading…</p>
  else if (suspended.isError) {
    attention =
      suspended.error?.response?.status === 403 ? (
        <InPlaceMessage tone="muted" message={NO_PERMISSION} />
      ) : (
        <InPlaceMessage message={LOAD_ERROR} onRetry={() => suspended.refetch()} />
      )
  } else if (suspended.data.items.length === 0) {
    attention = <p className="m-0 text-[#5B6B7F]">No suspended accounts.</p>
  } else {
    attention = (
      <div>
        {suspended.data.items.map((user) => (
          <div key={user.id} className="flex items-center gap-3 border-b border-[#E4E9F1] py-3 last:border-b-0">
            <Avatar name={user.fullName} />
            <div className="min-w-0 flex-1">
              <b>{user.fullName}</b>
              <div className="mt-1 text-[#5B6B7F]">Account is suspended</div>
            </div>
            {canUpdate && (
              <Btn disabled={status.pending} onClick={() => status.toggle(user)}>
                Reactivate
              </Btn>
            )}
          </div>
        ))}
        {suspended.data.meta.totalCount > suspended.data.items.length && (
          <p className="mb-0 mt-3 text-[#5B6B7F]">
            Showing {suspended.data.items.length} of {suspended.data.meta.totalCount} suspended accounts.
          </p>
        )}
      </div>
    )
  }

  return (
    <>
      <PageHead
        title="Security Administration"
        subtitle="Monitor account security, authentication risks, and active sessions."
        actions={
          <Btn aria-disabled="true" title={UNAVAILABLE}>
            Export Report
          </Btn>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
        {STATS.map((label) => (
          <Card key={label} flush>
            <span className="text-[#5B6B7F]">{label}</span>
            <div className="mt-1 text-[28px] font-bold leading-tight">—</div>
            <div className="mt-1 text-[#5B6B7F]">Not available yet</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-5 max-[900px]:grid-cols-1">
        <Card flush>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="m-0 text-[1.17em] font-bold">Accounts requiring attention</h3>
              <p className="mb-0 mt-1 text-[#5B6B7F]">Suspended accounts that may need administrator action.</p>
            </div>
            {count.isSuccess && <Pill tone="warn">{count.data} items</Pill>}
          </div>
          {attention}
        </Card>

        <Card flush>
          <h3 className="m-0 text-[1.17em] font-bold">Password &amp; authentication policy</h3>
          <div className="my-3">
            {POLICY.map((label) => (
              <div
                key={label}
                className="flex justify-between gap-4 border-b border-[#E4E9F1] py-2 last:border-b-0"
              >
                <span className="text-[#5B6B7F]">{label}</span>
                <b>—</b>
              </div>
            ))}
          </div>
          <Btn aria-disabled="true" title={UNAVAILABLE}>
            Manage Policy
          </Btn>
        </Card>
      </div>

      {status.dialog}
    </>
  )
}
