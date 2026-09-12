import { useState, useEffect, useMemo } from "react";
import { collection, getDocs, query, limit } from "firebase/firestore";
import { db } from "../firebase/config";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Layout from "../component/Layout";
import { SectionCard, StatCard, Badge, statusTone, LoadingRows, EmptyState, Modal } from "../component/ui";
import { Wallet, Users2, Handshake, ShoppingCart, ArrowUpRight } from "lucide-react";

const REQUEST_TONE = { COMPLETED: "gray", ACTIVE: "blue", PENDING: "orange", CANCELLED: "red" };

const toDate = (ts) => {
  if (!ts) return null;
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return isNaN(d) ? null : d;
};

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [allUsers, setAllUsers] = useState([]);
  const [allRequests, setAllRequests] = useState([]);
  const [seeAllOpen, setSeeAllOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const usersSnap = await getDocs(collection(db, "users"));
        setAllUsers(usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        const requestsSnap = await getDocs(query(collection(db, "requests"), limit(100)));
        setAllRequests(requestsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const buyerNameById = useMemo(() => Object.fromEntries(allUsers.map((u) => [u.uid || u.id, u.name])), [allUsers]);

  const totalUsers = allUsers.length;
  const totalBuyers = allUsers.filter((u) => u.role === "BUYER").length;
  const totalAgents = allUsers.filter((u) => u.role === "AGENT").length;
  const activeRequests = allRequests.filter((r) => r.status && r.status !== "COMPLETED").length;
  const totalRevenue = allRequests.filter((r) => r.status === "COMPLETED").reduce((sum, r) => sum + (Number(r.price) || 0), 0);

  const revenueByMonth = useMemo(() => {
    const buckets = {};
    allRequests.filter((r) => r.status === "COMPLETED").forEach((r) => {
      const d = toDate(r.completedAt || r.createdAt);
      if (!d) return;
      const key = d.toLocaleString("en-US", { month: "short" });
      buckets[key] = (buckets[key] || 0) + (Number(r.price) || 0);
    });
    const order = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return order.filter((m) => buckets[m] !== undefined).map((m) => ({ month: m, revenue: buckets[m] })).slice(-6);
  }, [allRequests]);

  const stats = [
    { icon: Wallet, label: "TOTAL REVENUE", value: `PKR ${totalRevenue.toLocaleString()}`, sub: "From completed requests" },
    { icon: Users2, label: "TOTAL USERS", value: totalUsers.toLocaleString(), sub: `${totalBuyers} buyers · ${totalAgents} agents` },
    { icon: Handshake, label: "ACTIVE AGENTS", value: totalAgents.toLocaleString(), sub: "Registered agents" },
    { icon: ShoppingCart, label: "ACTIVE REQUESTS", value: activeRequests.toLocaleString(), sub: "Not yet completed" },
  ];

  const RequestsTable = ({ rows }) => (
    <table className="w-full">
      <thead>
        <tr className="border-b border-slate-100">
          {["REQUEST", "BUYER", "STATUS", "VALUE"].map((h) => (
            <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-3">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
            <td className="py-3.5 pr-3 text-sm font-bold text-brand-600">{r.itemName || r.id.slice(0, 10)}</td>
            <td className="py-3.5 pr-3 text-sm text-slate-600">{buyerNameById[r.buyerId] || "—"}</td>
            <td className="py-3.5 pr-3"><Badge tone={statusTone(r.status, REQUEST_TONE)}>{r.status || "—"}</Badge></td>
            <td className="py-3.5 pr-3 text-sm font-bold text-ink-900">{r.price ? `PKR ${Number(r.price).toLocaleString()}` : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <Layout title="Dashboard">
      {seeAllOpen && (
        <Modal title="All Requests" subtitle={`${allRequests.length} total`} onClose={() => setSeeAllOpen(false)} maxWidth="max-w-2xl">
          {allRequests.length === 0 ? <EmptyState title="No requests yet" /> : <RequestsTable rows={allRequests} />}
        </Modal>
      )}

      <div className="mb-6 rounded-[28px] bg-gradient-to-r from-[#312dca] via-[#5b57eb] to-[#8d81ff] p-5 md:p-6 shadow-[0_20px_45px_rgba(78,75,180,0.25)]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">TrustBuy operations</p>
            <h1 className="mt-2 text-2xl md:text-3xl font-extrabold text-white">System Overview</h1>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80 ring-1 ring-white/15 backdrop-blur-sm">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
            Live platform status
          </div>
        </div>
        <p className="mt-3 text-sm text-white/75 max-w-2xl">Real-time performance metrics and platform health for TrustBuy across users, agents, revenue, and request flow.</p>
      </div>

      {loading ? (
        <LoadingRows label="Loading dashboard..." />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stats.map((s, i) => (
              <StatCard
                key={i}
                icon={s.icon}
                label={s.label}
                value={s.value}
                sub={s.sub}
                tone={i === 0 ? "brand" : "light"}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <SectionCard title="Revenue Trend" subtitle="Completed request value by month" className="lg:col-span-2">
              {revenueByMonth.length === 0 ? (
                <EmptyState title="Not enough data yet" subtitle="Revenue chart fills in as requests complete." />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={revenueByMonth}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f8" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "#f4f5fb" }} contentStyle={{ borderRadius: 12, border: "1px solid #eef0f8", fontSize: 12 }} />
                    <Bar dataKey="revenue" fill="#6f6bf0" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </SectionCard>

            <SectionCard title="Platform Split" subtitle="User composition">
              <div className="flex flex-col gap-4">
                {[
                  { label: "Buyers", value: totalBuyers, total: totalUsers, color: "#6f6bf0" },
                  { label: "Agents", value: totalAgents, total: totalUsers, color: "#0ea5b7" },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-600">{row.label}</span>
                      <span className="font-bold text-ink-900">{row.value}</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${row.total ? (row.value / row.total) * 100 : 0}%`, background: row.color }} />
                    </div>
                  </div>
                ))}
                <div className="pt-3 mt-1 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Total registered</span>
                  <span className="text-sm font-extrabold text-ink-900">{totalUsers}</span>
                </div>
              </div>
            </SectionCard>
          </div>

          <SectionCard
            title="Recent Requests"
            subtitle="Latest activity from your platform"
            actions={
              <button onClick={() => setSeeAllOpen(true)} className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer bg-white">
                See All <ArrowUpRight size={13} />
              </button>
            }
            className="mt-5"
          >
            {allRequests.length === 0 ? (
              <EmptyState title="No requests have been created yet" />
            ) : (
              <RequestsTable rows={allRequests.slice(0, 6)} />
            )}
          </SectionCard>
        </>
      )}
    </Layout>
  );
}
