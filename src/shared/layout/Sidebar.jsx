import { NavLink, useLocation } from 'react-router-dom'
import logo from '@/assets/axio-logo.png'
import { NAV_ITEMS } from '@/app/navigation.js'
import { useSession } from '@/features/auth/sessionContext.js'

const itemBase = 'flex items-center gap-[10px] rounded-lg px-[10px] py-[9px] cursor-pointer'
const itemIdle = 'hover:bg-[#EEF3FB]'
const itemActive = 'bg-[#60D9A7] font-semibold text-[#06251A]'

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

export default function Sidebar() {
  const { pathname } = useLocation()
  const { user } = useSession()

  // Entries that name a permission are shown only to users who hold it.
  const items = NAV_ITEMS.filter((item) => !item.permission || user?.permissions?.includes(item.permission))

  return (
    <aside className="w-[248px] flex-none border-r border-[#E4E9F1] bg-[#F2F5FC] px-3 py-4 max-[860px]:w-auto max-[860px]:border-b max-[860px]:border-r-0">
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
        ) : item.to ? (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.to === '/'}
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
            className={`${itemBase} ${item.activeWhen?.test(pathname) ? itemActive : itemIdle}`}
          >
            <NavIcon path={item.icon} />
            {item.label}
          </div>
        ),
      )}

      {/* STATIC: version label as designed; no backend source for it. */}
      <div className="mt-10 flex justify-between rounded-lg border border-[#E4E9F1] p-[10px] text-[11px] font-semibold text-[#0B6B4A] max-[860px]:hidden">
        <span>
          <i className="mr-[6px] inline-block h-2 w-2 rounded-full bg-[#60D9A7]" />
          ERP SYSTEM
        </span>
        <span>v4.2</span>
      </div>
    </aside>
  )
}
