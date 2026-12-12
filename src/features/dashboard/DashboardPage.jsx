import { useSession } from '@/features/auth/sessionContext.js'
import PageHead from '@/shared/layout/PageHead.jsx'

// The Dashboard exactly as in the supplied design: its placeholder state.
// Nothing here comes from the backend, so nothing is invented: the design has no
// dashboard content to connect yet.
export default function DashboardPage() {
  const { signOut } = useSession()

  return (
    <>
      <PageHead
        title="Dashboard"
        subtitle="This module’s screens will be added in an upcoming batch."
      />

      <div className="mb-0 mt-1 rounded-xl border border-[#E4E9F1] bg-white p-5 text-center text-[#5B6B7F]">
        Nothing to show yet.
      </div>

      {/* TEMPORARY: the design has no logout control, and logout is a required Step 5
          feature. Remove when the design defines one (for example a user menu). */}
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={signOut}
          className="cursor-pointer rounded-lg border border-[#60D9A7] bg-[#60D9A7] px-[14px] py-2 font-semibold text-[#06251A]"
        >
          Log out
        </button>
      </div>
    </>
  )
}
