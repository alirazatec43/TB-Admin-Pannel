import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, increment, addDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { ArrowDownToLine, Check, X, Receipt } from "lucide-react";

const STATUS_TONE = { APPROVED: "green", PENDING: "orange", REJECTED: "red" };

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = typeof timestamp === "number" ? new Date(timestamp) : timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

export default function DepositRequests() {
  const { toast, showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [filterOpen, setFilterOpen] = useState(false);
  const [deposits, setDeposits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiptModal, setReceiptModal] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "depositRequests"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setDeposits(snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const normalizeStatus = (value) => String(value || "PENDING").toUpperCase();
  const filteredDeposits = deposits.filter((d) => statusFilter === "All" || normalizeStatus(d.status) === statusFilter);

  const handleApprove = async (dep) => {
    if (!dep.userId || !dep.amount) return;
    if (processingId === dep.firestoreId) return; // Prevent double click
    setProcessingId(dep.firestoreId);

    try {
      // Fetch fresh document state from Firestore to prevent double execution if clicked concurrently
      const docRef = doc(db, "depositRequests", dep.firestoreId);
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) {
        showToast("Deposit request no longer exists.", "error");
        setProcessingId(null);
        return;
      }

      const currentStatus = String(docSnap.data().status || "PENDING").toUpperCase();
      if (currentStatus !== "PENDING") {
        showToast("This deposit has already been processed.", "error");
        setProcessingId(null);
        return;
      }

      const numericAmount = Number(dep.amount);

      // 1. Update status to APPROVED *first* to lock it out
      await updateDoc(docRef, { status: "APPROVED" });

      // 2. Increment user balance safely once
      await updateDoc(doc(db, "users", dep.userId), { balance: increment(numericAmount) });

      // 3. Add transaction record
      await addDoc(collection(db, "users", dep.userId, "transactions"), {
        title: "Wallet Top-up (Verified)", 
        amount: `+PKR ${numericAmount.toLocaleString()}`, 
        status: "RELEASED", 
        timestamp: serverTimestamp(),
      });

      // 4. Send single notification
      await addDoc(collection(db, "notifications"), {
        title: "Deposit Approved", 
        body: `Rs ${numericAmount.toLocaleString()} has been added to your wallet.`, 
        userId: dep.userId, 
        timestamp: Date.now(), 
        read: false,
      });

      showToast(`Rs ${numericAmount.toLocaleString()} credited to ${dep.userName || "user"}!`, "success");
    } catch (error) {
      console.error(error);
      showToast("Failed to approve deposit.", "error");
    }
    setProcessingId(null);
  };

  const handleReject = async (dep) => {
    if (processingId === dep.firestoreId) return;
    setProcessingId(dep.firestoreId);

    try {
      const docRef = doc(db, "depositRequests", dep.firestoreId);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists() || String(docSnap.data().status || "").toUpperCase() !== "PENDING") {
        showToast("Request already processed.", "error");
        setProcessingId(null);
        return;
      }

      await updateDoc(docRef, { status: "REJECTED" });
      await addDoc(collection(db, "notifications"), {
        title: "Deposit Rejected", 
        body: `Your deposit request of Rs ${Number(dep.amount).toLocaleString()} could not be verified. Please contact support.`, 
        userId: dep.userId, 
        timestamp: Date.now(), 
        read: false,
      });
      showToast("Deposit request rejected.", "error");
    } catch (error) {
      showToast("Failed to reject deposit.", "error");
    }
    setProcessingId(null);
  };

  return (
    <Layout title="Deposits">
      <Toast toast={toast} />

      {receiptModal && (
        <Modal title="Payment Receipt" onClose={() => setReceiptModal(null)}>
          <div className="flex justify-between text-sm mb-3"><span className="text-slate-400">Submitted by</span><span className="font-semibold text-ink-900">{receiptModal.userName || "—"}</span></div>
          <div className="flex justify-between text-sm mb-4"><span className="text-slate-400">Claimed Amount</span><span className="font-semibold text-ink-900">Rs {Number(receiptModal.amount || 0).toLocaleString()}</span></div>
          {receiptModal.receiptUrl ? (
            <img
              src={receiptModal.receiptUrl}
              alt="Receipt"
              className="w-full rounded-2xl border border-slate-200"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = "/tbLogo.png";
              }}
            />
          ) : (
            <EmptyState icon={Receipt} title="No receipt image available" />
          )}
        </Modal>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Deposit Requests</h1>
        <p className="text-sm text-slate-400 mt-1">Verify buyer payment receipts and credit their wallets.</p>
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
        <p className="text-xs text-slate-400 mb-4">{filteredDeposits.length} requests</p>
        {loading ? (
          <LoadingRows />
        ) : filteredDeposits.length === 0 ? (
          <EmptyState icon={ArrowDownToLine} title="No deposit requests found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  {["USER", "AMOUNT", "DATE", "STATUS", "RECEIPT", "ACTION"].map((h) => <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-2">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {filteredDeposits.map((dep) => (
                  <tr key={dep.firestoreId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 pr-2 text-sm font-semibold text-slate-700">{dep.userName || "—"}</td>
                    <td className="py-3.5 pr-2 text-sm font-bold text-ink-900">Rs {Number(dep.amount || 0).toLocaleString()}</td>
                    <td className="py-3.5 pr-2 text-sm text-slate-500">{formatDate(dep.timestamp)}</td>
                    <td className="py-3.5 pr-2"><Badge tone={statusTone(normalizeStatus(dep.status), STATUS_TONE)}>{normalizeStatus(dep.status)}</Badge></td>
                    <td className="py-3.5 pr-2">
                      <button onClick={() => setReceiptModal(dep)} className="text-brand-600 text-sm font-bold bg-transparent border-none cursor-pointer hover:underline">View</button>
                    </td>
                    <td className="py-3.5">
                      {normalizeStatus(dep.status) === "PENDING" ? (
                        <div className="flex gap-2">
                          <Button size="sm" variant="success" disabled={processingId === dep.firestoreId} onClick={() => handleApprove(dep)}><Check size={13} /> Approve</Button>
                          <Button size="sm" variant="danger" disabled={processingId === dep.firestoreId} onClick={() => handleReject(dep)}><X size={13} /> Reject</Button>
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