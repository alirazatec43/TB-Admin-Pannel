import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Badge, statusTone, LoadingRows, EmptyState, Button, useToast, Toast } from "../component/ui";
import { RefreshCcw, Check, X } from "lucide-react";

const STATUS_TONE = { APPROVED: "green", PENDING: "orange", REJECTED: "red" };

export default function RefundRequests() {
  const { toast, showToast } = useToast();
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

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
    setProcessingId(r.firestoreId);
    try {
      // Background Cloud Function will credit user wallet on APPROVED status
      await updateDoc(doc(db, "refundRequests", r.firestoreId), { status: "APPROVED" });
      showToast("Refund approved successfully.", "success");
    } catch (e) { showToast("Failed to approve.", "error"); }
    setProcessingId(null);
  };

  const handleReject = async (r) => {
    if (processingId === r.firestoreId) return;
    setProcessingId(r.firestoreId);
    try {
      await updateDoc(doc(db, "refundRequests", r.firestoreId), { status: "REJECTED" });
      showToast("Refund rejected.", "error");
    } catch (e) { showToast("Failed to reject.", "error"); }
    setProcessingId(null);
  };

  return (
    <Layout title="Refunds">
      <Toast toast={toast} />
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
                <tr key={r.firestoreId} className="border-b border-slate-50 hover:bg-slate-50">
                  <td className="py-4 text-sm font-semibold">{r.userName}</td>
                  <td className="py-4 text-sm font-bold">Rs {Number(r.amount).toLocaleString()}</td>
                  <td className="py-4"><Badge tone={statusTone(r.status?.toUpperCase() || "PENDING", STATUS_TONE)}>{r.status || "PENDING"}</Badge></td>
                  <td className="py-4">
                    {r.status === "PENDING" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(r)}><Check size={14}/> Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(r)}><X size={14}/> Reject</Button>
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