import { useState, useEffect } from "react";
import { collection, getDocs, doc, updateDoc, arrayUnion } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { Badge, statusTone, LoadingRows, EmptyState, Avatar, Modal, Button, useToast, Toast } from "../component/ui";
import { Scale, MessageSquare, Send } from "lucide-react";

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export default function ComplaintsDisputes() {
  const { toast, showToast } = useToast();
  const [disputes, setDisputes] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [note, setNote] = useState("");
  const [messageModal, setMessageModal] = useState(false);
  const [evidenceModal, setEvidenceModal] = useState(null);
  const [filterMode, setFilterMode] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [usersSnap, ...collectionSnaps] = await Promise.all([
          getDocs(collection(db, "users")),
          getDocs(collection(db, "disputes")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "complaints")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "complaintDisputes")).catch(() => ({ docs: [] })),
        ]);

        const userList = usersSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() }));
        const disputesList = collectionSnaps
          .flatMap((snap) => snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })))
          .map((item) => ({
            ...item,
            title: item.title || item.subject || item.issue || item.complaintTitle || "Untitled Dispute",
            complaint: item.complaint || item.description || item.details || item.message || item.issue || "No description provided.",
            priority: item.priority || item.level || item.severity || "normal",
            status: item.status || "open",
            createdAt: item.createdAt || item.created_at || item.timestamp || item.date || new Date(),
            buyerId: item.buyerId || item.userId || item.buyer || item.user || item.customerId,
            agentId: item.agentId || item.agent || item.agentUserId || item.assigneeId,
            evidence: Array.isArray(item.evidence) ? item.evidence : (item.evidence ? [item.evidence] : []),
            notes: Array.isArray(item.notes) ? item.notes : [],
          }))
          .filter((item) => item && (item.title || item.complaint || item.buyerId || item.agentId || item.userId));

        setDisputes(disputesList);
        setUsers(userList);
        if (disputesList.length > 0) setSelectedDispute(disputesList[0]);
      } catch (error) {
        console.log("Error fetching disputes:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const nameById = Object.fromEntries(
    users.map((u) => {
      const key = u.uid || u.firestoreId || u.id;
      return [key, u];
    })
  );

  const handleResolve = async () => {
    if (!selectedDispute) return;
    try {
      await updateDoc(doc(db, "disputes", selectedDispute.firestoreId), { status: "resolved" });
      const updated = { ...selectedDispute, status: "resolved" };
      setDisputes(disputes.map((d) => (d.firestoreId === selectedDispute.firestoreId ? updated : d)));
      setSelectedDispute(updated);
      showToast(`Dispute resolved.`, "success");
    } catch (error) {
      showToast("Failed to resolve dispute.", "error");
    }
  };

  const handlePostNote = async () => {
    if (!note.trim() || !selectedDispute) return;
    const newNote = { text: note, by: "Admin", time: new Date().toISOString() };
    try {
      await updateDoc(doc(db, "disputes", selectedDispute.firestoreId), { notes: arrayUnion(newNote) });
      const updated = { ...selectedDispute, notes: [...(selectedDispute.notes || []), newNote] };
      setDisputes(disputes.map((d) => (d.firestoreId === selectedDispute.firestoreId ? updated : d)));
      setSelectedDispute(updated);
      setNote("");
    } catch (error) {
      showToast("Failed to save note.", "error");
    }
  };

  const urgentCount = disputes.filter((d) => (d.priority || "").toUpperCase() === "URGENT").length;
  const filteredDisputes = disputes.filter((d) => {
    if (filterMode === "urgent" && (d.priority || "").toUpperCase() !== "URGENT") return false;
    if (search && !`${d.title || ""} ${d.complaint || ""} ${d.buyerId || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return <Layout title="Disputes"><LoadingRows label="Loading disputes..." /></Layout>;
  if (!selectedDispute) return <Layout title="Disputes"><EmptyState icon={Scale} title="No disputes have been filed yet" /></Layout>;

  const buyer = nameById[selectedDispute.buyerId] || nameById[selectedDispute.userId] || nameById[selectedDispute.buyer] || nameById[selectedDispute.customerId];
  const agent = nameById[selectedDispute.agentId] || nameById[selectedDispute.agent] || nameById[selectedDispute.assigneeId] || nameById[selectedDispute.agentUserId];
  const evidence = Array.isArray(selectedDispute.evidence) ? selectedDispute.evidence : (selectedDispute.evidence ? [selectedDispute.evidence] : []);
  const notes = Array.isArray(selectedDispute.notes) ? selectedDispute.notes : [];
  const isResolved = (selectedDispute.status || "").toLowerCase() === "resolved";

  return (
    <Layout title="Complaints" search={search} onSearchChange={setSearch} searchPlaceholder="Search disputes...">
      <Toast toast={toast} />

      {evidenceModal && (
        <Modal title="Evidence Preview" onClose={() => setEvidenceModal(null)} maxWidth="max-w-2xl">
          <img src={evidenceModal} className="w-full rounded-2xl object-contain max-h-96" alt="evidence" />
        </Modal>
      )}

      {messageModal && (
        <Modal title="Message Users" onClose={() => setMessageModal(false)}>
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase block mb-2">To</label>
              <div className="flex gap-2 flex-wrap">
                {buyer && <div className="px-3 py-2 bg-brand-50 rounded-lg text-sm text-brand-700 font-semibold">{buyer.name} (Buyer)</div>}
                {agent && <div className="px-3 py-2 bg-brand-50 rounded-lg text-sm text-brand-700 font-semibold">{agent.name} (Agent)</div>}
              </div>
            </div>
            <textarea placeholder="Type your message here..." className="w-full h-28 px-4 py-3 border border-slate-200 rounded-xl text-sm outline-none resize-none focus:border-brand-400 focus:ring-4 focus:ring-brand-50 bg-slate-50 focus:bg-white" />
            <Button onClick={() => setMessageModal(false)}><Send size={14} /> Send Message</Button>
          </div>
        </Modal>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Complaints & Disputes</h1>
        <p className="text-sm text-slate-400 mt-1">Mediate and resolve conflicts between buyers and agents.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5">
        <div className="bg-white rounded-2.5xl border border-slate-100 shadow-soft flex flex-col overflow-hidden lg:max-h-[calc(100vh-180px)]">
          <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink-900">Active Disputes</h2>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setFilterMode(filterMode === "urgent" ? "all" : "urgent")}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-full cursor-pointer transition-all border-none ${filterMode === "urgent" ? "bg-rose-500 text-white" : "bg-rose-50 text-rose-600 hover:bg-rose-100"}`}>
                {urgentCount} Urgent
              </button>
              <button onClick={() => setFilterMode("all")}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-full cursor-pointer transition-all border-none ${filterMode === "all" ? "bg-slate-700 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
                {disputes.length} Total
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
            {filteredDisputes.map((d) => {
              const dBuyerId = d.buyerId || d.userId || d.buyer || d.customerId;
              const dBuyer = nameById[dBuyerId];
              const active = selectedDispute?.firestoreId === d.firestoreId;
              return (
                <div key={d.firestoreId} onClick={() => { setSelectedDispute(d); setNote(""); }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-soft ${active ? "border-brand-300 bg-brand-50" : "border-slate-100 bg-white hover:border-brand-100"}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-brand-600">{d.firestoreId.slice(0, 8)}...</span>
                    <span className={`text-[10px] font-bold ${(d.priority || "").toUpperCase() === "URGENT" ? "text-rose-500" : "text-amber-600"}`}>{d.priority || "—"}</span>
                  </div>
                  <p className="text-sm font-bold text-ink-900 mb-1">{d.title || "Untitled Dispute"}</p>
                  <p className="text-xs text-slate-500">{dBuyer ? `Filed by ${dBuyer.name}` : ""}</p>
                  {(d.status || "").toLowerCase() === "resolved" && <span className="mt-2 inline-block text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Resolved</span>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <Badge tone={(selectedDispute.priority || "").toUpperCase() === "URGENT" ? "red" : "orange"}>{selectedDispute.priority || "—"}</Badge>
                <h2 className="text-lg font-extrabold text-ink-900">Dispute {selectedDispute.firestoreId?.slice(0, 10) || "#"}...</h2>
              </div>
              <div className="flex items-center gap-2.5">
                <Button variant="outline" size="sm" onClick={() => setMessageModal(true)}><MessageSquare size={13} /> Message Users</Button>
                {!isResolved ? <Button size="sm" onClick={handleResolve}>Resolve</Button> : <Badge tone="green">Resolved</Badge>}
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-2">Opened on {formatDate(selectedDispute.createdAt || selectedDispute.timestamp || selectedDispute.created_at)}</p>
            <div className="flex items-center gap-8 mt-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-3"><Avatar name={buyer?.name} photoURL={buyer?.photoURL} size={44} /><div><p className="text-xs text-slate-400">Buyer</p><p className="text-sm font-bold text-ink-900">{buyer?.name || "—"}</p></div></div>
              <div className="flex items-center gap-3"><Avatar name={agent?.name} photoURL={agent?.photoURL} size={44} /><div><p className="text-xs text-slate-400">Agent</p><p className="text-sm font-bold text-ink-900">{agent?.name || "—"}</p></div></div>
            </div>
          </div>

          <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
            <p className="text-[11px] font-bold text-slate-400 tracking-wide mb-3">COMPLAINT DESCRIPTION</p>
            <p className="text-sm text-slate-700 leading-relaxed">{selectedDispute.complaint || selectedDispute.description || "No description provided."}</p>
          </div>

          {evidence.length > 0 && (
            <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] font-bold text-slate-400 tracking-wide">EVIDENCE</p>
                <span className="text-xs text-slate-400">{evidence.length} Files</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {evidence.map((img, i) => (
                  <div key={i} onClick={() => setEvidenceModal(img)} className="h-28 rounded-xl overflow-hidden border border-slate-200 cursor-pointer hover:shadow-soft hover:border-brand-300 transition-all">
                    <img src={img} className="w-full h-full object-cover" alt={`evidence-${i}`} />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
            <p className="text-[11px] font-bold text-slate-400 tracking-wide mb-4">INTERNAL NOTES</p>
            <div className="flex flex-col gap-3 mb-4">
              {notes.map((n, i) => (
                <div key={i} className="bg-slate-50 rounded-xl p-3.5">
                  <p className="text-sm text-slate-700">{n.text}</p>
                  <p className="text-xs text-slate-400 mt-1">{n.by} · {formatDate(n.time)}</p>
                </div>
              ))}
              {notes.length === 0 && <p className="text-sm text-slate-400 italic">No notes yet.</p>}
            </div>
            <div className="flex gap-3">
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add note..." onKeyDown={(e) => e.key === "Enter" && handlePostNote()}
                className="flex-1 px-4 py-2.75 border border-slate-200 rounded-xl text-sm outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-50 bg-slate-50 focus:bg-white" />
              <Button variant="ghost" onClick={handlePostNote}>Post</Button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
