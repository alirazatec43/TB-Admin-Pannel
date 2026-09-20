import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, getDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { ArrowDownToLine, Check, X } from "lucide-react";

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
    if (processingId === dep.firestoreId) return;
    if (!window.confirm("Are you sure you want to approve this deposit?")) return;

    setProcessingId(dep.firestoreId);
    try {
      const docRef = doc(db, "depositRequests", dep.firestoreId);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists() || normalizeStatus(docSnap.data().status) !== "PENDING") {
        showToast("Already processed or not found.", "error");
        setProcessingId(null);
        return;
      }
      // Cloud Function handles balance transfer and setting Request to IN PROGRESS
      await updateDoc(docRef, { 
        status: "APPROVED",
        processedAt: Date.now()
      });
      showToast("Deposit approved! System is updating balance.", "success");
    } catch (error) {
      showToast("Failed to approve.", "error");
    }
    setProcessingId(null);
  };

  const handleReject = async (dep) => {
    if (processingId === dep.firestoreId) return;
    const reason = window.prompt("Reason for rejection:");
    if (reason === null) return;

    setProcessingId(dep.firestoreId);
    try {
      await updateDoc(doc(db, "depositRequests", dep.firestoreId), { 
        status: "REJECTED",
        rejectionReason: reason || "Invalid Payment Details",
        processedAt: Date.now()
      });
      showToast("Deposit rejected.", "error");
    } catch (error) {
      showToast("Failed to reject.", "error");
    }
    setProcessingId(null);
  };

  return (
    <Layout title="Deposits">
      <Toast toast={toast} />
      {receiptModal && (
        <Modal title="Payment Receipt" onClose={() => setReceiptModal(null)}>
          <div className="flex justify-between text-sm mb-3"><span className="text-slate-400">User</span><span className="font-semibold text-ink-900">{receiptModal.userName}</span></div>
          <div className="flex justify-between text-sm mb-4"><span className="text-slate-400">Amount</span><span className="font-semibold text-ink-900">Rs {Number(receiptModal.amount).toLocaleString()}</span></div>
          <img src={receiptModal.receiptUrl} alt="Receipt" className="w-full rounded-xl border border-slate-200" />
        </Modal>
      )}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Deposit Requests</h1>
        <select 
          value={statusFilter} 
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg text-xs font-bold bg-white outline-none"
        >
          <option value="All">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>
      <SectionCard>
        {loading ? <LoadingRows /> : filteredDeposits.length === 0 ? <EmptyState icon={ArrowDownToLine} title="No deposits found" /> : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                <th className="pb-3">USER</th><th className="pb-3">AMOUNT</th><th className="pb-3">DATE</th><th className="pb-3">STATUS</th><th className="pb-3">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredDeposits.map((dep) => (
                <tr key={dep.firestoreId} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="py-4 text-sm font-semibold">{dep.userName}</td>
                  <td className="py-4 text-sm font-bold">Rs {Number(dep.amount).toLocaleString()}</td>
                  <td className="py-4 text-xs text-slate-500">{formatDate(dep.timestamp)}</td>
                  <td className="py-4"><Badge tone={statusTone(normalizeStatus(dep.status), STATUS_TONE)}>{normalizeStatus(dep.status)}</Badge></td>
                  <td className="py-4">
                    {normalizeStatus(dep.status) === "PENDING" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(dep)} disabled={processingId === dep.firestoreId}><Check size={14}/> Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(dep)} disabled={processingId === dep.firestoreId}><X size={14}/> Reject</Button>
                        <Button size="sm" variant="outline" onClick={() => setReceiptModal(dep)}>Receipt</Button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Processed {dep.processedAt && <span>on {formatDate(dep.processedAt)}</span>}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>
    </Layout>
  );
}
