import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, increment, addDoc, getDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { ArrowUpFromLine, Check, X } from "lucide-react";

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

export default function WithdrawalRequests() {
  const { toast, showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [filterOpen, setFilterOpen] = useState(false);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "withdrawalRequests"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setWithdrawals(snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const normalizeStatus = (value) => String(value || "PENDING").toUpperCase();
  const filteredWithdrawals = withdrawals.filter((w) => statusFilter === "All" || normalizeStatus(w.status) === statusFilter);

  const handleApprove = async (w) => {
    if (processingId === w.firestoreId) return;
    setProcessingId(w.firestoreId);

    try {
      const docRef = doc(db, "withdrawalRequests", w.firestoreId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists() || String(docSnap.data().status || "").toUpperCase() !== "PENDING") {
        showToast("Request already processed.", "error");
        setProcessingId(null);
        return;
      }

      const amountValue = normalizeMoney(w.amount);

      // 1. Lock the status first to avoid concurrent double execution
      await updateDoc(docRef, { status: "APPROVED" });

      // 2. Deduct from user balance safely once
      await updateDoc(doc(db, "users", w.userId), { balance: increment(-amountValue) });

      // 3. Add transaction and notification records
      await addDoc(collection(db, "users", w.userId, "transactions"), {
        title: "Withdrawal Approved",
        amount: `-PKR ${amountValue.toLocaleString()}`,
        status: "RELEASED",
        timestamp: new Date(),
      });

      await addDoc(collection(db, "notifications"), {
        title: "Withdrawal Approved",
        body: `${formatMoney(amountValue)} has been approved and deducted from your wallet.`,
        userId: w.userId,
        route: "/withdrawal-requests",
        timestamp: Date.now(),
        read: false,
      });

      showToast(`Marked as approved for ${w.userName || "user"}.`, "success");
    } catch (error) {
      showToast("Failed to approve withdrawal.", "error");
    }
    setProcessingId(null);
  };

  const handleReject = async (w) => {
    if (processingId === w.firestoreId) return;
    setProcessingId(w.firestoreId);

    try {
      const docRef = doc(db, "withdrawalRequests", w.firestoreId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists() || String(docSnap.data().status || "").toUpperCase() !== "PENDING") {
        showToast("Request already processed.", "error");
        setProcessingId(null);
        return;
      }

      const amountValue = normalizeMoney(w.amount);

      // 1. Lock status to rejected
      await updateDoc(docRef, { status: "REJECTED" });

      // 2. Refund balance back to user
      await updateDoc(doc(db, "users", w.userId), { balance: increment(amountValue) });

      // 3. Transaction & notification
      await addDoc(collection(db, "users", w.userId, "transactions"), {
        title: "Withdrawal Rejected (Refunded)", 
        amount: `+PKR ${amountValue.toLocaleString()}`, 
        status: "RELEASED", 
        timestamp: new Date(),
      });

      await addDoc(collection(db, "notifications"), {
        title: "Withdrawal Rejected",
        body: `Your withdrawal request of ${formatMoney(amountValue)} was rejected and refunded to your wallet.`,
        userId: w.userId,
        route: "/withdrawal-requests",
        timestamp: Date.now(),
        read: false,
      });

      showToast("Withdrawal rejected and refunded.", "error");
    } catch (error) {
      showToast("Failed to reject.", "error");
    }
    setProcessingId(null);
  };

  return (
    <Layout title="Withdrawals">
      <Toast toast={toast} />

      {detailModal && (
        <Modal title="Withdrawal Details" onClose={() => setDetailModal(null)}>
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
        <h1 className="text-2xl font-extrabold text-ink-900">Withdrawal Requests</h1>
        <p className="text-sm text-slate-400 mt-1">Process agent payouts to their bank/Easypaisa accounts.</p>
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
        <p className="text-xs text-slate-400 mb-4">{filteredWithdrawals.length} requests</p>
        {loading ? (
          <LoadingRows />
        ) : filteredWithdrawals.length === 0 ? (
          <EmptyState icon={ArrowUpFromLine} title="No withdrawal requests found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  {["AGENT", "AMOUNT", "METHOD", "DATE", "STATUS", "ACTION"].map((h) => <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-2">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {filteredWithdrawals.map((w) => (
                  <tr key={w.firestoreId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 cursor-pointer transition-colors" onClick={() => setDetailModal(w)}>
                    <td className="py-3.5 pr-2 text-sm font-semibold text-slate-700">{w.userName || "—"}</td>
                    <td className="py-3.5 pr-2 text-sm font-bold text-ink-900">{formatMoney(w.amount || 0)}</td>
                    <td className="py-3.5 pr-2 text-sm text-slate-600">{w.method || "—"}</td>
                    <td className="py-3.5 pr-2 text-sm text-slate-500">{formatDate(w.timestamp)}</td>
                    <td className="py-3.5 pr-2"><Badge tone={statusTone(normalizeStatus(w.status), STATUS_TONE)}>{normalizeStatus(w.status)}</Badge></td>
                    <td className="py-3.5" onClick={(e) => e.stopPropagation()}>
                      {normalizeStatus(w.status) === "PENDING" ? (
                        <div className="flex gap-2">
                          <Button size="sm" variant="success" disabled={processingId === w.firestoreId} onClick={() => handleApprove(w)}><Check size={13} /> Mark as Approved</Button>
                          <Button size="sm" variant="danger" disabled={processingId === w.firestoreId} onClick={() => handleReject(w)}><X size={13} /> Reject</Button>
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