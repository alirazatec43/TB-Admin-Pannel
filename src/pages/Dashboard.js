import { useState, useEffect } from "react";
import { collection, getDocs, query, limit } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import Sidebar from "../component/sidebar";

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-screen overflow-y-auto">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
      </div>
      <div className="p-6">{children}</div>
    </div>
  </div>
);

export default function Dashboard() {
  const { adminName, adminPhoto } = useAdminProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [requestsModal, setRequestsModal] = useState(false);
  const [statsModal, setStatsModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allUsers, setAllUsers] = useState([]);
  const [allRequests, setAllRequests] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const usersSnap = await getDocs(collection(db, "users"));
        setAllUsers(usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

        const requestsSnap = await getDocs(query(collection(db, "requests"), limit(50)));
        setAllRequests(requestsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const buyerNameById = Object.fromEntries(allUsers.map((u) => [u.uid || u.id, u.name]));

  const totalUsers = allUsers.length;
  const totalBuyers = allUsers.filter((u) => u.role === "BUYER").length;
  const totalAgents = allUsers.filter((u) => u.role === "AGENT").length;
  const activeRequests = allRequests.filter((r) => r.status && r.status !== "COMPLETED").length;
  const totalRevenue = allRequests
    .filter((r) => r.status === "COMPLETED")
    .reduce((sum, r) => sum + (Number(r.price) || 0), 0);

  const stats = [
    { icon: "💳", label: "TOTAL REVENUE", value: `PKR ${totalRevenue.toLocaleString()}`, bg: "bg-blue-50", desc: "Sum of completed request values" },
    { icon: "👥", label: "TOTAL USERS", value: totalUsers.toLocaleString(), bg: "bg-blue-50", desc: `${totalBuyers} buyers, ${totalAgents} agents` },
    { icon: "🤝", label: "ACTIVE AGENTS", value: totalAgents.toLocaleString(), bg: "bg-orange-50", desc: "Registered agents" },
    { icon: "🛒", label: "ACTIVE REQUESTS", value: activeRequests.toLocaleString(), bg: "bg-blue-50", desc: "Requests not yet completed" },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => setProfileOpen(false)}>

      {statsModal && (
        <Modal title={statsModal.label} onClose={() => setStatsModal(null)}>
          <div className="flex flex-col gap-3">
            <div className={`w-16 h-16 ${statsModal.bg} rounded-full flex items-center justify-center text-3xl mx-auto mb-2`}>{statsModal.icon}</div>
            <p className="text-center text-3xl font-bold text-gray-900">{statsModal.value}</p>
            <p className="text-center text-sm text-gray-500">{statsModal.desc}</p>
          </div>
        </Modal>
      )}

      {requestsModal && (
        <Modal title="All Requests" onClose={() => setRequestsModal(false)}>
          {allRequests.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No requests have been created yet.</p>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  {["REQUEST ID", "BUYER", "STATUS", "VALUE"].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allRequests.map((r) => (
                  <tr key={r.id} className="border-b border-gray-50 last:border-0">
                    <td className="py-3 pr-3 text-sm font-bold text-blue-600">{r.id}</td>
                    <td className="py-3 pr-3 text-sm text-gray-700">{buyerNameById[r.buyerId] || "—"}</td>
                    <td className="py-3 pr-3 text-sm text-gray-700">{r.status || "—"}</td>
                    <td className="py-3 pr-3 text-sm font-semibold text-gray-800">{r.price ? `PKR ${Number(r.price).toLocaleString()}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}

      <Sidebar activeMenu="Dashboard" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">
        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
            className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
            <span className="block w-5 h-0.5 bg-gray-600"></span>
            <span className="block w-5 h-0.5 bg-gray-600"></span>
            <span className="block w-5 h-0.5 bg-gray-600"></span>
          </button>

          <div className="flex-1 max-w-xl mx-6">
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search users or requests..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>

          <div className="relative">
            <div className="flex items-center gap-2 cursor-pointer" onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); }}>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-800">{adminName}</p>
                <p className="text-xs text-gray-500">Super Admin</p>
              </div>
              {adminPhoto ? (
                <img src={adminPhoto} className="w-9 h-9 rounded-full object-cover" alt="profile" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{adminName ? adminName.slice(0,2).toUpperCase() : "A"}</div>
              )}
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">System Overview</h1>
            <p className="text-sm text-gray-500 mt-1">Real-time performance metrics and platform health for TrustBuy.</p>
          </div>

          {loading ? (
            <p className="text-sm text-gray-400 text-center py-10">Loading data...</p>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-4 mb-6">
                {stats.map((stat, i) => (
                  <div key={i} onClick={() => setStatsModal(stat)}
                    className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm cursor-pointer hover:shadow-md hover:border-blue-200 transition-all">
                    <div className={`w-10 h-10 ${stat.bg} rounded-xl flex items-center justify-center text-xl mb-3`}>{stat.icon}</div>
                    <p className="text-xs font-semibold text-gray-400 tracking-wider mb-1">{stat.label}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Recent Requests</h2>
                    <p className="text-xs text-gray-400">Latest requests from your platform</p>
                  </div>
                  <button onClick={() => setRequestsModal(true)}
                    className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer">
                    See All
                  </button>
                </div>
                {allRequests.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-8">No requests have been created yet.</p>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-100">
                        {["REQUEST ID", "BUYER", "STATUS", "VALUE"].map((h) => (
                          <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-3">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {allRequests.slice(0, 5).map((r) => (
                        <tr key={r.id} className="border-b border-gray-50 last:border-0">
                          <td className="py-3 pr-3 text-sm font-bold text-blue-600">{r.id}</td>
                          <td className="py-3 pr-3 text-sm text-gray-700">{buyerNameById[r.buyerId] || "—"}</td>
                          <td className="py-3 pr-3 text-sm text-gray-700">{r.status || "—"}</td>
                          <td className="py-3 pr-3 text-sm font-semibold text-gray-800">{r.price ? `PKR ${Number(r.price).toLocaleString()}` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}