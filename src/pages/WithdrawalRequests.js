import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, getDoc } from "firebase/firestore";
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
    setProcessingId(w.firestoreId);
    try {
      // ONLY update status, Cloud Function handles balance deduction
      await updateDoc(doc(db, "withdrawalRequests", w.firestoreId), { status: "APPROVED" });
      showToast("Withdrawal approved.", "success");
    } catch (e) { showToast("Error approving.", "error"); }
    setProcessingId(null);
  };

  const handleReject = async (w) => {
    if (processingId === w.firestoreId) return;
    setProcessingId(w.firestoreId);
    try {
      await updateDoc(doc(db, "withdrawalRequests", w.firestoreId), { status: "REJECTED" });
      showToast("Withdrawal rejected.", "error");
    } catch (e) { showToast("Error rejecting.", "error"); }
    setProcessingId(null);
  };

  return (
    <Layout title="Withdrawals">
      <Toast toast={toast} />
      {detailModal && (
        <Modal title="Account Info" onClose={() => setDetailModal(null)}>
          <div className="space-y-3 text-sm">
             <div className="flex justify-between"><span>Method:</span><span className="font-bold">{detailModal.method}</span></div>
             <div className="flex justify-between"><span>Title:</span><span className="font-bold">{detailModal.accountTitle}</span></div>
             <div className="flex justify-between"><span>Number:</span><span className="font-bold">{detailModal.accountNumber}</span></div>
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
                <tr key={w.firestoreId} className="border-b border-slate-50 hover:bg-slate-50">
                  <td className="py-4 text-sm font-semibold">{w.userName}</td>
                  <td className="py-4 text-sm font-bold">Rs {Number(w.amount).toLocaleString()}</td>
                  <td className="py-4 text-sm text-slate-600">{w.method}</td>
                  <td className="py-4"><Badge tone={statusTone(w.status?.toUpperCase() || "PENDING", STATUS_TONE)}>{w.status || "PENDING"}</Badge></td>
                  <td className="py-4">
                    {w.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(w)}><Check size={14}/> Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(w)}><X size={14}/> Reject</Button>
                        <Button size="sm" variant="outline" onClick={() => setDetailModal(w)}>Details</Button>
                      </div>
                    ) : <span className="text-xs text-slate-400">Processed</span>}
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