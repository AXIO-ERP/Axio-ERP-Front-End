import { useLocation } from "react-router-dom";
import { breadcrumbFor } from "@/app/navigation.js";
import { useSession } from "@/features/auth/sessionContext.js";

export default function Header({ onMenuClick }) {
  const { pathname } = useLocation();
  const { user } = useSession();

  return (
    <header className="sticky top-0 z-10 flex h-[68px] items-center gap-3 border-b border-[#E4E9F1] bg-white px-4 sm:px-6 lg:px-7">
      {/* Mobile Menu */}
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation menu"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[#0F1B2D] transition hover:bg-slate-100 min-[861px]:hidden"
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Desktop Breadcrumb */}
      <div className="hidden min-w-0 flex-1 text-[#5B6B7F] min-[861px]:block">
        <div className="flex items-center gap-2 text-sm">
          {pathname.startsWith("/inventory/") && (
            <>
              <span className="text-[#7B8494]">Inventory</span>
              <span className="text-[#7B8494]">›</span>
              <span className="text-[#7B8494]">
                {pathname.startsWith("/inventory/products") ||
                pathname.startsWith("/inventory/categories") ||
                pathname.startsWith("/inventory/warehouses")
                  ? "Catalog"
                  : pathname.startsWith("/inventory/adjustments") ||
                      pathname.startsWith("/inventory/transfers")
                    ? "Stock Operations"
                    : "Stock Control"}
              </span>
              <span className="text-[#7B8494]">›</span>
            </>
          )}
          <b className="text-[#0F1B2D]">{breadcrumbFor(pathname)}</b>
        </div>
      </div>

      {/* Mobile Spacer */}
      <div className="flex-1 min-[861px]:hidden" />

      {/* Notifications */}
      <button
        type="button"
        aria-label="Notifications"
        aria-disabled="true"
        className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[#0F1B2D] hover:bg-slate-50"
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
        <i className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-[#E5484D]" />
      </button>

      <span className="h-7 w-px shrink-0 bg-[#E4E9F1]" />

      {/* User Info */}
      <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-[10px]">
        <div className="min-w-0 max-w-[105px] text-right sm:max-w-[150px] lg:max-w-none">
          <b className="block truncate text-xs text-[#0F1B2D] sm:text-sm">
            {user?.fullName}
          </b>
          <span className="hidden truncate text-[11px] text-[#5B6B7F] min-[861px]:block">
            {user?.roles?.join(", ") || "—"}
          </span>
        </div>

        <div className="grid h-[36px] w-[36px] shrink-0 place-items-center rounded-full bg-[#0B6B4A] text-white sm:h-[38px] sm:w-[38px]">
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
        </div>
      </div>
    </header>
  );
}
