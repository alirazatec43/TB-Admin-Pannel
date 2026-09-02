import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collectionGroup, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";

const menuItems = [
  { icon: "⊞", label: "Dashboard", path: "/dashboard" },
  { icon: "👥", label: "Users", path: "/users" },
  { icon: "🛡️", label: "Agent Verification", path: "/agent-verification" },
  { icon: "📊", label: "Requests Monitoring", path: "/requests-monitoring" },
  { icon: "💳", label: "Payments", path: "/payments" },
  { icon: "👛", label: "Wallet Management", path: "/wallet-management" },
  { icon: "⚖️", label: "Complaints & Disputes", path: "/complaints" },
  { icon: "📈", label: "Reports & Analytics", path: "/reports" },
  { icon: "🔔", label: "Notifications", path: "/notifications" },
  { icon: "⚙️", label: "Settings", path: "/settings" },
];

const statusColor = (status) => {
  const s = (status || "").toUpperCase();
  if (s === "RELEASED" || s === "COMPLETED") return "bg-blue-100 text-blue-600";
  if (s === "HELD" || s === "PENDING") return "bg-orange-100 text-orange-600";
  if (s === "FAILED") return "bg-red-100 text-red-600";
  return "bg-gray-100 text-gray-600";
};

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export default function Payments() {
  const navigate = useNavigate();
  const { adminName, adminPhoto } = useAdminProfile();
  const [activeMenu, setActiveMenu] = useState("Payments");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [menuOpen, setMenuOpen] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [toast, setToast] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        setLoading(true);
        // "transactions" is a subcollection under each user document — collectionGroup reads across all of them
        const snapshot = await getDocs(collectionGroup(db, "transactions"));
        const list = snapshot.docs.map((d) => ({
          firestoreId: d.id,
          path: d.ref.path,
          ...d.data(),
        }));
        setTransactions(list);
      } catch (error) {
        console.log("Error fetching transactions:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTransactions();
  }, []);

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const handleRelease = async (t) => {
    try {
      await updateDoc(doc(db, t.path), { status: "RELEASED" });
      setTransactions(transactions.map((tx) => (tx.path === t.path ? { ...tx, status: "RELEASED" } : tx)));
      showToast("Payment released!", "bg-green-500");
    } catch (error) {
      console.log("Error releasing payment:", error);
      showToast("Failed to release payment.", "bg-red-500");
    }
    setMenuOpen(null);
  };

  const handleHold = async (t) => {
    try {
      await updateDoc(doc(db, t.path), { status: "HELD" });
      setTransactions(transactions.map((tx) => (tx.path === t.path ? { ...tx, status: "HELD" } : tx)));
      showToast("Payment held!", "bg-orange-500");
    } catch (error) {
      console.log("Error holding payment:", error);
      showToast("Failed to hold payment.", "bg-red-500");
    }
    setMenuOpen(null);
  };

  const filteredTransactions = transactions.filter((t) => {
    if (statusFilter === "All") return true;
    return (t.status || "").toUpperCase() === statusFilter.toUpperCase();
  });

  const visibleTransactions = showAll ? filteredTransactions : filteredTransactions.slice(0, 5);

  const num = (v) => Number(v) || 0;
  const heldTotal = transactions.filter((t) => (t.status || "").toUpperCase() === "HELD").reduce((s, t) => s + num(t.amount), 0);
  const releasedTotal = transactions.filter((t) => (t.status || "").toUpperCase() === "RELEASED").reduce((s, t) => s + num(t.amount), 0);
  const commissionTotal = transactions.reduce((s, t) => s + num(t.commission), 0);
  const totalEarnings = releasedTotal + commissionTotal;

  const stats = [
    { icon: "⏸️", iconBg: "bg-blue-50", label: "Held Payments", value: `Rs ${heldTotal.toLocaleString()}` },
    { icon: "✅", iconBg: "bg-blue-50", label: "Released Payments", value: `Rs ${releasedTotal.toLocaleString()}` },
    { icon: "📈", iconBg: "bg-orange-50", label: "Platform Commission", value: `Rs ${commissionTotal.toLocaleString()}` },
    { icon: "💰", iconBg: "bg-blue-50", label: "Total Earnings", value: `Rs ${totalEarnings.toLocaleString()}` },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => { setProfileOpen(false); setBellOpen(false); setMenuOpen(null); setFilterOpen(false); }}>

      {toast && (
        <div className={`fixed top-6 right-6 z-50 ${toast.color} text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold`}>
          {toast.msg}
        </div>
      )}

      {/* Detail Modal */}
      {detailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setDetailModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Transaction Details</h2>
              <button onClick={() => setDetailModal(null)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="p-6 flex flex-col gap-3">
              {[
                { label: "Payment ID", value: detailModal.firestoreId },
                { label: "Amount", value: detailModal.amount ? `Rs ${Number(detailModal.amount).toLocaleString()}` : "—" },
                { label: "Commission", value: detailModal.commission ? `Rs ${Number(detailModal.commission).toLocaleString()}` : "—" },
                { label: "Status", value: detailModal.status || "—" },
                { label: "Date", value: formatDate(detailModal.timestamp || detailModal.createdAt) },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-gray-50 text-sm">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800">{item.value}</span>
                </div>
              ))}
              <div className="flex gap-3 mt-2">
                <button onClick={() => { handleRelease(detailModal); setDetailModal(null); }}
                  className="flex-1 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
                  style={{ background: "linear-gradient(135deg, #16a34a, #22c55e)" }}>
                  Release Payment
                </button>
                <button onClick={() => setDetailModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-30 z-30" onClick={(e) => { e.stopPropagation(); setSidebarOpen(false); }} />
      )}

      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-full w-52 flex flex-col z-40 transition-transform duration-300"
        style={{ background: "#2d3748", transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)" }}>
        <div className="px-5 py-5 border-b border-gray-600 flex items-center justify-between">
          <div>
            <h1 className="text-white text-lg font-bold">TrustBuy</h1>
            <p className="text-gray-400 text-xs">Admin Portal</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="text-gray-400 hover:text-white text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {menuItems.map((item) => (
            <div key={item.label}
              onClick={() => { setActiveMenu(item.label); navigate(item.path); }}
              className="flex items-center gap-3 px-4 py-2.5 text-sm cursor-pointer transition-all"
              style={{ background: activeMenu === item.label ? "#3b82f6" : "transparent", color: activeMenu === item.label ? "white" : "#94a3b8" }}>
              <span>{item.icon}</span>
              <span className="font-medium text-xs">{item.label}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-700 py-2">
          <div onClick={() => navigate("/logout")} className="flex items-center gap-3 px-4 py-2.5 text-sm cursor-pointer text-gray-400 hover:text-white">
            <span>🚪</span><span className="font-medium text-xs">Logout</span>
          </div>
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col md:ml-56">

        {/* Navbar */}
        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
              className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
            </button>
            <div className="relative flex-1">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search transactions..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
          <div className="flex items-center gap-4 ml-6">
            <div className="relative">
              <div className="flex items-center gap-2 cursor-pointer"
                onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); setBellOpen(false); }}>
                {adminPhoto ? (
                  <img src={adminPhoto} className="w-9 h-9 rounded-full object-cover" alt="profile" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{adminName ? adminName.slice(0,2).toUpperCase() : "A"}</div>
                )}
              </div>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-200 rounded-xl shadow-lg z-50 p-2" onClick={(e) => e.stopPropagation()}>
                  <div onClick={() => navigate("/settings")} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-50 cursor-pointer">⚙️ Settings</div>
                  <div onClick={() => navigate("/logout")} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 cursor-pointer">🚪 Logout</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">

          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Payments & Commission Management</h1>
            <p className="text-sm text-gray-500 mt-1">Oversee escrow holdings, commission revenue, and transaction integrity.</p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {stats.map((s, i) => (
              <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm text-center">
                <div className={`w-12 h-12 ${s.iconBg} rounded-xl flex items-center justify-center text-2xl mx-auto mb-3`}>{s.icon}</div>
                <p className="text-xs text-gray-400 mb-1">{s.label}</p>
                <p className="text-xl font-bold text-gray-900">{s.value}</p>
              </div>
            ))}
          </div>

          {/* Transactions Table */}
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mb-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">Transactions</h2>
                <p className="text-xs text-gray-400">{filteredTransactions.length} total</p>
              </div>
              <div className="relative">
                <button onClick={(e) => { e.stopPropagation(); setFilterOpen(!filterOpen); }}
                  className="flex items-center gap-2 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/></svg>
                  Filter: {statusFilter}
                </button>
                {filterOpen && (
                  <div className="absolute right-0 mt-2 w-40 bg-white border border-gray-200 rounded-xl shadow-lg z-50" onClick={(e) => e.stopPropagation()}>
                    {["All", "Released", "Held", "Failed"].map((f) => (
                      <button key={f} onClick={() => { setStatusFilter(f); setFilterOpen(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 bg-transparent border-none cursor-pointer">{f}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <p className="text-sm text-gray-400 text-center py-10">Transactions load ho rahi hain...</p>
            ) : visibleTransactions.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">Koi transaction nahi mili.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {["PAYMENT ID", "AMOUNT", "COMMISSION", "STATUS", "DATE", ""].map((h, i) => (
                      <th key={i} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleTransactions.map((t) => (
                    <tr key={t.path} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 cursor-pointer"
                      onClick={() => setDetailModal(t)}>
                      <td className="py-3 pr-2 text-sm font-semibold text-gray-700">{t.firestoreId.slice(0, 8)}...</td>
                      <td className="py-3 pr-2 text-sm font-semibold text-gray-900">{t.amount ? `Rs ${Number(t.amount).toLocaleString()}` : "—"}</td>
                      <td className="py-3 pr-2 text-sm font-semibold text-blue-600">{t.commission ? `Rs ${Number(t.commission).toLocaleString()}` : "—"}</td>
                      <td className="py-3 pr-2">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${statusColor(t.status)}`}>{t.status || "—"}</span>
                      </td>
                      <td className="py-3 pr-2 text-sm text-gray-500">{formatDate(t.timestamp || t.createdAt)}</td>
                      <td className="py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="relative">
                          <button onClick={() => setMenuOpen(menuOpen === t.path ? null : t.path)}
                            className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer text-lg font-bold">⋮</button>
                          {menuOpen === t.path && (
                            <div className="absolute right-0 mt-1 w-36 bg-white border border-gray-200 rounded-xl shadow-lg z-50" onClick={(e) => e.stopPropagation()}>
                              <button onClick={() => { setDetailModal(t); setMenuOpen(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 rounded-t-xl bg-transparent border-none cursor-pointer">👁 View</button>
                              <button onClick={() => handleRelease(t)} className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 bg-transparent border-none cursor-pointer">✅ Release</button>
                              <button onClick={() => handleHold(t)} className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 rounded-b-xl bg-transparent border-none cursor-pointer">⏸ Hold</button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {!showAll && filteredTransactions.length > 5 && (
              <div className="flex justify-center mt-4">
                <button onClick={() => setShowAll(true)}
                  className="px-8 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                  Load More Transactions
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}