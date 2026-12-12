import { Outlet } from 'react-router-dom'
import Header from '@/shared/layout/Header.jsx'
import Sidebar from '@/shared/layout/Sidebar.jsx'

// The design's page frame: fixed sidebar, sticky header, content area.
// At 860px and below the sidebar stacks above the content (no hamburger in the design).
// Base typography is the design's: IBM Plex Sans, 14px / 1.45, on #F6F8FC.
// The content fills the available width up to 1440px (the design's own limit is 1240px;
// this single value is the only place to change it).
export default function AppShell() {
  return (
    <div className="flex min-h-dvh w-full bg-[#F6F8FC] text-[14px] leading-[1.45] text-[#0F1B2D] [font-family:'IBM_Plex_Sans',system-ui,sans-serif] max-[860px]:flex-col">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <Header />
        <main className="w-full max-w-[1440px] px-7 py-6 max-[860px]:p-4">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
