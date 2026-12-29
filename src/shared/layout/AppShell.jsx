import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from '@/shared/layout/Header.jsx'
import Sidebar from '@/shared/layout/Sidebar.jsx'

// Tailwind's `md` breakpoint. From this width the sidebar is a persistent left column;
// below it, it is a drawer opened from the header. The `md:` classes in Sidebar and Header
// must stay in step with this query.
const WIDE = '(min-width: 768px)'

function subscribe(onChange) {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

// Keeps Tab and Shift+Tab inside the open drawer by wrapping at its first and last control.
// `inert` on the page already blocks the content, but not a move out to the browser's own controls.
function trapTab(event, drawer) {
  const controls = drawer.querySelectorAll('a[href], button:not([disabled])')
  const first = controls[0]
  const last = controls[controls.length - 1]
  const current = document.activeElement
  const leaving = !drawer.contains(current) || current === (event.shiftKey ? first : last)
  if (!leaving) return
  event.preventDefault()
  ;(event.shiftKey ? last : first).focus()
}

const useIsWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches)

// The design's page frame: left sidebar, sticky header, content area.
// Base typography is the design's: IBM Plex Sans, 14px / 1.45, on #F6F8FC.
// The content fills the available width up to 1440px (the design's own limit is 1240px;
// this single value is the only place to change it).
export default function AppShell() {
  const location = useLocation()
  const isWide = useIsWide()
  // The drawer is open only for the history entry it was opened on, so every navigation closes it.
  const [openedAt, setOpenedAt] = useState(null)
  const open = !isWide && openedAt === location.key
  const menuButton = useRef(null)
  const wasOpen = useRef(false)

  const close = useCallback(() => setOpenedAt(null), [])

  // Forget an open drawer when the window grows, so it does not reappear when it shrinks again.
  useEffect(() => subscribe(close), [close])

  useEffect(() => {
    if (!open) return undefined
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (event) => {
      if (event.key === 'Escape') close()
      if (event.key === 'Tab') trapTab(event, document.getElementById('app-sidebar'))
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])

  // Give focus back to the menu button once the page behind the drawer is interactive again.
  useEffect(() => {
    if (wasOpen.current && !open && !isWide) menuButton.current?.focus()
    wasOpen.current = open
  }, [open, isWide])

  return (
    <div className="flex min-h-dvh w-full bg-[#F6F8FC] text-[14px] leading-[1.45] text-[#0F1B2D] font-['IBM_Plex_Sans',system-ui,sans-serif]">
      {open && <div aria-hidden="true" data-testid="sidebar-backdrop" onClick={close} className="fixed inset-0 z-30 bg-[rgba(15,27,45,.55)]" />}
      <Sidebar open={open} isDrawer={!isWide} onClose={close} />
      {/* `inert` keeps focus and screen readers inside the drawer while it is open. */}
      <div className="min-w-0 flex-1" inert={open}>
        <Header menuOpen={open} menuButtonRef={menuButton} onMenuClick={() => setOpenedAt(location.key)} />
        <main className="w-full max-w-360 px-7 py-6 max-[860px]:p-4">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
