import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, increment, addDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { RefreshCcw, Check, X } from "lucide-react";

const STATUS_TONE = { APPROVED: "green", PENDING: "orange", REJECTED: "red" };

const normalizeMoney = (value) => {
  const cleaned = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(cleaned) ? cleaned : 0;
};

const formatMoney = (value) => `Rs ${normalizeMoney(value).toLocaleString()}`;

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = typeof timestamp === "number" ? new Date(timestamp) : timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

export default function RefundRequests() {
  const { toast, showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [filterOpen, setFilterOpen] = useState(false);
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "refundRequests"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setRefunds(snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const normalizeStatus = (value) => String(value || "PENDING").toUpperCase();
  const filteredRefunds = refunds.filter((r) => statusFilter === "All" || normalizeStatus(r.status) === statusFilter);

  const handleApprove = async (r) => {
    if (processingId === r.firestoreId) return;
    setProcessingId(r.firestoreId);

    try {
      const docRef = doc(db, "refundRequests", r.firestoreId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists() || String(docSnap.data().status || "").toUpperCase() !== "PENDING") {
        showToast("Request already processed.", "error");
        setProcessingId(null);
        return;
      }

      const amountValue = normalizeMoney(r.amount);

      // 1. Lock status to APPROVED first
      await updateDoc(docRef, { status: "APPROVED" });

      // 2. Refund / Add amount back to user's wallet balance safely
      await updateDoc(doc(db, "users", r.userId), { balance: increment(amountValue) });

      // 3. Add transaction record
      await addDoc(collection(db, "users", r.userId, "transactions"), {
        title: "Refund Approved",
        amount: `+PKR ${amountValue.toLocaleString()}`,
        status: "RELEASED",
        timestamp: serverTimestamp(),
      });

      // 4. Send notification
      await addDoc(collection(db, "notifications"), {
        title: "Refund Approved",
        body: `Your refund request of ${formatMoney(amountValue)} has been approved and added to your wallet.`,
        userId: r.userId,
        timestamp: Date.now(),
        read: false,
      });

      showToast(`Refund approved and credited to ${r.userName || "user"}.`, "success");
    } catch (error) {
      showToast("Failed to approve refund.", "error");
    }
    setProcessingId(null);
  };

  const handleReject = async (r) => {
    if (processingId === r.firestoreId) return;
    setProcessingId(r.firestoreId);

    try {
      const docRef = doc(db, "refundRequests", r.firestoreId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists() || String(docSnap.data().status || "").toUpperCase() !== "PENDING") {
        showToast("Request already processed.", "error");
        setProcessingId(null);
        return;
      }

      const amountValue = normalizeMoney(r.amount);

      await updateDoc(docRef, { status: "REJECTED" });

      await addDoc(collection(db, "notifications"), {
        title: "Refund Rejected",
        body: `Your refund request of ${formatMoney(amountValue)} was rejected by admin.`,
        userId: r.userId,
        timestamp: Date.now(),
        read: false,
      });

      showToast("Refund request rejected.", "error");
    } catch (error) {
      showToast("Failed to reject refund.", "error");
    }
    setProcessingId(null);
  };

  return (
    <Layout title="Refund Requests">
      <Toast toast={toast} />

      {detailModal && (
        <Modal title="Refund Details" onClose={() => setDetailModal(null)}>
          <div className="flex flex-col divide-y divide-slate-50">
            {[
              ["User", detailModal.userName],
              ["Amount", formatMoney(detailModal.amount || 0)],
              ["Method", detailModal.method],
              ["Account Title", detailModal.accountTitle],
              ["Account Number", detailModal.accountNumber],
              ["Status", detailModal.status],
            ].map(([label, value], i) => (
              <div key={i} className="flex justify-between py-2.5 text-sm"><span className="text-slate-400">{label}</span><span className="font-semibold text-ink-900">{value || "—"}</span></div>
            ))}
          </div>
        </Modal>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Refund Requests</h1>
        <p className="text-sm text-slate-400 mt-1">Review user refund claims and credit their wallets.</p>
      </div>

      <SectionCard
        actions={
          <div className="relative">
            <button onClick={(e) => { e.stopPropagation(); setFilterOpen(!filterOpen); }} className="flex items-center gap-2 px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 bg-white hover:bg-slate-50 cursor-pointer">
              Filter: {statusFilter}
            </button>
            {filterOpen && (
              <div className="absolute right-0 mt-2 w-40 bg-white border border-slate-100 rounded-xl shadow-card z-50 p-1.5">
                {["All", "PENDING", "APPROVED", "REJECTED"].map((f) => (
                  <button key={f} onClick={() => { setStatusFilter(f); setFilterOpen(false); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-brand-50 hover:text-brand-600 rounded-lg bg-transparent border-none cursor-pointer">{f}</button>
                ))}
              </div>
            )}
          </div>
        }
      >
        <p className="text-xs text-slate-400 mb-4">{filteredRefunds.length} requests</p>
        {loading ? (
          <LoadingRows />
        ) : filteredRefunds.length === 0 ? (
          <EmptyState icon={RefreshCcw} title="No refund requests found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  {["USER", "AMOUNT", "METHOD", "DATE", "STATUS", "ACTION"].map((h) => <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-2">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {filteredRefunds.map((r) => (
                  <tr key={r.firestoreId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 cursor-pointer transition-colors" onClick={() => setDetailModal(r)}>
                    <td className="py-3.5 pr-2 text-sm font-semibold text-slate-700">{r.userName || "—"}</td>
                    <td className="py-3.5 pr-2 text-sm font-bold text-ink-900">{formatMoney(r.amount || 0)}</td>
                    <td className="py-3.5 pr-2 text-sm text-slate-600">{r.method || "—"}</td>
                    <td className="py-3.5 pr-2 text-sm text-slate-500">{formatDate(r.timestamp)}</td>
                    <td className="py-3.5 pr-2"><Badge tone={statusTone(normalizeStatus(r.status), STATUS_TONE)}>{normalizeStatus(r.status)}</Badge></td>
                    <td className="py-3.5" onClick={(e) => e.stopPropagation()}>
                      {normalizeStatus(r.status) === "PENDING" ? (
                        <div className="flex gap-2">
                          <Button size="sm" variant="success" disabled={processingId === r.firestoreId} onClick={() => handleApprove(r)}><Check size={13} /> Approve</Button>
                          <Button size="sm" variant="danger" disabled={processingId === r.firestoreId} onClick={() => handleReject(r)}><X size={13} /> Reject</Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </Layout>
  );
}