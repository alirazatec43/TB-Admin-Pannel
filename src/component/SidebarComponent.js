import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, ShieldCheck, ClipboardList, Scale, Wallet,
  ArrowDownToLine, ArrowUpFromLine, RefreshCcw, BarChart3, Bell, Settings,
  LogOut, X,
} from "lucide-react";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
      { icon: ClipboardList, label: "Requests Monitoring", path: "/requests-monitoring" },
    ],
  },
  {
    label: "Users",
    items: [
      { icon: Users, label: "Users", path: "/users" },
      { icon: ShieldCheck, label: "Agent Verification", path: "/agent-verification" },
    ],
  },
  {
    label: "Operations",
    items: [
      { icon: Scale, label: "Complaints & Disputes", path: "/complaints" },
      { icon: BarChart3, label: "Reports & Analytics", path: "/reports" },
      { icon: Bell, label: "Notifications", path: "/notifications" },
    ],
  },
  {
    label: "Finance",
    items: [
      { icon: Wallet, label: "Wallet Management", path: "/wallet-management" },
      { icon: ArrowDownToLine, label: "Deposit Requests", path: "/deposit-requests" },
      { icon: ArrowUpFromLine, label: "Withdrawal Requests", path: "/withdrawal-requests" },
      { icon: RefreshCcw, label: "Refund Requests", path: "/refund-requests" },
    ],
  },
  {
    label: "System",
    items: [{ icon: Settings, label: "Settings", path: "/settings" }],
  },
];

export default function Sidebar({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();
  const closeOnMobile = () => setSidebarOpen && setSidebarOpen(false);

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-ink-950/60 backdrop-blur-sm z-30 lg:hidden animate-fade-in"
          onClick={closeOnMobile}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full w-[264px] flex flex-col z-40 transition-transform duration-300 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
        style={{ background: "linear-gradient(180deg, #11162a 0%, #0b0f19 100%)" }}
      >
        {/* Logo */}
        <div className="px-5 pt-6 pb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/tbLogo.png" alt="TrustBuy" className="w-12 h-12 rounded-xl object-contain shrink-0 border border-white/10 bg-white/10 p-1.5" />
            <div>
              <p className="text-white text-[15px] font-extrabold tracking-tight leading-none">TrustBuy</p>
              <p className="text-[10px] font-semibold text-indigo-300/70 tracking-[0.14em] mt-1">ADMIN CONTROL</p>
            </div>
          </div>
          <button onClick={closeOnMobile} className="lg:hidden text-slate-400 hover:text-white bg-transparent border-none cursor-pointer">
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto no-scrollbar px-3 pb-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-4">
              <p className="px-3 mb-1.5 text-[10px] font-bold text-slate-500 tracking-[0.12em] uppercase">{group.label}</p>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const isActive = location.pathname === item.path;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={closeOnMobile}
                      className="relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] no-underline transition-all duration-150 group"
                      style={{
                        background: isActive ? "linear-gradient(135deg, rgba(111,107,240,0.22), rgba(74,63,192,0.14))" : "transparent",
                        color: isActive ? "#ffffff" : "#93a0c4",
                      }}
                    >
                      {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-brand-400" />}
                      <Icon size={17} strokeWidth={2} className={isActive ? "text-brand-300" : "text-slate-500 group-hover:text-slate-300"} />
                      <span className={isActive ? "font-semibold" : "font-medium group-hover:text-slate-200"}>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-white/[0.06]">
          <Link
            to="/logout"
            onClick={closeOnMobile}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] no-underline text-slate-400 hover:text-white hover:bg-white/[0.05] transition-all font-medium"
          >
            <LogOut size={17} strokeWidth={2} />
            Logout
          </Link>
        </div>
      </aside>
    </>
  );
}