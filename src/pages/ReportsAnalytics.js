import { useState, useEffect, useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { collection, collectionGroup, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, StatCard, Avatar, EmptyState, LoadingRows } from "../component/ui";
import { Landmark, Coins, Users2, Zap } from "lucide-react";

const STATUS_COLORS = { COMPLETED: "#6f6bf0", ACTIVE: "#0ea5b7", PENDING: "#f59e0b", CANCELLED: "#e11d48" };

const toDate = (ts) => {
  if (!ts) return null;
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return isNaN(d) ? null : d;
};

export default function ReportsAnalytics() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [agents, setAgents] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        setLoading(true);
        const [usersSnap, requestsSnap, agentsSnap, disputesSnap, txnSnap] = await Promise.all([
          getDocs(collection(db, "users")),
          getDocs(collection(db, "requests")),
          getDocs(query(collection(db, "users"), where("role", "==", "AGENT"))),
          getDocs(collection(db, "disputes")).catch(() => ({ docs: [] })),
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

  const totalRevenue = requests.filter((r) => r.status === "COMPLETED").reduce((s, r) => s + (Number(r.price) || 0), 0);
  const platformCommission = transactions.reduce((s, t) => s + (Number(t.commission) || 0), 0);
  const openDisputes = disputes.filter((d) => (d.status || "").toLowerCase() !== "resolved").length;

  const stats = [
    { icon: Landmark, label: "TOTAL REVENUE", value: `PKR ${totalRevenue.toLocaleString()}`, sub: "From completed requests" },
    { icon: Coins, label: "PLATFORM COMMISSION", value: `PKR ${platformCommission.toLocaleString()}`, sub: "From all transactions" },
    { icon: Users2, label: "TOTAL USERS", value: users.length.toLocaleString(), sub: "All registrations" },
    { icon: Zap, label: "OPEN DISPUTES", value: openDisputes.toLocaleString(), sub: "Waiting for review" },
  ];

  const onboardingData = useMemo(() => {
    const buckets = {};
    users.forEach((u) => {
      const d = toDate(u.createdAt);
      if (!d) return;
      const key = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
      buckets[key] = (buckets[key] || 0) + 1;
    });
    return Object.entries(buckets)
      .sort((a, b) => new Date("1 " + a[0]) - new Date("1 " + b[0]))
      .slice(-6)
      .map(([month, count]) => ({ month, users: count }));
  }, [users]);

  const statusData = useMemo(() => {
    const buckets = {};
    requests.forEach((r) => {
      const s = (r.status || "UNKNOWN").toUpperCase();
      buckets[s] = (buckets[s] || 0) + 1;
    });
    return Object.entries(buckets).map(([name, value]) => ({ name, value, color: STATUS_COLORS[name] || "#94a3b8" }));
  }, [requests]);

  const topAgents = useMemo(() => {
    return agents
      .map((a) => {
        const agentRequests = requests.filter((r) => r.agentId === (a.uid || a.firestoreId));
        const completed = agentRequests.filter((r) => r.status === "COMPLETED");
        const revenue = completed.reduce((s, r) => s + (Number(r.price) || 0), 0);
        return { ...a, totalCases: agentRequests.length, completedCases: completed.length, revenue };
      })
      .filter((a) => a.totalCases > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [agents, requests]);

  return (
    <Layout title="Reports & Analytics">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Reports & Analytics</h1>
        <p className="text-sm text-slate-400 mt-1">Platform-wide performance, revenue trends, and agent leaderboards.</p>
      </div>

      {loading ? (
        <LoadingRows label="Crunching platform data..." />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stats.map((s, i) => (
              <StatCard key={i} icon={s.icon} label={s.label} value={s.value} sub={s.sub} tone={i === 0 ? "brand" : "light"} />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
            <SectionCard title="User Onboarding" subtitle="New signups per month" className="lg:col-span-2">
              {onboardingData.length === 0 ? (
                <EmptyState title="Not enough data yet" subtitle="Onboarding trend fills in as users register." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={onboardingData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f8" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: "#f4f5fb" }} contentStyle={{ borderRadius: 12, border: "1px solid #eef0f8", fontSize: 12 }} />
                    <Bar dataKey="users" fill="#6f6bf0" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </SectionCard>

            <SectionCard title="Request Status" subtitle="Breakdown across all requests">
              {statusData.length === 0 ? (
                <EmptyState title="No requests yet" />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={54} outerRadius={82} paddingAngle={3}>
                      {statusData.map((entry, i) => <Cell key={i} fill={entry.color} stroke="none" />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #eef0f8", fontSize: 12 }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </SectionCard>
          </div>

          <SectionCard title="Top Performing Agents" subtitle="Ranked by completed request revenue">
            {topAgents.length === 0 ? (
              <EmptyState title="No agent activity yet" subtitle="Agent rankings appear once requests are completed." />
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100">
                    {["AGENT", "TOTAL CASES", "COMPLETED", "REVENUE"].map((h) => (
                      <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {topAgents.map((a, i) => (
                    <tr key={a.firestoreId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-extrabold text-slate-300 w-4">{i + 1}</span>
                          <Avatar name={a.name} photoURL={a.photoURL} size={32} />
                          <span className="text-sm font-bold text-ink-900">{a.name || "—"}</span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-3 text-sm text-slate-600">{a.totalCases}</td>
                      <td className="py-3.5 pr-3 text-sm text-slate-600">{a.completedCases}</td>
                      <td className="py-3.5 pr-3 text-sm font-extrabold text-brand-600">PKR {a.revenue.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SectionCard>
        </>
      )}
    </Layout>
  );
}
