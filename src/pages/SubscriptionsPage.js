import { useState, useEffect } from "react";
import { collection, query, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { CreditCard, Check, X } from "lucide-react";

const STATUS_TONE = { APPROVED: "green", PENDING: "orange", REJECTED: "red" };

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = typeof timestamp === "number" ? new Date(timestamp) : timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

export default function SubscriptionsPage() {
  const { toast, showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiptModal, setReceiptModal] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    if (!db) {
      console.error("Firestore instance not found!");
      setLoading(false);
      return;
    }
    const q = query(collection(db, "subscriptionRequests"));
    const unsub = onSnapshot(q, (snap) => {
      setRequests(snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const normalizeStatus = (value) => String(value || "PENDING").toUpperCase();
  const filteredRequests = requests.filter((r) => statusFilter === "All" || normalizeStatus(r.status) === statusFilter);

  const handleApprove = async (req) => {
    if (processingId === req.firestoreId) return;
    if (!window.confirm(`Are you sure you want to approve ${req.planType} subscription for ${req.userName || "this user"}?`)) return;

    setProcessingId(req.firestoreId);
    try {
      await updateDoc(doc(db, "subscriptionRequests", req.firestoreId), { 
        status: "APPROVED",
        processedAt: Date.now()
      });
      showToast("Subscription approved successfully!", "success");
    } catch (error) {
      showToast("Failed to approve.", "error");
    }
    setProcessingId(null);
  };

  const handleReject = async (req) => {
    if (processingId === req.firestoreId) return;
    const reason = window.prompt("Reason for rejection:");
    if (reason === null) return;

    setProcessingId(req.firestoreId);
    try {
      await updateDoc(doc(db, "subscriptionRequests", req.firestoreId), { 
        status: "REJECTED",
        rejectionReason: reason || "Invalid Payment Details",
        processedAt: Date.now()
      });
      showToast("Subscription rejected.", "error");
    } catch (error) {
      showToast("Failed to reject.", "error");
    }
    setProcessingId(null);
  };

  return (
    <Layout title="Subscriptions">
      <Toast toast={toast} />
      
      {/* Real-time Inline Receipt Pop-up Modal */}
      {receiptModal && (
        <Modal title="Subscription Payment Receipt" onClose={() => setReceiptModal(null)}>
          <div className="flex justify-between text-sm mb-3">
            <span className="text-slate-400">User</span>
            <span className="font-semibold text-ink-900">{receiptModal.userName || 'Unknown'}</span>
          </div>
          <div className="flex justify-between text-sm mb-3">
            <span className="text-slate-400">Plan Type</span>
            <span className="font-semibold text-indigo-600 uppercase">{receiptModal.planType}</span>
          </div>
          <div className="flex justify-between text-sm mb-4">
            <span className="text-slate-400">Amount</span>
            <span className="font-semibold text-ink-900">PKR {Number(receiptModal.amount).toLocaleString()}</span>
          </div>
          {receiptModal.receiptUrl ? (
            <img src={receiptModal.receiptUrl} alt="Receipt" className="w-full rounded-xl border border-slate-200" />
          ) : (
            <div className="text-center py-6 text-slate-400 italic text-sm border border-dashed rounded-xl">No receipt image uploaded</div>
          )}
        </Modal>
      )}

      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Subscription Requests</h1>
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
        {loading ? (
          <LoadingRows />
        ) : filteredRequests.length === 0 ? (
          <EmptyState icon={CreditCard} title="No subscription requests found" />
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                <th className="pb-3">USER</th>
                <th className="pb-3">PLAN / AMOUNT</th>
                <th className="pb-3">DATE</th>
                <th className="pb-3">STATUS</th>
                <th className="pb-3">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.map((req) => (
                <tr key={req.firestoreId} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="py-4 text-sm font-semibold">{req.userName || 'Unknown'}</td>
                  <td className="py-4 text-sm font-bold">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-indigo-50 text-indigo-600 font-bold uppercase mr-2">
                      {req.planType}
                    </span>
                    PKR {Number(req.amount).toLocaleString()}
                  </td>
                  <td className="py-4 text-xs text-slate-500">{formatDate(req.timestamp)}</td>
                  <td className="py-4">
                    <Badge tone={statusTone(normalizeStatus(req.status), STATUS_TONE)}>
                      {normalizeStatus(req.status)}
                    </Badge>
                  </td>
                  <td className="py-4">
                    {normalizeStatus(req.status) === "PENDING" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(req)} disabled={processingId === req.firestoreId}>
                          <Check size={14}/> Approve
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(req)} disabled={processingId === req.firestoreId}>
                          <X size={14}/> Reject
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setReceiptModal(req)}>
                          Receipt
                        </Button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Processed {req.processedAt && <span>on {formatDate(req.processedAt)}</span>}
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