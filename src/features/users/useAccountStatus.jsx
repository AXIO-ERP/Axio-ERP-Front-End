import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { activateUser, deactivateUser } from '@/api/usersApi.js'
import { failureMessage } from '@/features/users/errors.js'
import { useInvalidateUsers } from '@/features/users/hooks.js'
import { Btn, Modal } from '@/shared/ui/primitives.jsx'
import { useToast } from '@/shared/ui/toastContext.js'

// Suspend = POST /users/{id}/deactivate (asks for confirmation).
// Reactivate = POST /users/{id}/activate (no confirmation, as in the design).
// Feedback appears only after the server answered.
export function useAccountStatus() {
  const toast = useToast()
  const invalidate = useInvalidateUsers()
  const [target, setTarget] = useState(null)

  const mutation = useMutation({
    mutationFn: ({ user, activate }) => (activate ? activateUser(user.id) : deactivateUser(user.id)),
    onSuccess: async (_data, { activate }) => {
      setTarget(null)
      await invalidate()
      toast(activate ? 'Account reactivated' : 'Account suspended')
    },
    onError: (error, { activate }) => {
      setTarget(null)
      toast(failureMessage(activate ? 'reactivate account' : 'suspend account', error))
    },
  })

  function toggle(user) {
    if (user.isActive) setTarget(user)
    else mutation.mutate({ user, activate: true })
  }

  const dialog = target ? (
    <Modal onClose={() => !mutation.isPending && setTarget(null)}>
      <h3 className="mb-3 mt-0 text-[1.17em] font-bold">Suspend account?</h3>
      <p className="m-0 text-[#5B6B7F]">
        {target.fullName} will not be able to sign in or refresh their session until the account is
        reactivated.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        <Btn disabled={mutation.isPending} onClick={() => setTarget(null)}>
          Cancel
        </Btn>
        <Btn
          variant="primary"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ user: target, activate: false })}
        >
          Suspend account
        </Btn>
      </div>
    </Modal>
  ) : null

  return { toggle, dialog, pending: mutation.isPending }
}
