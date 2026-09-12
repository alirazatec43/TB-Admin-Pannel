import { useState, useEffect, useMemo } from "react";
import { collection, getDocs, doc, updateDoc, query, where } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import {
  SectionCard, StatCard, Badge, statusTone, LoadingRows, EmptyState, Avatar,
  Modal, Button, Pagination, useToast, Toast,
} from "../component/ui";
import { ClipboardList, CheckCircle2, Clock, Package, MapPin, MoreVertical, Download, UserPlus } from "lucide-react";

const STATUS_TONE = { COMPLETED: "gray", ACTIVE: "blue", "IN TRANSIT": "blue", PENDING: "orange", CANCELLED: "red", FLAGGED: "red" };

export default function RequestsMonitoring() {
  const { toast, showToast } = useToast();
  const [activeTab, setActiveTab] = useState("All Requests");
  const [currentPage, setCurrentPage] = useState(1);
  const [menuOpen, setMenuOpen] = useState(null);
  const [assignModal, setAssignModal] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const rowsPerPage = 6;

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

  const usersByUid = useMemo(() => Object.fromEntries(users.map((u) => [u.uid || u.firestoreId, u])), [users]);

  const stats = [
    { icon: ClipboardList, label: "ACTIVE REQUESTS", value: requests.filter((r) => r.status && r.status !== "COMPLETED").length },
    { icon: CheckCircle2, label: "COMPLETED", value: requests.filter((r) => r.status === "COMPLETED").length },
    { icon: Clock, label: "PENDING", value: requests.filter((r) => r.status === "PENDING").length },
    { icon: Package, label: "TOTAL REQUESTS", value: requests.length },
  ];

  const filteredRequests = requests.filter((r) => {
    const s = (r.status || "").toUpperCase();
    if (activeTab === "Active" && (s === "COMPLETED" || s === "CANCELLED")) return false;
    if (activeTab === "Completed" && s !== "COMPLETED") return false;
    if (activeTab === "Cancelled" && s !== "CANCELLED") return false;
    if (search) {
      const buyerName = usersByUid[r.buyerId]?.name || "";
      if (!`${r.itemName || ""} ${buyerName} ${r.location || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    }
    return true;
  });

  const totalPages = Math.ceil(filteredRequests.length / rowsPerPage) || 1;
  const paginatedRequests = filteredRequests.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const handleAssign = async (req, agent) => {
    try {
      await updateDoc(doc(db, "requests", req.firestoreId), { agentId: agent.uid || agent.firestoreId });
      setRequests(requests.map((r) => (r.firestoreId === req.firestoreId ? { ...r, agentId: agent.uid || agent.firestoreId } : r)));
      setAssignModal(null);
      showToast(`Assigned to ${agent.name || "agent"}.`, "success");
    } catch (error) {
      console.log("Error assigning agent:", error);
      showToast("Failed to assign agent.", "error");
    }
  };

  return (
    <Layout title="Requests" search={search} onSearchChange={setSearch} searchPlaceholder="Search requests, buyers, items...">
      <Toast toast={toast} />

      {assignModal && (
        <Modal title="Assign Agent" subtitle={`For ${assignModal.itemName || assignModal.firestoreId}`} onClose={() => setAssignModal(null)}>
          {agents.length === 0 ? (
            <EmptyState title="No agents registered" />
          ) : (
            <div className="flex flex-col gap-1.5">
              {agents.map((agent) => (
                <div key={agent.firestoreId} onClick={() => handleAssign(assignModal, agent)}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-brand-50 cursor-pointer border border-transparent hover:border-brand-100 transition-all">
                  <Avatar name={agent.name} photoURL={agent.photoURL} size={36} />
                  <div><p className="text-sm font-bold text-ink-900">{agent.name || "—"}</p><p className="text-xs text-slate-400">{agent.status || "pending"}</p></div>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {detailModal && (
        <Modal title="Request Details" onClose={() => setDetailModal(null)}>
          <div className="flex flex-col divide-y divide-slate-50">
            {[
              ["Request ID", detailModal.firestoreId],
              ["Buyer", usersByUid[detailModal.buyerId]?.name || "—"],
              ["Item", detailModal.itemName || "—"],
              ["Details", detailModal.details || "—"],
              ["Agent", usersByUid[detailModal.agentId]?.name || "Unassigned"],
              ["Location", detailModal.location || "—"],
              ["Status", detailModal.status || "—"],
              ["Price", detailModal.price ? `PKR ${Number(detailModal.price).toLocaleString()}` : "—"],
            ].map(([label, value], i) => (
              <div key={i} className="flex justify-between py-2.5 text-sm"><span className="text-slate-400">{label}</span><span className="font-semibold text-ink-900 text-right">{value}</span></div>
            ))}
          </div>
        </Modal>
      )}

      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">Requests Monitoring</h1>
          <p className="text-sm text-slate-400 mt-1">Track and manage procurement requests across the network.</p>
        </div>
        <button onClick={() => showToast("Report exported successfully!", "success")}
          className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 bg-white hover:bg-slate-50 cursor-pointer">
          <Download size={15} /> Export Report
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map((s, i) => <StatCard key={i} icon={s.icon} label={s.label} value={s.value.toLocaleString()} tone={i === 0 ? "brand" : "light"} />)}
      </div>

      <SectionCard>
        <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
          <div className="flex gap-2">
            {["All Requests", "Active", "Completed", "Cancelled"].map((tab) => (
              <button key={tab} onClick={() => { setActiveTab(tab); setCurrentPage(1); }}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border-none cursor-pointer ${activeTab === tab ? "text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}
                style={activeTab === tab ? { background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)" } : {}}>
                {tab}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-400">{filteredRequests.length.toLocaleString()} results</span>
        </div>

        {loading ? (
          <LoadingRows label="Loading requests..." />
        ) : paginatedRequests.length === 0 ? (
          <EmptyState icon={Package} title="No requests found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  {["REQUEST", "BUYER", "ITEM", "AGENT", "LOCATION", "STATUS", ""].map((h) => (
                    <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginatedRequests.map((r) => {
                  const buyer = usersByUid[r.buyerId];
                  const agent = usersByUid[r.agentId];
                  return (
                    <tr key={r.firestoreId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 cursor-pointer transition-colors" onClick={() => setDetailModal(r)}>
                      <td className="py-3.5 pr-3 text-sm font-bold text-brand-600">{r.firestoreId.slice(0, 8)}...</td>
                      <td className="py-3.5 pr-3"><div className="flex items-center gap-2"><Avatar name={buyer?.name} photoURL={buyer?.photoURL} size={28} /><span className="text-sm font-semibold text-ink-900">{buyer?.name || "—"}</span></div></td>
                      <td className="py-3.5 pr-3 text-sm font-semibold text-ink-900">{r.itemName || "—"}</td>
                      <td className="py-3.5 pr-3 text-sm">{agent ? <span className="text-slate-700">{agent.name}</span> : <span className="text-slate-400 italic">Unassigned</span>}</td>
                      <td className="py-3.5 pr-3 text-sm text-slate-500"><span className="inline-flex items-center gap-1"><MapPin size={12} />{r.location || "—"}</span></td>
                      <td className="py-3.5 pr-3"><Badge tone={statusTone(r.status, STATUS_TONE)}>{r.status || "—"}</Badge></td>
                      <td className="py-3.5" onClick={(e) => e.stopPropagation()}>
                        {!r.agentId ? (
                          <Button size="sm" onClick={() => setAssignModal(r)}><UserPlus size={13} /> Assign</Button>
                        ) : (
                          <div className="relative">
                            <button onClick={() => setMenuOpen(menuOpen === r.firestoreId ? null : r.firestoreId)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 bg-transparent border-none cursor-pointer"><MoreVertical size={15} /></button>
                            {menuOpen === r.firestoreId && (
                              <div className="absolute right-0 mt-1 w-40 bg-white border border-slate-100 rounded-xl shadow-card z-50 p-1.5">
                                <button onClick={() => { setDetailModal(r); setMenuOpen(null); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-brand-50 hover:text-brand-600 rounded-lg bg-transparent border-none cursor-pointer">View Details</button>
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
          </div>
        )}
        <Pagination page={currentPage} totalPages={totalPages} onChange={setCurrentPage} label={`Page ${currentPage} of ${totalPages}`} />
      </SectionCard>
    </Layout>
  );
}
