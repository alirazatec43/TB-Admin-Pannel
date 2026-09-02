import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, collectionGroup, getDocs, doc, updateDoc, query, where } from "firebase/firestore";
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

const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};

const statusStyle = (status) => {
  const s = (status || "").toUpperCase();
  if (s === "COMPLETED") return { bg: "bg-gray-100 text-gray-600", dot: "bg-gray-400" };
  if (s === "ACTIVE" || s === "IN TRANSIT") return { bg: "bg-blue-50 text-blue-600", dot: "bg-blue-500" };
  if (s === "PENDING") return { bg: "bg-yellow-50 text-yellow-600", dot: "bg-yellow-500" };
  if (s === "CANCELLED" || s === "FLAGGED") return { bg: "bg-red-50 text-red-600", dot: "bg-red-500" };
  return { bg: "bg-gray-100 text-gray-600", dot: "bg-gray-400" };
};

export default function RequestsMonitoring() {
  const navigate = useNavigate();
  const { adminName, adminPhoto } = useAdminProfile();
  const [activeMenu, setActiveMenu] = useState("Requests Monitoring");
  const [activeTab, setActiveTab] = useState("All Requests");
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(null);
  const [assignModal, setAssignModal] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportMsg, setExportMsg] = useState(false);
  const rowsPerPage = 5;

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [requestsSnap, usersSnap, agentsSnap] = await Promise.all([
          getDocs(collection(db, "requests")),
          getDocs(collection(db, "users")),
          getDocs(query(collection(db, "users"), where("role", "==", "AGENT"))),
        ]);
        setRequests(requestsSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setUsers(usersSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setAgents(agentsSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      } catch (error) {
        console.log("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Real request documents only store buyerId/agentId — look up names here
  const nameById = Object.fromEntries(users.map((u) => [u.uid || u.firestoreId, u.name]));

  const stats = [
    { icon: "📋", iconBg: "bg-blue-50", label: "ACTIVE REQUESTS", value: requests.filter((r) => r.status && r.status !== "COMPLETED").length, sub: "Live", subColor: "text-green-500" },
    { icon: "✅", iconBg: "bg-green-50", label: "COMPLETED", value: requests.filter((r) => r.status === "COMPLETED").length, sub: "All time", subColor: "text-green-500" },
    { icon: "🕐", iconBg: "bg-yellow-50", label: "PENDING", value: requests.filter((r) => r.status === "PENDING").length, sub: "Waiting", subColor: "text-yellow-500" },
    { icon: "📦", iconBg: "bg-blue-50", label: "TOTAL REQUESTS", value: requests.length, sub: "All time", subColor: "text-blue-500" },
  ];

  const filteredRequests = requests.filter((r) => {
    const s = (r.status || "").toUpperCase();
    if (activeTab === "Active") return s !== "COMPLETED" && s !== "CANCELLED";
    if (activeTab === "Completed") return s === "COMPLETED";
    if (activeTab === "Cancelled") return s === "CANCELLED";
    return true;
  });

  const totalPages = Math.ceil(filteredRequests.length / rowsPerPage) || 1;
  const paginatedRequests = filteredRequests.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const handleAssign = async (req, agent) => {
    try {
      await updateDoc(doc(db, "requests", req.firestoreId), { agentId: agent.uid || agent.firestoreId });
      setRequests(requests.map((r) => (r.firestoreId === req.firestoreId ? { ...r, agentId: agent.uid || agent.firestoreId } : r)));
      setAssignModal(null);
    } catch (error) {
      console.log("Error assigning agent:", error);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => { setProfileOpen(false); setBellOpen(false); setMenuOpen(null); }}>

      {exportMsg && (
        <div className="fixed top-6 right-6 z-50 bg-green-500 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold">
          ✅ Report exported successfully!
        </div>
      )}

      {/* Assign Modal — real agents from Firestore */}
      {assignModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4"
          onClick={() => setAssignModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Assign Agent</h2>
              <button onClick={() => setAssignModal(null)} className="text-gray-400 hover:text-gray-700 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <p className="text-sm text-gray-500 mb-4">Select an agent for <span className="font-bold text-blue-600">{assignModal.itemName || assignModal.firestoreId}</span></p>
            {agents.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-6">Koi agent registered nahi hai.</p>
            ) : (
              agents.map((agent) => (
                <div key={agent.firestoreId} onClick={() => handleAssign(assignModal, agent)}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-blue-50 cursor-pointer border border-transparent hover:border-blue-200 mb-2 transition-all">
                  <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">{getInitials(agent.name)}</div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{agent.name || "—"}</p>
                    <p className="text-xs text-gray-400">{agent.status || "pending"}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4"
          onClick={() => setDetailModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Request Details</h2>
              <button onClick={() => setDetailModal(null)} className="text-gray-400 hover:text-gray-700 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="p-6 flex flex-col gap-2">
              {[
                { label: "Request ID", value: detailModal.firestoreId },
                { label: "Buyer", value: nameById[detailModal.buyerId] || "—" },
                { label: "Item", value: detailModal.itemName || "—" },
                { label: "Details", value: detailModal.details || "—" },
                { label: "Agent", value: nameById[detailModal.agentId] || "Unassigned" },
                { label: "Location", value: detailModal.location || "—" },
                { label: "Status", value: detailModal.status || "—" },
                { label: "Price", value: detailModal.price ? `PKR ${Number(detailModal.price).toLocaleString()}` : "—" },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-gray-50 text-sm">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-30 z-30"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-full w-52 flex flex-col z-40 transition-transform duration-300"
        style={{ background: "#1e2a3b", transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)" }}>
        <div className="px-4 py-4 border-b border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L3 6v6c0 5.25 3.75 10.15 9 11.35C17.25 22.15 21 17.25 21 12V6l-9-4z"/>
              </svg>
            </div>
            <div>
              <h1 className="text-white text-sm font-bold">TrustBuy</h1>
              <p className="text-gray-400 text-xs">ADMIN PORTAL</p>
            </div>
          </div>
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
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }} className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
            </button>
            <div className="relative flex-1">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search requests, buyers, or product details..."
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
                <div>
                  <p className="text-sm font-semibold text-gray-800">Admin</p>
                  <p className="text-xs text-gray-500">Super Admin</p>
                </div>
                <span className="text-gray-400 text-xs">▾</span>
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
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Requests Monitoring</h1>
              <p className="text-sm text-gray-500 mt-1">Track and manage procurement requests across the network in real-time.</p>
            </div>
            <button onClick={() => { setExportMsg(true); setTimeout(() => setExportMsg(false), 3000); }}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export Report
            </button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {stats.map((s, i) => (
              <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm text-center">
                <div className={`w-14 h-14 ${s.iconBg} rounded-full flex items-center justify-center text-2xl mx-auto mb-2`}>{s.icon}</div>
                <p className={`text-sm font-bold mb-1 ${s.subColor}`}>{s.sub}</p>
                <p className="text-xs font-semibold text-gray-400 tracking-wider mb-1">{s.label}</p>
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
              </div>
            ))}
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                {["All Requests", "Active", "Completed", "Cancelled"].map((tab) => (
                  <button key={tab} onClick={() => { setActiveTab(tab); setCurrentPage(1); }}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all border-none cursor-pointer ${activeTab === tab ? "text-white" : "bg-transparent text-gray-600 hover:bg-gray-100"}`}
                    style={activeTab === tab ? { background: "linear-gradient(135deg, #1d4ed8, #2563eb)" } : {}}>
                    {tab}
                  </button>
                ))}
              </div>
              <span className="text-xs text-gray-400">{filteredRequests.length.toLocaleString()} results</span>
            </div>

            {loading ? (
              <p className="text-sm text-gray-400 text-center py-10">Requests load ho rahi hain...</p>
            ) : paginatedRequests.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">Koi request nahi mili.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {["REQUEST ID", "BUYER", "ITEM", "ASSIGNED AGENT", "LOCATION", "STATUS", "ACTION"].map((h) => (
                      <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedRequests.map((r) => {
                    const style = statusStyle(r.status);
                    const buyerName = nameById[r.buyerId] || "—";
                    const agentName = nameById[r.agentId];
                    return (
                      <tr key={r.firestoreId} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 cursor-pointer"
                        onClick={() => setDetailModal(r)}>
                        <td className="py-4 pr-3">
                          <p className="text-sm font-bold text-blue-600">{r.firestoreId.slice(0, 8)}...</p>
                        </td>
                        <td className="py-4 pr-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold flex-shrink-0">{getInitials(buyerName)}</div>
                            <p className="text-sm font-semibold text-gray-800">{buyerName}</p>
                          </div>
                        </td>
                        <td className="py-4 pr-3">
                          <p className="text-sm font-semibold text-gray-800">{r.itemName || "—"}</p>
                        </td>
                        <td className="py-4 pr-3">
                          {agentName ? (
                            <span className="text-sm text-gray-700">{agentName}</span>
                          ) : (
                            <span className="text-sm text-gray-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-4 pr-3">
                          <span className="text-sm text-gray-600">📍 {r.location || "—"}</span>
                        </td>
                        <td className="py-4 pr-3">
                          <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold w-fit ${style.bg}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`}></span>
                            {r.status || "—"}
                          </span>
                        </td>
                        <td className="py-4" onClick={(e) => e.stopPropagation()}>
                          {!r.agentId ? (
                            <button onClick={() => setAssignModal(r)}
                              className="px-4 py-1.5 rounded-lg text-white text-xs font-bold border-none cursor-pointer"
                              style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                              Assign
                            </button>
                          ) : (
                            <div className="relative">
                              <button onClick={(e) => { e.stopPropagation(); setMenuOpen(menuOpen === r.firestoreId ? null : r.firestoreId); }}
                                className="text-gray-400 hover:text-gray-700 bg-transparent border-none cursor-pointer text-lg font-bold px-2">⋮</button>
                              {menuOpen === r.firestoreId && (
                                <div className="absolute right-0 mt-1 w-36 bg-white border border-gray-200 rounded-xl shadow-lg z-50" onClick={(e) => e.stopPropagation()}>
                                  <button onClick={() => { setDetailModal(r); setMenuOpen(null); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 rounded-xl bg-transparent border-none cursor-pointer">👁 View Details</button>
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {/* Pagination */}
            <div className="flex items-center justify-between mt-6">
              <button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1}
                className={`flex items-center gap-1 px-4 py-2 border border-gray-200 rounded-lg text-sm ${currentPage === 1 ? "text-gray-300 cursor-not-allowed" : "text-gray-600 hover:bg-gray-50 cursor-pointer"}`}>
                ‹ Previous
              </button>
              <span className="text-sm text-gray-500">Page {currentPage} of {totalPages}</span>
              <button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}
                className={`flex items-center gap-1 px-4 py-2 border border-gray-200 rounded-lg text-sm ${currentPage === totalPages ? "text-gray-300 cursor-not-allowed" : "text-gray-600 hover:bg-gray-50 cursor-pointer"}`}>
                Next ›
              </button>
            </div>
          </div>

          {/* Recent Requests — replaces the old fake "Live Activity" feed */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h2 className="text-base font-bold text-gray-900 mb-4">Recent Requests</h2>
            {requests.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">Abhi tak koi request nahi bani.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {requests.slice(0, 5).map((r) => {
                  const style = statusStyle(r.status);
                  return (
                    <div key={r.firestoreId} className="flex items-start gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ${style.dot}`}></div>
                      <div>
                        <p className="text-sm text-gray-800">
                          <span className="font-bold">{r.itemName || "Request"}</span> — {r.status || "—"}
                        </p>
                        <p className="text-xs text-gray-400">{nameById[r.buyerId] || "—"} · {r.location || "—"}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}