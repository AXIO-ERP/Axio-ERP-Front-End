import { useEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import logo from '@/assets/axio-logo.png'
import { navItemsFor } from '@/app/navigation.js'
import { useSession } from '@/features/auth/sessionContext.js'

const itemBase = 'flex items-center gap-[10px] rounded-lg px-[10px] py-[9px] cursor-pointer'
const itemIdle = 'hover:bg-[#EEF3FB]'
const itemActive = 'bg-[#60D9A7] font-semibold text-[#06251A]'

const UNAVAILABLE_PAGE = 'Not available yet: this page has not been added'

function NavIcon({ path }) {
  return (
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
      className="shrink-0"
    >
      <path d={path} />
    </svg>
  )
}

// Persistent left column from `md` up; below that, a slide-in drawer controlled by AppShell.
export default function Sidebar({ open, isDrawer, onClose }) {
  const { pathname } = useLocation()
  const { user } = useSession()

  const items = navItemsFor(user?.permissions)
  const closeButton = useRef(null)

  useEffect(() => {
    if (open) closeButton.current?.focus()
  }, [open])

  return (
    <aside
      id="app-sidebar"
      aria-label="Main navigation"
      {...(isDrawer && { role: 'dialog', 'aria-modal': open })}
      className={`w-[248px] flex-none overflow-y-auto overscroll-contain border-r border-[#E4E9F1] bg-[#F2F5FC] px-3 py-4 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:max-w-[85vw] max-md:transition-[translate,visibility] max-md:duration-200 motion-reduce:transition-none md:sticky md:top-0 md:h-dvh md:self-start ${
        open ? 'max-md:visible max-md:translate-x-0' : 'max-md:invisible max-md:-translate-x-full'
      }`}
    >
      <button
        ref={closeButton}
        type="button"
        aria-label="Close navigation menu"
        onClick={onClose}
        className="absolute right-3 top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-lg text-[#0F1B2D] hover:bg-[#EEF3FB] md:hidden"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {/* Logo: the supplied logo file, unmodified, cropped by the box to the wordmark (34px high, as designed) */}
      <div className="px-2 pb-[14px] pt-1">
        <div className="relative h-[34px] w-[73.8px] overflow-hidden">
          <img
            src={logo}
            alt="Axio"
            className="absolute left-[-17.5px] top-[-16.1px] w-[111.6px] max-w-none"
          />
        </div>
        <b className="text-[10px] tracking-[.1em] text-[#0B6B4A]">ERP SYSTEM</b>
      </div>

      {items.map((item) =>
        item.section ? (
          <div
            key={item.section}
            className="mx-2 mb-[6px] mt-4 text-[11px] font-semibold tracking-[.08em] text-[#5B6B7F]"
          >
            {item.section}
          </div>
        ) : item.group ? (
          <div key={item.group} className="mx-2 mb-1 mt-3 text-xs font-semibold text-[#5B6B7F]">
            {item.group}
          </div>
        ) : item.to ? (
          <NavLink
            key={item.label}
            to={item.to}
            // `/inventory/stock` must not stay lit on `/inventory/stock/low`.
            end={item.to === '/' || item.to === '/inventory/stock'}
            onClick={onClose}
            className={({ isActive }) => `${itemBase} ${isActive ? itemActive : itemIdle}`}
          >
            <NavIcon path={item.icon} />
            {item.label}
          </NavLink>
        ) : (
          // STATIC: no page behind this entry yet. Drawn as designed, inert.
          // Entries can still light up for routes that belong to them.
          <div
            key={item.label}
            aria-disabled="true"
            title={item.trail ? UNAVAILABLE_PAGE : undefined}
            className={`${itemBase} ${item.activeWhen?.test(pathname) ? itemActive : itemIdle}`}
          >
            <NavIcon path={item.icon} />
            {item.label}
          </div>
        ),
      )}

      {/* STATIC: version label as designed; no backend source for it. */}
      <div className="mt-10 flex justify-between rounded-lg border border-[#E4E9F1] p-[10px] text-[11px] font-semibold text-[#0B6B4A] max-md:hidden">
        <span>
          <i className="mr-[6px] inline-block h-2 w-2 rounded-full bg-[#60D9A7]" />
          ERP SYSTEM
        </span>
        <span>v4.2</span>
      </div>
    </aside>
  )
}
