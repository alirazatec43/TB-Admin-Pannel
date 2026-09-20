import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { RefreshCcw, Check, X } from "lucide-react";

const STATUS_TONE = { APPROVED: "green", PENDING: "orange", REJECTED: "red" };

export default function RefundRequests() {
  const { toast, showToast } = useToast();
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "refundRequests"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setRefunds(snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleApprove = async (r) => {
    if (processingId === r.firestoreId) return;
    if (!window.confirm("Approve this refund? Buyer wallet will be credited.")) return;

    setProcessingId(r.firestoreId);
    try {
      // Cloud Function will handle balance adjustment from pendingWithdrawal back to balance
      await updateDoc(doc(db, "refundRequests", r.firestoreId), { 
        status: "APPROVED",
        processedAt: Date.now()
      });
      showToast("Refund approved successfully.", "success");
    } catch (e) { showToast("Failed to approve.", "error"); }
    setProcessingId(null);
  };

  const handleReject = async (r) => {
    if (processingId === r.firestoreId) return;
    const reason = window.prompt("Reason for rejection:");
    if (!reason) return;

    setProcessingId(r.firestoreId);
    try {
      await updateDoc(doc(db, "refundRequests", r.firestoreId), { 
        status: "REJECTED",
        rejectionReason: reason,
        processedAt: Date.now()
      });
      showToast("Refund rejected.", "error");
    } catch (e) { showToast("Failed to reject.", "error"); }
    setProcessingId(null);
  };

  return (
    <Layout title="Refunds">
      <Toast toast={toast} />
      {detailModal && (
        <Modal title="Refund Account Info" onClose={() => setDetailModal(null)}>
          <div className="space-y-3 text-sm p-2">
             <div className="flex justify-between border-b pb-2"><span>User:</span><span className="font-bold">{detailModal.userName}</span></div>
             <div className="flex justify-between border-b pb-2"><span>Account Title:</span><span className="font-bold">{detailModal.accountTitle}</span></div>
             <div className="flex justify-between border-b pb-2"><span>Account Number:</span><span className="font-bold text-blue-600">{detailModal.accountNumber}</span></div>
             <div className="flex justify-between"><span>Amount:</span><span className="font-bold text-red-600">Rs {Number(detailModal.amount).toLocaleString()}</span></div>
          </div>
        </Modal>
      )}
      <SectionCard title="Refund Claims">
        {loading ? <LoadingRows /> : refunds.length === 0 ? <EmptyState icon={RefreshCcw} title="No refunds" /> : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                <th className="pb-3">USER</th><th className="pb-3">AMOUNT</th><th className="pb-3">STATUS</th><th className="pb-3">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {refunds.map((r) => (
                <tr key={r.firestoreId} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="py-4 text-sm font-semibold">{r.userName}</td>
                  <td className="py-4 text-sm font-bold">Rs {Number(r.amount).toLocaleString()}</td>
                  <td className="py-4"><Badge tone={statusTone(r.status?.toUpperCase() || "PENDING", STATUS_TONE)}>{r.status || "PENDING"}</Badge></td>
                  <td className="py-4">
                    {r.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(r)} disabled={processingId === r.firestoreId}><Check size={14}/> Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(r)} disabled={processingId === r.firestoreId}><X size={14}/> Reject</Button>
                        <Button size="sm" variant="outline" onClick={() => setDetailModal(r)}>Details</Button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">Processed</span>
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