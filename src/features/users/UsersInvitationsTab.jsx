import PageHead from '@/shared/layout/PageHead.jsx'
import FilterDropdown from '@/shared/ui/FilterDropdown.jsx'
import { Btn, Card, UNAVAILABLE, inputClass, tdClass, thClass } from '@/shared/ui/primitives.jsx'

const COLUMNS = ['User', 'Email', 'Assigned role', 'Invited', 'Expires', 'Status', 'Actions']

// BACKEND DEPENDENCY: there are no invitation endpoints (create, list, resend, cancel).
// The tab keeps the design's structure. Its controls stay inert (hover shows why) and the
// table says plainly that the data is unavailable, instead of showing invented invitations
// or a misleading "no invitations".
export default function UsersInvitationsTab() {
  return (
    <>
      <PageHead
        title="Invitations"
        subtitle="Track and manage pending account setup invitations."
        actions={
          <Btn variant="primary" aria-disabled="true" title={UNAVAILABLE}>
            ＋ &nbsp; Invite User
          </Btn>
        }
      />

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search invitations"
            aria-disabled="true"
            readOnly
            title={UNAVAILABLE}
            placeholder="Search invitations…"
            className={`${inputClass} min-w-[220px] flex-1`}
          />
          <FilterDropdown icon="status" value="All statuses" interactive={false} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} className={thClass}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={COLUMNS.length} className={`${tdClass} text-center text-[#5B6B7F]`}>
                  Invitations aren’t available yet.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
