import { useState } from 'react'
import { logoutAll } from '@/features/auth/authApi.js'
import { useSession } from '@/features/auth/sessionContext.js'
import { failureMessage } from '@/features/users/errors.js'
import { Btn, Card, CardHead, Modal, UNAVAILABLE } from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'

// BACKEND DEPENDENCY: there is no endpoint that lists a user's sessions, so the list itself
// cannot be shown. What does exist: POST /auth/logout-all, which ends all sessions of the
// signed-in user. That powers "Revoke All Sessions" on your own profile (it also signs
// you out here). For other users the button stays inert: no endpoint revokes their sessions
// (suspending the account does revoke them, from the Security tab).
export default function ProfileSessionsTab({ user }) {
  const { user: me } = useSession()
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const own = user.id === me?.id

  async function revokeAll() {
    setPending(true)
    try {
      await logoutAll() // on success the session ends and the app returns to the login page
    } catch (error) {
      setPending(false)
      setConfirming(false)
      toast(failureMessage('revoke sessions', error))
    }
  }

  return (
    <Card>
      <CardHead
        title="Active sessions"
        subtitle="Authenticated sessions and their recorded IP addresses."
        actions={
          own ? (
            <Btn variant="danger" onClick={() => setConfirming(true)}>
              Revoke All Sessions
            </Btn>
          ) : (
            <Btn variant="danger" aria-disabled="true" title={UNAVAILABLE}>
              Revoke All Sessions
            </Btn>
          )
        }
      />
      <p className="m-0 py-6 text-center text-[#5B6B7F]">
        {user.isActive
          ? 'Session information isn’t available yet.'
          : 'Account is suspended — no sessions can sign in.'}
      </p>

      {confirming && (
        <Modal onClose={() => !pending && setConfirming(false)}>
          <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Revoke all sessions?</h3>
          <p className="m-0 text-[#5B6B7F]">
            All of your sessions will be signed out, including this one. You will need to sign in again.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            <Btn disabled={pending} onClick={() => setConfirming(false)}>
              Cancel
            </Btn>
            <Btn variant="primary" disabled={pending} onClick={revokeAll}>
              Revoke
            </Btn>
          </div>
        </Modal>
      )}
    </Card>
  )
}
