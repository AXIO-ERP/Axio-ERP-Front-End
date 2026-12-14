import { useEffect } from 'react'
import { initials } from '@/shared/format.js'

// Styles come from the supplied design (.card, .btn, .pill, .av, .md, .ov).

export const inputClass =
  'block w-full min-w-0 rounded-lg border border-[#E4E9F1] bg-white px-[10px] py-2 text-[#0F1B2D] focus:outline-2 focus:outline-[#60D9A7]'

// Table cell styles from the design (th / td).
export const thClass =
  'whitespace-nowrap bg-[#EEF3FB] px-3 py-[10px] text-left text-xs uppercase tracking-[.04em] text-[#5B6B7F]'
export const tdClass = 'border-t border-[#E4E9F1] px-3 py-[11px]'

export function Card({ flush = false, padded = true, className = '', children }) {
  return (
    <div
      className={`rounded-xl border border-[#E4E9F1] bg-white ${padded ? 'p-5' : ''} ${flush ? '' : 'mb-5'} ${className}`}
    >
      {children}
    </div>
  )
}

// Same input look, but sized to its content (for compact selects).
export const selectClass = inputClass.replace('w-full', 'w-auto')

// Card heading as in the design (th): title, subtitle and an optional action on the right.
export function CardHead({ title, subtitle, actions }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="m-0 text-[1.17em] font-bold">{title}</h3>
        {subtitle && <p className="mb-0 mt-1 text-[#5B6B7F]">{subtitle}</p>}
      </div>
      {actions}
    </div>
  )
}

export function Btn({ variant = 'default', className = '', type = 'button', ...props }) {
  const tone =
    variant === 'primary'
      ? 'border-[#60D9A7] bg-[#60D9A7] font-semibold text-[#06251A]'
      : variant === 'danger'
        ? 'border-[#E4E9F1] bg-white font-medium text-[#E5484D]'
        : 'border-[#E4E9F1] bg-white font-medium text-[#0F1B2D]'

  return (
    <button
      type={type}
      className={`cursor-pointer rounded-lg border px-[14px] py-2 disabled:cursor-not-allowed disabled:opacity-50 ${tone} ${className}`}
      {...props}
    />
  )
}

export function Pill({ tone = 'plain', children }) {
  const colors =
    tone === 'ok'
      ? 'bg-[rgba(96,217,167,.22)] text-[#0B6B4A]'
      : tone === 'bad'
        ? 'bg-[rgba(229,72,77,.15)] text-[#E5484D]'
        : tone === 'warn'
          ? 'bg-[rgba(245,158,11,.18)] text-[#B45309]'
          : 'bg-[#E9F1FF]'
  return (
    <span className={`inline-block rounded-md px-2 py-[2px] text-xs font-semibold ${colors}`}>
      {children}
    </span>
  )
}

export function Avatar({ name, large = false }) {
  const size = large ? 'h-16 w-16 text-xl' : 'h-8 w-8 text-xs'
  return (
    <span
      className={`inline-grid flex-none place-items-center rounded-full bg-[rgba(96,217,167,.25)] font-semibold text-[#0B6B4A] ${size}`}
    >
      {initials(name)}
    </span>
  )
}

// Persistent in-place state (approved composition): the design's card pattern with a
// message and, for load failures, the design's button as "Retry".
export function InPlaceMessage({ message, tone = 'danger', onRetry }) {
  return (
    <div className="rounded-xl border border-[#E4E9F1] bg-white p-8 text-center">
      <p role="alert" className={tone === 'danger' ? 'text-[#E5484D]' : 'text-[#5B6B7F]'}>
        {message}
      </p>
      {onRetry && (
        <Btn variant="primary" className="mt-4" onClick={onRetry}>
          Retry
        </Btn>
      )}
    </div>
  )
}

// Tooltip for controls whose feature has no backend support yet (they stay inert).
export const UNAVAILABLE = 'Not available yet: requires backend support'

export const LOAD_ERROR = 'Couldn’t load this data.'
export const NO_PERMISSION = 'You don’t have permission to view this.'

export function Modal({ children, onClose }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-20 grid place-items-center bg-[rgba(15,27,45,.55)]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" className="w-[min(440px,92vw)] rounded-xl bg-white p-6">
        {children}
      </div>
    </div>
  )
}

// Label / value row used by the profile cards (the design's .kv).
export function KeyValue({ label, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#E4E9F1] py-2 last:border-b-0">
      <span className="text-[#5B6B7F]">{label}</span>
      <span className="min-w-0 break-words text-right">{children}</span>
    </div>
  )
}

export function Pills({ values }) {
  return values?.length ? (
    <span className="inline-flex flex-wrap justify-end gap-1">
      {values.map((value) => (
        <Pill key={value}>{value}</Pill>
      ))}
    </span>
  ) : (
    '—'
  )
}
