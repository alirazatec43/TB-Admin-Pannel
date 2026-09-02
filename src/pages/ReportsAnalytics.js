import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { collection, collectionGroup, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import Sidebar from "../component/sidebar";

const STATUS_COLORS = { COMPLETED: "#6b7280", ACTIVE: "#3b82f6", PENDING: "#f59e0b", CANCELLED: "#ef4444" };

const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};

const toDate = (ts) => {
  if (!ts) return null;
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return isNaN(d) ? null : d;
};

export default function ReportsAnalytics() {
  const navigate = useNavigate();
  const { adminName, adminPhoto } = useAdminProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [statsModal, setStatsModal] = useState(null);
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [agents, setAgents] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        setLoading(true);
        const [usersSnap, requestsSnap, agentsSnap, disputesSnap, txnSnap] = await Promise.all([
          getDocs(collection(db, "users")),
          getDocs(collection(db, "requests")),
          getDocs(query(collection(db, "users"), where("role", "==", "AGENT"))),
          getDocs(collection(db, "disputes")),
          getDocs(collectionGroup(db, "transactions")),
        ]);
        setUsers(usersSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setRequests(requestsSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setAgents(agentsSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setDisputes(disputesSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setTransactions(txnSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      } catch (error) {
        console.log("Error fetching analytics data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  const totalRevenue = requests
    .filter((r) => r.status === "COMPLETED")
    .reduce((s, r) => s + (Number(r.price) || 0), 0);

  const platformCommission = transactions.reduce((s, t) => s + (Number(t.commission) || 0), 0);
  const openDisputes = disputes.filter((d) => (d.status || "").toLowerCase() !== "resolved").length;

  const stats = [
    { icon: "🏛️", label: "TOTAL REVENUE", value: `Rs. ${totalRevenue.toLocaleString()}`, sub: "From completed requests", bg: "bg-blue-50" },
    { icon: "💰", label: "PLATFORM COMMISSION", value: `Rs. ${platformCommission.toLocaleString()}`, sub: "From all transactions", bg: "bg-orange-50" },
    { icon: "👤", label: "TOTAL USERS", value: users.length.toLocaleString(), sub: "All registrations", bg: "bg-blue-50" },
    { icon: "⚡", label: "OPEN DISPUTES", value: openDisputes.toLocaleString(), sub: "Waiting for review", bg: "bg-red-50" },
  ];

  const onboardingData = (() => {
    const buckets = {};
    users.forEach((u) => {
      const d = toDate(u.createdAt);
      if (!d) return;
      const key = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
      buckets[key] = (buckets[key] || 0) + 1;
    });
    return Object.entries(buckets)
      .sort((a, b) => new Date(a[0]) - new Date(b[0]))
      .slice(-6)
      .map(([month, count]) => ({ month, users: count }));
  })();

  const statusData = (() => {
    const buckets = {};
    requests.forEach((r) => {
      const s = (r.status || "UNKNOWN").toUpperCase();
      buckets[s] = (buckets[s] || 0) + 1;
    });
    return Object.entries(buckets).map(([name, value]) => ({
      name, value, color: STATUS_COLORS[name] || "#9ca3af",
    }));
  })();

  const topAgents = agents
    .map((a) => {
      const agentRequests = requests.filter((r) => r.agentId === (a.uid || a.firestoreId));
      const completed = agentRequests.filter((r) => r.status === "COMPLETED");
      const revenue = completed.reduce((s, r) => s + (Number(r.price) || 0), 0);
      return { ...a, totalCases: agentRequests.length, completedCases: completed.length, revenue };
    })
    .filter((a) => a.totalCases > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => setProfileOpen(false)}>

      {statsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setStatsModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">{statsModal.label}</h2>
              <button onClick={() => setStatsModal(null)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <p className="text-3xl font-bold text-gray-900 mb-2">{statsModal.value}</p>
            <p className="text-sm text-gray-500">{statsModal.sub}</p>
          </div>
        </div>
      )}

      <Sidebar activeMenu="Reports & Analytics" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">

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
              <input type="text" placeholder="Search analytics..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}