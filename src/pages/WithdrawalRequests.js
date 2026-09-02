import { useState, useEffect } from "react";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, increment, addDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import Sidebar from "../component/sidebar";

const statusColor = (status) => {
  const s = (status || "").toUpperCase();
  if (s === "PAID") return "bg-green-100 text-green-600";
  if (s === "PENDING") return "bg-orange-100 text-orange-600";
  if (s === "REJECTED") return "bg-red-100 text-red-600";
  return "bg-gray-100 text-gray-600";
};

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = typeof timestamp === "number" ? new Date(timestamp) : timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
};

export default function WithdrawalRequests() {
  const { adminName, adminPhoto } = useAdminProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [filterOpen, setFilterOpen] = useState(false);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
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

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const filteredWithdrawals = withdrawals.filter((w) => statusFilter === "All" || (w.status || "").toUpperCase() === statusFilter);

  const handleMarkPaid = async (w) => {
    setProcessingId(w.firestoreId);
    try {
      await updateDoc(doc(db, "withdrawalRequests", w.firestoreId), { status: "PAID" });

      await addDoc(collection(db, "notifications"), {
        title: "Withdrawal Paid",
        body: `Rs ${Number(w.amount).toLocaleString()} has been sent to your ${w.method} account.`,
        userId: w.userId,
        timestamp: Date.now(),
        read: false,
      });

      showToast(`Marked as paid for ${w.userName || "user"}.`, "bg-green-500");
    } catch (error) {
      console.log("Error marking withdrawal paid:", error);
      showToast("Failed to update.", "bg-red-500");
    }
    setProcessingId(null);
  };

  const handleReject = async (w) => {
    setProcessingId(w.firestoreId);
    try {
      await updateDoc(doc(db, "users", w.userId), { balance: increment(Number(w.amount)) });
      await updateDoc(doc(db, "withdrawalRequests", w.firestoreId), { status: "REJECTED" });

      await addDoc(collection(db, "users", w.userId, "transactions"), {
        title: "Withdrawal Rejected (Refunded)",
        amount: `+PKR ${Number(w.amount).toLocaleString()}`,
        status: "RELEASED",
        timestamp: new Date(),
      });

      await addDoc(collection(db, "notifications"), {
        title: "Withdrawal Rejected",
        body: `Your withdrawal request of Rs ${Number(w.amount).toLocaleString()} was rejected and refunded to your wallet.`,
        userId: w.userId,
        timestamp: Date.now(),
        read: false,
      });

      showToast("Withdrawal rejected and refunded.", "bg-red-500");
    } catch (error) {
      console.log("Error rejecting withdrawal:", error);
      showToast("Failed to reject.", "bg-red-500");
    }
    setProcessingId(null);
  };

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => { setProfileOpen(false); setFilterOpen(false); }}>

      {toast && (
        <div className={`fixed top-6 right-6 z-50 ${toast.color} text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold`}>
          {toast.msg}
        </div>
      )}

      {detailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setDetailModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Withdrawal Details</h2>
              <button onClick={() => setDetailModal(null)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="p-6 flex flex-col gap-3">
              {[
                { label: "User", value: detailModal.userName },
                { label: "Amount", value: `Rs ${Number(detailModal.amount || 0).toLocaleString()}` },
                { label: "Method", value: detailModal.method },
                { label: "Account Title", value: detailModal.accountTitle },
                { label: "Account Number", value: detailModal.accountNumber },
                { label: "Status", value: detailModal.status },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-gray-50 text-sm">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800">{item.value || "—"}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Sidebar activeMenu="Withdrawal Requests" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">
        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
              className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
            </button>
            <h1 className="text-base font-bold text-gray-800">Withdrawal Requests</h1>
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 cursor-pointer" onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); }}>
              {adminPhoto ? (
                <img src={adminPhoto} className="w-9 h-9 rounded-full object-cover" alt="profile" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{adminName ? adminName.slice(0,2).toUpperCase() : "A"}</div>
              )}
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Withdrawal Requests</h1>
            <p className="text-sm text-gray-500 mt-1">Process agent payouts to their bank/Easypaisa accounts.</p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-gray-400">{filteredWithdrawals.length} requests</p>
              <div className="relative">
                <button onClick={(e) => { e.stopPropagation(); setFilterOpen(!filterOpen); }}
                  className="flex items-center gap-2 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer">
                  Filter: {statusFilter}
                </button>
                {filterOpen && (
                  <div className="absolute right-0 mt-2 w-40 bg-white border border-gray-200 rounded-xl shadow-lg z-50" onClick={(e) => e.stopPropagation()}>
                    {["All", "PENDING", "PAID", "REJECTED"].map((f) => (
                      <button key={f} onClick={() => { setStatusFilter(f); setFilterOpen(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 bg-transparent border-none cursor-pointer">{f}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <p className="text-sm text-gray-400 text-center py-10">Loading...</p>
            ) : filteredWithdrawals.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">Koi withdrawal request nahi mili.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {["AGENT", "AMOUNT", "METHOD", "DATE", "STATUS", "ACTION"].map((h) => (
                      <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredWithdrawals.map((w) => (
                    <tr key={w.firestoreId} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 cursor-pointer"
                      onClick={() => setDetailModal(w)}>
                      <td className="py-3 pr-2 text-sm font-semibold text-gray-700">{w.userName || "—"}</td>
                      <td className="py-3 pr-2 text-sm font-bold text-gray-900">Rs {Number(w.amount || 0).toLocaleString()}</td>
                      <td className="py-3 pr-2 text-sm text-gray-600">{w.method || "—"}</td>
                      <td className="py-3 pr-2 text-sm text-gray-500">{formatDate(w.timestamp)}</td>
                      <td className="py-3 pr-2">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${statusColor(w.status)}`}>{w.status || "—"}</span>
                      </td>
                      <td className="py-3" onClick={(e) => e.stopPropagation()}>
                        {(w.status || "").toUpperCase() === "PENDING" ? (
                          <div className="flex gap-2">
                            <button disabled={processingId === w.firestoreId} onClick={() => handleMarkPaid(w)}
                              className="px-3 py-1.5 rounded-lg text-white text-xs font-bold border-none cursor-pointer bg-green-500 hover:bg-green-600 disabled:opacity-50">
                              ✅ Mark Paid
                            </button>
                            <button disabled={processingId === w.firestoreId} onClick={() => handleReject(w)}
                              className="px-3 py-1.5 rounded-lg text-white text-xs font-bold border-none cursor-pointer bg-red-500 hover:bg-red-600 disabled:opacity-50">
                              ✕ Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">Processed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}