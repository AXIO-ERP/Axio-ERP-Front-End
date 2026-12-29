import { useLocation } from 'react-router-dom'
import { breadcrumbFor, trailFor } from '@/app/navigation.js'
import { useSession } from '@/features/auth/sessionContext.js'

export default function Header({ menuOpen, menuButtonRef, onMenuClick }) {
  const { pathname } = useLocation()
  const { user } = useSession()

  return (
    <header className="sticky top-0 z-[5] flex items-center gap-3 border-b border-[#E4E9F1] bg-white px-7 py-3 max-[860px]:p-4">
      <button
        ref={menuButtonRef}
        type="button"
        aria-label="Open navigation menu"
        aria-controls="app-sidebar"
        aria-expanded={menuOpen}
        onClick={onMenuClick}
        className="-ml-2 grid h-10 w-10 flex-none cursor-pointer place-items-center rounded-lg hover:bg-[#EEF3FB] md:hidden"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <nav aria-label="Breadcrumb" className="min-w-0 flex-1 truncate text-[#5B6B7F]">
        {trailFor(pathname).map((crumb) => (
          <span key={crumb} className="max-lg:hidden">
            {crumb}
            <span aria-hidden="true" className="mx-2">
              ›
            </span>
          </span>
        ))}
        <b className="text-[#0F1B2D]">{breadcrumbFor(pathname)}</b>
      </nav>

      {/* STATIC: no notifications backend. Drawn as designed (including the dot), inert. */}
      <button
        type="button"
        aria-label="Notifications"
        aria-disabled="true"
        className="relative grid cursor-pointer p-[6px] text-[#0F1B2D]"
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </svg>
        <i className="absolute right-[5px] top-1 h-2 w-2 rounded-full border-2 border-white bg-[#E5484D]" />
      </button>

      <span className="h-7 w-px bg-[#E4E9F1]" />

      {/* Real signed-in user. The design's "Business Owner" title has no backend source, so the roles are shown instead. */}
      <span className="flex min-w-0 items-center gap-[10px]">
        <span className="max-w-[35vw] truncate text-right max-sm:sr-only">
          <b>{user?.fullName}</b>
          <div className="m-0 truncate text-[11px] text-[#5B6B7F]">{user?.roles?.join(', ') || '—'}</div>
        </span>
        <span className="grid h-[38px] w-[38px] flex-none place-items-center rounded-full bg-[#0B6B4A] text-white">
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" />
          </svg>
        </span>
      </span>
    </header>
  )
}
