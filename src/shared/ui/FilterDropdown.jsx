import { useEffect, useRef, useState } from 'react'

// The design's filter dropdown (.fdd). With `interactive={false}` it keeps the same look
// but never opens: used for filters the backend cannot apply yet.

const ICONS = {
  status:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  role: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  sort: '<path d="M12 3v18"/><path d="m8 7 4-4 4 4"/><path d="m16 17-4 4-4-4"/>',
}

export default function FilterDropdown({ options = [], value, onChange, icon = 'layers', interactive = true }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)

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
    <div ref={root} className="relative inline-flex max-w-full">
      <button
        type="button"
        aria-haspopup={interactive ? 'listbox' : undefined}
        aria-expanded={interactive ? open : undefined}
        aria-disabled={interactive ? undefined : 'true'}
        onClick={interactive ? () => setOpen((current) => !current) : undefined}
        className={`inline-flex h-10 max-w-full cursor-pointer items-center gap-2 rounded-xl border bg-white px-[14px] text-[13px] leading-none font-medium shadow-[0_1px_2px_rgba(15,23,42,.04)] transition-colors ${
          open
            ? 'border-[#0B6B4A] text-[#0F1B2D] shadow-[0_0_0_4px_rgba(11,107,74,.12)]'
            : 'border-[rgba(15,27,45,.12)] text-[#334155] hover:border-[#cbd5e1] hover:bg-[rgba(248,250,252,.8)]'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={open ? 'text-[#0B6B4A]' : 'text-[#94a3b8]'}
          dangerouslySetInnerHTML={{ __html: ICONS[icon] ?? ICONS.layers }}
        />
        <span className="truncate whitespace-nowrap">{value}</span>
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`flex-none transition-transform ${open ? 'rotate-180 text-[#0B6B4A]' : 'text-[#94a3b8]'}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {interactive && open && (
        <div
          role="listbox"
          className="absolute left-0 top-[calc(100%+8px)] z-[12] max-h-[280px] w-max min-w-full max-w-[min(280px,70vw)] overflow-auto rounded-xl border border-[rgba(15,27,45,.1)] bg-white p-[6px] shadow-[0_12px_32px_-4px_rgba(15,23,42,.12),0_4px_8px_-2px_rgba(15,23,42,.04)]"
        >
          {options.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={option === value}
              onClick={() => {
                onChange(option)
                setOpen(false)
              }}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-[10px] py-2 text-left text-[13px] leading-[1.35] ${
                option === value
                  ? 'bg-[rgba(96,217,167,.22)] font-medium text-[#0B6B4A]'
                  : 'text-[#334155] hover:bg-[rgba(241,245,249,.9)] hover:text-[#0f172a]'
              }`}
            >
              <span>{option}</span>
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={option === value ? 'opacity-100' : 'opacity-0'}
              >
                <path d="m5 12 5 5L20 7" />
              </svg>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
