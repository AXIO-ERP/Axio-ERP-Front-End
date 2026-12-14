import { useState } from 'react'
import { RESULT_SUCCESS, actionLabel, actorLabel } from '@/features/users/audit.js'
import { MAX_AUDIT_EVENTS } from '@/features/users/hooks.js'
import { formatDateTime } from '@/shared/format.js'
import FilterDropdown from '@/shared/ui/FilterDropdown.jsx'
import {
  Btn,
  Card,
  CardHead,
  InPlaceMessage,
  LOAD_ERROR,
  NO_PERMISSION,
  Pill,
  inputClass,
  tdClass,
  thClass,
} from '@/shared/ui/primitives.jsx'

const RESULTS = ['All results', RESULT_SUCCESS, 'Failed']
const STEP = 100

export default function ProfileActivityTab({ audit, canAudit, names }) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(RESULTS[0])
  const [shown, setShown] = useState(STEP)

  if (!canAudit) return <InPlaceMessage tone="muted" message={NO_PERMISSION} />
  if (audit.isError) {
    return audit.error?.response?.status === 403 ? (
      <InPlaceMessage tone="muted" message={NO_PERMISSION} />
    ) : (
      <InPlaceMessage message={LOAD_ERROR} onRetry={() => audit.refetch()} />
    )
  }

  // Only completed actions are audited, so every row is a "Success"; "Failed" matches nothing.
  const q = query.trim().toLowerCase()
  const rows = (audit.data?.items ?? []).filter(
    (entry) =>
      result !== 'Failed' &&
      (!q || [actionLabel(entry.action), actorLabel(entry, names), entry.ipAddress ?? ''].join(' ').toLowerCase().includes(q)),
  )

  let body
  if (audit.isPending) {
    body = (
      <tr>
        <td colSpan={5} className={`${tdClass} text-center text-[#5B6B7F]`}>
          Loading…
        </td>
      </tr>
    )
  } else if (rows.length === 0) {
    body = (
      <tr>
        <td colSpan={5} className={`${tdClass} text-center text-[#5B6B7F]`}>
          No activity matches your filters.
        </td>
      </tr>
    )
  } else {
    body = rows.slice(0, shown).map((entry) => (
      <tr key={entry.id}>
        <td className={tdClass}>
          <b>{actionLabel(entry.action)}</b>
        </td>
        <td className={`${tdClass} text-[#5B6B7F]`}>{formatDateTime(entry.timestampUtc)}</td>
        <td className={`${tdClass} text-[#5B6B7F]`}>{actorLabel(entry, names)}</td>
        <td className={`${tdClass} text-[#5B6B7F]`}>{entry.ipAddress ?? '—'}</td>
        <td className={tdClass}>
          <Pill tone="ok">{RESULT_SUCCESS}</Pill>
        </td>
      </tr>
    ))
  }

  return (
    <Card>
      <CardHead title="Account activity" subtitle="Authentication and administrative events for this user." />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Search activity"
          placeholder="Search event, user or IP address…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(STEP)
          }}
          className={`${inputClass} min-w-[220px] flex-1`}
        />
        <FilterDropdown icon="status" options={RESULTS} value={result} onChange={setResult} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={thClass}>Event</th>
              <th className={thClass}>Date &amp; time</th>
              <th className={thClass}>Performed by</th>
              <th className={thClass}>Source IP</th>
              <th className={thClass}>Result</th>
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[#5B6B7F]">
          Showing {Math.min(shown, rows.length)} of {rows.length} events
          {audit.data && !audit.data.complete &&
            `. Only the latest ${MAX_AUDIT_EVENTS.toLocaleString()} of ${audit.data.total.toLocaleString()} events are loaded.`}
        </span>
        {rows.length > shown && <Btn onClick={() => setShown((count) => count + STEP)}>Show more</Btn>}
      </div>
    </Card>
  )
}
