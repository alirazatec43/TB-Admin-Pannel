import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Modal, Button, useToast, Toast } from "../component/ui";
import { ArrowUpFromLine, Check, X } from "lucide-react";

const STATUS_TONE = { APPROVED: "green", PENDING: "orange", REJECTED: "red" };

export default function WithdrawalRequests() {
  const { toast, showToast } = useToast();
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    const q = query(collection(db, "withdrawalRequests"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setWithdrawals(snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleApprove = async (w) => {
    if (processingId === w.firestoreId) return;
    if (!window.confirm(`Mark Rs ${w.amount} as PAID to ${w.accountTitle}?`)) return;

    setProcessingId(w.firestoreId);
    try {
      // Cloud Function handles pendingWithdrawal deduction and Notification
      await updateDoc(doc(db, "withdrawalRequests", w.firestoreId), { 
        status: "APPROVED",
        processedAt: Date.now()
      });
      showToast("Withdrawal marked as PAID.", "success");
    } catch (e) { showToast("Error approving.", "error"); }
    setProcessingId(null);
  };

  const handleReject = async (w) => {
    if (processingId === w.firestoreId) return;
    const reason = window.prompt("Reason for rejection (this will be shown to the Agent):");
    if (!reason) return;

    setProcessingId(w.firestoreId);
    try {
      await updateDoc(doc(db, "withdrawalRequests", w.firestoreId), { 
        status: "REJECTED",
        rejectionReason: reason,
        processedAt: Date.now()
      });
      showToast("Withdrawal rejected and Agent notified.", "error");
    } catch (e) { showToast("Error rejecting.", "error"); }
    setProcessingId(null);
  };

  return (
    <Layout title="Withdrawals">
      <Toast toast={toast} />
      {detailModal && (
        <Modal title="Agent Account Details" onClose={() => setDetailModal(null)}>
          <div className="space-y-4 text-sm p-2">
             <div className="flex justify-between border-b pb-2"><span>Agent Name:</span><span className="font-bold">{detailModal.userName}</span></div>
             <div className="flex justify-between border-b pb-2"><span>Payment Method:</span><span className="font-bold uppercase text-blue-600">{detailModal.method}</span></div>
             <div className="flex justify-between border-b pb-2"><span>Account Title:</span><span className="font-bold text-ink-900">{detailModal.accountTitle}</span></div>
             <div className="flex justify-between border-b pb-2"><span>Account Number:</span><span className="font-bold text-lg text-ink-900">{detailModal.accountNumber}</span></div>
             <div className="flex justify-between"><span>Amount to Pay:</span><span className="font-bold text-green-600 text-lg">Rs {Number(detailModal.amount).toLocaleString()}</span></div>
          </div>
        </Modal>
      )}
      <SectionCard title="Withdrawal Payouts">
        {loading ? <LoadingRows /> : withdrawals.length === 0 ? <EmptyState icon={ArrowUpFromLine} title="No withdrawals" /> : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                <th className="pb-3">AGENT</th><th className="pb-3">AMOUNT</th><th className="pb-3">METHOD</th><th className="pb-3">STATUS</th><th className="pb-3">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {withdrawals.map((w) => (
                <tr key={w.firestoreId} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="py-4 text-sm font-semibold">{w.userName}</td>
                  <td className="py-4 text-sm font-bold">Rs {Number(w.amount).toLocaleString()}</td>
                  <td className="py-4 text-sm text-slate-600">{w.method}</td>
                  <td className="py-4"><Badge tone={statusTone(w.status?.toUpperCase() || "PENDING", STATUS_TONE)}>{w.status || "PENDING"}</Badge></td>
                  <td className="py-4">
                    {w.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(w)} disabled={processingId === w.firestoreId}><Check size={14}/> Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(w)} disabled={processingId === w.firestoreId}><X size={14}/> Reject</Button>
                        <Button size="sm" variant="outline" onClick={() => setDetailModal(w)}>Details</Button>
                      </div>
                    ) : (
                      <div className="flex flex-col text-xs text-slate-400">
                        <span>Processed</span>
                        {w.status === "REJECTED" && <span className="text-red-400 truncate w-32">{w.rejectionReason}</span>}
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