import { useEffect, useRef, useState } from 'react'
import { MdCheckCircle, MdErrorOutline, MdExpandMore } from 'react-icons/md'
import { trackingOf } from '@/features/inventory/stock-operations/utils.js'

// Styling follows the supplied Stock Operations designs: panels with a 1px #E2E8F0 border and
// 12px radius, 8px control radius, mint #60D9A7 primary action, #BF0715 errors.

export const inputClass =
  'block h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#006C4C] focus:outline-none focus:ring-2 focus:ring-[#60D9A7]/40 disabled:cursor-not-allowed disabled:bg-[#F4F7FA]'

export function PageTitle({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="m-0 text-2xl font-semibold leading-8 text-[#0F172A]">{title}</h1>
        <p className="mb-0 mt-1 text-sm text-[#475569]">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}

export function Panel({ children, className = '' }) {
  return (
    <section
      className={`rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,.04)] ${className}`}
    >
      {children}
    </section>
  )
}

export function FieldLabel({ children, required = false, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-semibold tracking-[.2px] text-[#475569]">
      {children}
      {required && <span className="text-[#BF0715]"> *</span>}
    </label>
  )
}

export function FieldError({ children }) {
  return children ? (
    <p role="alert" className="mb-0 mt-1 text-xs text-[#BF0715]">
      {children}
    </p>
  ) : null
}

export function PrimaryButton({ className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#60D9A7] px-4 text-sm font-semibold text-[#002114] hover:bg-[#4ECB98] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  )
}

export function SecondaryButton({ className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] hover:bg-[#F4F7FA] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  )
}

// "Serial", "Batch" or "Standard" tag next to a product.
export function TrackingTag({ product }) {
  const kind = trackingOf(product)
  const tone =
    kind === 'Serial'
      ? 'bg-[#E6F4EA] text-[#1E3A2F]'
      : kind === 'Batch'
        ? 'bg-[#FFEDE3] text-[#904D00]'
        : 'bg-[#EEF2F6] text-[#475569]'
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${tone}`}>{kind}</span>
}

// Select-like dropdown. options: [{ value, label, meta?, tag?, disabled? }]
export function Dropdown({ id, value, options, placeholder, onChange, disabled = false, invalid = false }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const selected = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={`${inputClass} flex cursor-pointer items-center justify-between gap-2 text-left ${
          invalid ? 'border-[#BF0715]' : ''
        }`}
      >
        <span className={`truncate ${selected ? '' : 'text-[#64748B]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <MdExpandMore aria-hidden="true" className={`flex-none text-xl text-[#64748B] ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full list-none overflow-auto rounded-lg border border-[#E2E8F0] bg-white p-1 shadow-[0_8px_24px_rgba(15,23,42,.12)]"
        >
          {options.length === 0 && <li className="px-3 py-2 text-sm text-[#64748B]">Nothing to select.</li>}
          {options.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                disabled={option.disabled}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50 ${
                  option.value === value ? 'bg-[#E6F4EA] text-[#1E3A2F]' : 'text-[#0F172A] hover:bg-[#F4F7FA]'
                }`}
              >
                <span className="min-w-0 truncate">{option.label}</span>
                {option.tag && (
                  <span className="flex-none rounded bg-[#EEF2F6] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                    {option.tag}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// The design's "N lines require correction" banner. `action` is an optional { label, onClick }.
export function ErrorBanner({ title, messages = [], action }) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-xl border border-[#BF0715]/30 bg-[#FFEDEA] p-4 text-[#93000B]"
    >
      <MdErrorOutline aria-hidden="true" className="mt-0.5 flex-none text-xl" />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-semibold">{title}</p>
        {messages.map((message) => (
          <p key={message} className="mb-0 mt-1 break-words text-sm">
            {message}
          </p>
        ))}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="flex-none cursor-pointer rounded-lg border border-[#BF0715]/40 bg-white px-3 py-1.5 text-sm font-semibold text-[#93000B]"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}

export function SummaryRow({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] py-3 last:border-b-0">
      <span className="text-sm text-[#475569]">{label}</span>
      <span className={`min-w-0 break-words text-right text-sm ${strong ? 'font-semibold text-[#0F172A]' : 'text-[#0F172A]'}`}>
        {value}
      </span>
    </div>
  )
}

// Shown after the backend confirmed the document (HTTP 201). `onView` is optional: the
// details page is outside this module, so the button appears only when a route wires it.
export function PostedDialog({ title, message, onClose, onView, viewLabel }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center bg-[rgba(15,23,42,.55)] p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" className="w-[min(440px,100%)] rounded-xl bg-white p-6 text-center">
        <MdCheckCircle aria-hidden="true" className="mx-auto text-5xl text-[#006C4C]" />
        <h2 className="mb-1 mt-3 text-xl font-semibold text-[#0F172A]">{title}</h2>
        <p className="m-0 break-words text-sm text-[#475569]">{message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {onView && <SecondaryButton onClick={onView}>{viewLabel}</SecondaryButton>}
          <PrimaryButton onClick={onClose}>Close</PrimaryButton>
        </div>
      </div>
    </div>
  )
}
