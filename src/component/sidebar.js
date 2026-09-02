import { Link, useLocation } from "react-router-dom";

const menuItems = [
  { icon: "⊞", label: "Dashboard", path: "/dashboard" },
  { icon: "👥", label: "Users", path: "/users" },
  { icon: "🛡️", label: "Agent Verification", path: "/agent-verification" },
  { icon: "📊", label: "Requests Monitoring", path: "/requests-monitoring" },
  { icon: "💳", label: "Payments", path: "/payments" },
  { icon: "👛", label: "Wallet Management", path: "/wallet-management" },
  { icon: "⬇️", label: "Deposit Requests", path: "/deposit-requests" },
  { icon: "⬆️", label: "Withdrawal Requests", path: "/withdrawal-requests" },
  { icon: "⚖️", label: "Complaints & Disputes", path: "/complaints" },
  { icon: "📈", label: "Reports & Analytics", path: "/reports" },
  { icon: "🔔", label: "Notifications", path: "/notifications" },
  { icon: "⚙️", label: "Settings", path: "/settings" },
];

export default function Sidebar({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();

  const closeOnMobile = () => {
    if (setSidebarOpen) setSidebarOpen(false);
  };

  return (
    <>
      {/* Mobile overlay - only visible when drawer is open on small screens */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-40 z-30 md:hidden"
          onClick={closeOnMobile}
        />
      )}

      <div
        className={`fixed left-0 top-0 h-full w-56 flex flex-col z-40 transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
        style={{ background: "#2d3748" }}
      >
        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-600 flex items-center justify-between">
          <div>
            <h1 className="text-white text-lg font-bold">TrustBuy</h1>
            <p className="text-gray-400 text-xs">Admin Portal</p>
          </div>
          <button
            onClick={closeOnMobile}
            className="md:hidden bg-transparent border-none text-gray-400 hover:text-white text-xl cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Menu */}
        <div className="flex-1 overflow-y-auto py-3">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.label}
                to={item.path}
                onClick={closeOnMobile}
                className="flex items-center gap-3 px-5 py-3 text-sm no-underline transition-all duration-150"
                style={{
                  background: isActive ? "#3b82f6" : "transparent",
                  color: isActive ? "white" : "#cbd5e0",
                }}
              >
                <span className="text-base">{item.icon}</span>
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Logout */}
        <div className="border-t border-gray-600 py-3">
          <Link
            to="/logout"
            onClick={closeOnMobile}
            className="flex items-center gap-3 px-5 py-3 text-sm no-underline text-gray-400 hover:text-white transition-all"
          >
            <span className="text-base">🚪</span>
            <span className="font-medium">Logout</span>
          </Link>
        </div>
      </div>
    </>
  );
}