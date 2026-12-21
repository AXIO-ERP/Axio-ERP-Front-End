import { useState } from "react";
import { Outlet } from "react-router-dom";
import Header from "@/shared/layout/Header.jsx";
import Sidebar from "@/shared/layout/Sidebar.jsx";

export default function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-dvh w-full bg-[#F6F8FC] text-[14px] leading-[1.45] text-[#0F1B2D] font-['IBM_Plex_Sans',system-ui,sans-serif]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-20 bg-black/40 min-[861px]:hidden"
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="min-w-0 flex-1">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-360 px-7 py-6 max-[860px]:p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
