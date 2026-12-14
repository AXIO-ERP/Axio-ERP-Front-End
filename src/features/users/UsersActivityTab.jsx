import { useMemo, useState } from 'react'
import { useHasPermission } from '@/features/auth/usePermission.js'
import {
  RESULT_SUCCESS,
  actionLabel,
  actorLabel,
  affectedLabel,
  namesNeeded,
} from '@/features/users/audit.js'
import { MAX_AUDIT_EVENTS, useAuditEvents, useUserNames } from '@/features/users/hooks.js'
import { formatDateTime } from '@/shared/format.js'
import PageHead from '@/shared/layout/PageHead.jsx'
import FilterDropdown from '@/shared/ui/FilterDropdown.jsx'
import {
  Card,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  Pill,
  inputClass,
  selectClass,
  tdClass,
  thClass,
} from '@/shared/ui/primitives.jsx'

const RESULTS = ['All results', RESULT_SUCCESS, 'Failed']

// Start and end of the chosen local day, as UTC timestamps for the API's from/to filters.
function dayRange(date) {
  return {
    from: new Date(`${date}T00:00:00`).toISOString(),
    to: new Date(`${date}T23:59:59.999`).toISOString(),
  }
}

export default function UsersActivityTab() {
  const canAudit = useHasPermission('identity.audit.read')
  const [query, setQuery] = useState('')
  const [action, setAction] = useState('All actions')
  const [result, setResult] = useState(RESULTS[0])
  const [date, setDate] = useState('')

  const range = useMemo(() => (date ? dayRange(date) : {}), [date])
  const events = useAuditEvents(range, canAudit)
  const items = events.data?.items ?? []
  const names = useUserNames(namesNeeded(items))

  const actionOptions = ['All actions', ...new Set(items.map((entry) => actionLabel(entry.action)))]

  // The audit log records only completed actions (see audit.js), so every row is a
  // "Success". "Failed" therefore matches nothing, which is accurate: failures are not logged.
  const q = query.trim().toLowerCase()
  const rows = items.filter(
    (entry) =>
      result !== 'Failed' &&
      (action === 'All actions' || actionLabel(entry.action) === action) &&
      (!q ||
        [actionLabel(entry.action), affectedLabel(entry, names), actorLabel(entry, names), entry.ipAddress ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q)),
  )

  let body
  if (events.isPending) {
    body = (
      <tr>
        <td colSpan={6} className={`${tdClass} text-center text-[#5B6B7F]`}>
          Loading…
        </td>
      </tr>
    )
  } else if (rows.length === 0) {
    body = (
      <tr>
        <td colSpan={6} className={`${tdClass} text-center text-[#5B6B7F]`}>
          No activity matches your filters.
        </td>
      </tr>
    )
  } else {
    body = rows.map((entry) => (
      <tr key={entry.id}>
        <td className={tdClass}>
          <b>{actionLabel(entry.action)}</b>
        </td>
        <td className={tdClass}>{affectedLabel(entry, names)}</td>
        <td className={tdClass}>{actorLabel(entry, names)}</td>
        <td className={tdClass}>{formatDateTime(entry.timestampUtc)}</td>
        <td className={tdClass}>
          <code>{entry.ipAddress ?? '—'}</code>
        </td>
        <td className={tdClass}>
          <Pill tone="ok">{RESULT_SUCCESS}</Pill>
        </td>
      </tr>
    ))
  }

  return (
    <>
      <PageHead
        title="User Activity Log"
        subtitle="Audit authentication and account-administration events."
      />

      {!canAudit ? (
        <InPlaceMessage tone="muted" message={NO_PERMISSION} />
      ) : events.isError ? (
        events.error?.response?.status === 403 ? (
          <InPlaceMessage tone="muted" message={NO_PERMISSION} />
        ) : (
          <InPlaceMessage message={LOAD_ERROR} onRetry={() => events.refetch()} />
        )
      ) : (
        <Card>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input
              type="search"
              aria-label="Search activity"
              placeholder="Search user, action, or IP address…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} min-w-[220px] flex-1`}
            />
            <FilterDropdown icon="layers" options={actionOptions} value={action} onChange={setAction} />
            <FilterDropdown icon="status" options={RESULTS} value={result} onChange={setResult} />
            <input
              type="date"
              aria-label="Filter by date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={selectClass}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>Action</th>
                  <th className={thClass}>Affected account</th>
                  <th className={thClass}>Performed by</th>
                  <th className={thClass}>Date &amp; time</th>
                  <th className={thClass}>Source IP</th>
                  <th className={thClass}>Result</th>
                </tr>
              </thead>
              <tbody>{body}</tbody>
            </table>
          </div>

          <p className="mb-0 mt-3 text-[#5B6B7F]">
            Showing {rows.length} activity events
            {events.data && !events.data.complete &&
              `. Only the latest ${MAX_AUDIT_EVENTS.toLocaleString()} of ${events.data.total.toLocaleString()} events are loaded, and search and filters apply to those.`}
          </p>
        </Card>
      )}
    </>
  )
}
