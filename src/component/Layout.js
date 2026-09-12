import { useState } from "react";
import Sidebar from "./SidebarComponent.js";
import Topbar from "./Topbar";
import useAdminProfile from "../hooks/useAdminProfile";

export default function Layout({ title, subtitle, search, onSearchChange, searchPlaceholder, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { adminName, adminPhoto } = useAdminProfile();

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(111,107,240,0.12),transparent_22%),radial-gradient(circle_at_bottom_right,_rgba(13,148,136,0.10),transparent_18%),#f4f5fb] text-slate-800">
      <Sidebar SidebarOpen={SidebaridebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="lg:ml-[264px] flex flex-col min-h-screen">
        <Topbar
          title={title}
          subtitle={subtitle}
          search={search}
          onSearchChange={onSearchChange}
          searchPlaceholder={searchPlaceholder}
          adminName={adminName}
          adminPhoto={adminPhoto}
          setSidebarOpen={setSidebarOpen}
        />
        <main className="flex-1 p-4 md:p-7 xl:p-8">{children}</main>
      </div>
    </div>
  );
}
