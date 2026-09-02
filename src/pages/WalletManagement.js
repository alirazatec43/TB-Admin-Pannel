import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, collectionGroup, getDocs, doc, updateDoc, increment } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import Sidebar from "../component/sidebar";

export default function WalletManagement() {
  const navigate = useNavigate();
  const { adminName, adminPhoto } = useAdminProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [creditModal, setCreditModal] = useState(false);
  const [deductModal, setDeductModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [holdingModal, setHoldingModal] = useState(false);
  const [buyerModal, setBuyerModal] = useState(false);
  const [agentModal, setAgentModal] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditEmail, setCreditEmail] = useState("");
  const [deductAmount, setDeductAmount] = useState("");
  const [deductEmail, setDeductEmail] = useState("");
  const [users, setUsers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [usersSnap, txnSnap] = await Promise.all([
          getDocs(collection(db, "users")),
          getDocs(collectionGroup(db, "transactions")),
        ]);
        setUsers(usersSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setTransactions(txnSnap.docs.map((d) => ({ firestoreId: d.id, path: d.ref.path, ...d.data() })));
      } catch (error) {
        console.log("Error fetching wallet data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const buyers = users.filter((u) => u.role === "BUYER");
  const agents = users.filter((u) => u.role === "AGENT");
  const buyerTotal = buyers.reduce((s, u) => s + (Number(u.balance) || 0), 0);
  const agentTotal = agents.reduce((s, u) => s + (Number(u.balance) || 0), 0);
  const platformTotal = buyerTotal + agentTotal;

  const visibleTxns = showAll ? transactions : transactions.slice(0, 4);

  const findUserByEmail = (email) => users.find((u) => (u.email || "").toLowerCase() === email.trim().toLowerCase());

  const handleCredit = async () => {
    const user = findUserByEmail(creditEmail);
    const amt = Number(creditAmount);
    if (!user || !amt) {
      showToast("User nahi mila ya amount ghalat hai.", "bg-red-500");
      return;
    }
    try {
      await updateDoc(doc(db, "users", user.firestoreId), { balance: increment(amt) });
      setUsers(users.map((u) => (u.firestoreId === user.firestoreId ? { ...u, balance: (Number(u.balance) || 0) + amt } : u)));
      setCreditModal(false);
      setCreditAmount("");
      setCreditEmail("");
      showToast(`Rs ${amt} credited to ${user.name}!`, "bg-green-500");
    } catch (error) {
      console.log("Error crediting wallet:", error);
      showToast("Credit fail ho gaya.", "bg-red-500");
    }
  };

  const handleDeduct = async () => {
    const user = findUserByEmail(deductEmail);
    const amt = Number(deductAmount);
    if (!user || !amt) {
      showToast("User nahi mila ya amount ghalat hai.", "bg-red-500");
      return;
    }
    try {
      await updateDoc(doc(db, "users", user.firestoreId), { balance: increment(-amt) });
      setUsers(users.map((u) => (u.firestoreId === user.firestoreId ? { ...u, balance: (Number(u.balance) || 0) - amt } : u)));
      setDeductModal(false);
      setDeductAmount("");
      setDeductEmail("");
      showToast(`Rs ${amt} deducted from ${user.name}!`, "bg-red-500");
    } catch (error) {
      console.log("Error deducting wallet:", error);
      showToast("Deduction fail ho gaya.", "bg-red-500");
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => { setProfileOpen(false); setBellOpen(false); }}>

      {toast && (
        <div className={`fixed top-6 right-6 z-50 ${toast.color} text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold`}>
          {toast.msg}
        </div>
      )}

      {holdingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setHoldingModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Platform Holding Details</h2>
              <button onClick={() => setHoldingModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="flex flex-col gap-3">
              {[
                { label: "Total Balance (all users)", value: `Rs ${platformTotal.toLocaleString()}` },
                { label: "Buyer Wallets", value: `Rs ${buyerTotal.toLocaleString()}` },
                { label: "Agent Wallets", value: `Rs ${agentTotal.toLocaleString()}` },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-gray-50 text-sm">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {buyerModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setBuyerModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Buyer Wallets Details</h2>
              <button onClick={() => setBuyerModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="flex flex-col gap-3">
              {[
                { label: "Total Balance", value: `Rs ${buyerTotal.toLocaleString()}` },
                { label: "Active Buyers", value: buyers.filter((u) => !u.suspended).length.toLocaleString() },
                { label: "Avg. Balance/Buyer", value: buyers.length ? `Rs ${(buyerTotal / buyers.length).toFixed(2)}` : "Rs 0" },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-gray-50 text-sm">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800">{item.value}</span>
                </div>
              ))}
            </div>
            <button onClick={() => { setBuyerModal(false); navigate("/users"); }}
              className="w-full mt-4 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
              View All Buyers
            </button>
          </div>
        </div>
      )}

      {agentModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setAgentModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Agent Wallets Details</h2>
              <button onClick={() => setAgentModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="flex flex-col gap-3">
              {[
                { label: "Total Balance", value: `Rs ${agentTotal.toLocaleString()}` },
                { label: "Active Agents", value: agents.filter((u) => !u.suspended).length.toLocaleString() },
                { label: "Avg. Balance/Agent", value: agents.length ? `Rs ${(agentTotal / agents.length).toFixed(2)}` : "Rs 0" },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-gray-50 text-sm">
                  <span className="text-gray-500">{item.label}</span>
                  <span className="font-semibold text-gray-800">{item.value}</span>
                </div>
              ))}
            </div>
            <button onClick={() => { setAgentModal(false); navigate("/agent-verification"); }}
              className="w-full mt-4 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
              View All Agents
            </button>
          </div>
        </div>
      )}

      {creditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setCreditModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Credit Wallet</h2>
              <button onClick={() => setCreditModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">User Email</label>
                <input value={creditEmail} onChange={(e) => setCreditEmail(e.target.value)} placeholder="Enter user's email"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Amount (Rs)</label>
                <input value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} placeholder="Enter amount"
                  type="number" className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <button onClick={handleCredit}
                className="w-full py-3 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
                style={{ background: "linear-gradient(135deg, #16a34a, #22c55e)" }}>
                ✅ Confirm Credit
              </button>
            </div>
          </div>
        </div>
      )}

      {deductModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4" onClick={() => setDeductModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Deduct Funds</h2>
              <button onClick={() => setDeductModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">User Email</label>
                <input value={deductEmail} onChange={(e) => setDeductEmail(e.target.value)} placeholder="Enter user's email"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-red-400" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Amount (Rs)</label>
                <input value={deductAmount} onChange={(e) => setDeductAmount(e.target.value)} placeholder="Enter amount"
                  type="number" className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-red-400" />
              </div>
              <button onClick={handleDeduct}
                className="w-full py-3 rounded-xl text-white text-sm font-bold border-none cursor-pointer bg-red-500 hover:bg-red-600">
                ➖ Confirm Deduction
              </button>
            </div>
          </div>
        </div>
      )}

      <Sidebar activeMenu="Wallet Management" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">

        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
              className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
            </button>
            <div className="relative flex-1">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search platform wallets, IDs..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
          <div className="flex items-center gap-4 ml-6">
            <div className="relative">
              <div className="flex items-center gap-2 cursor-pointer"
                onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); setBellOpen(false); }}>
                <div className="text-right">
                  <p className="text-sm font-semibold text-blue-600">{adminName}</p>
                  <p className="text-xs text-gray-500">System Administrator</p>
                </div>
                {adminPhoto ? (
                  <img src={adminPhoto} className="w-9 h-9 rounded-full object-cover" alt="profile" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{adminName ? adminName.slice(0,2).toUpperCase() : "A"}</div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6">

          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Wallet Management</h1>
              <p className="text-sm text-gray-500 mt-1">Monitor and manage user wallet balances.</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="rounded-2xl p-6 text-white cursor-pointer hover:opacity-95 transition-all"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}
              onClick={() => setHoldingModal(true)}>
              <div className="w-10 h-10 bg-white bg-opacity-20 rounded-xl flex items-center justify-center text-xl mb-4">🏛️</div>
              <p className="text-sm font-semibold text-blue-200 tracking-wider mb-1">TOTAL PLATFORM BALANCE</p>
              <p className="text-3xl font-bold mb-2">Rs {platformTotal.toLocaleString()}</p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm text-center cursor-pointer hover:shadow-md transition-all"
              onClick={() => setBuyerModal(true)}>
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-2xl mx-auto mb-3">🛒</div>
              <p className="text-sm text-gray-500 mb-1">Buyer Wallets</p>
              <p className="text-2xl font-bold text-gray-900 mb-1">Rs {buyerTotal.toLocaleString()}</p>
              <p className="text-xs text-gray-400">{buyers.length} buyers</p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm text-center cursor-pointer hover:shadow-md transition-all"
              onClick={() => setAgentModal(true)}>
              <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center text-2xl mx-auto mb-3">🤝</div>
              <p className="text-sm text-gray-500 mb-1">Agent Wallets</p>
              <p className="text-2xl font-bold text-gray-900 mb-1">Rs {agentTotal.toLocaleString()}</p>
              <p className="text-xs text-gray-400">{agents.length} agents</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">

            <div className="col-span-2 bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <h2 className="text-base font-bold text-gray-900 mb-4">Recent Transactions</h2>

              {loading ? (
                <p className="text-sm text-gray-400 text-center py-10">Transactions load ho rahi hain...</p>
              ) : visibleTxns.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-10">Koi transaction nahi mili.</p>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-100">
                      {["TRANSACTION ID", "AMOUNT", "STATUS"].map((h) => (
                        <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTxns.map((t) => (
                      <tr key={t.path} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                        <td className="py-4 pr-3 text-sm font-semibold text-gray-700">{t.firestoreId.slice(0, 10)}...</td>
                        <td className="py-4 pr-3">
                          <p className="text-sm font-bold text-gray-800">{t.amount ? `Rs ${Number(t.amount).toLocaleString()}` : "—"}</p>
                        </td>
                        <td className="py-4">
                          <span className="text-sm font-semibold text-gray-600">{t.status || "—"}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {!showAll && transactions.length > 4 && (
                <div className="flex justify-center mt-4">
                  <button onClick={() => setShowAll(true)}
                    className="px-8 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                    Load More Transactions
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-4">Action Center</h2>
                <div className="flex flex-col gap-3">
                  <button onClick={() => setCreditModal(true)}
                    className="w-full py-3 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90 flex items-center justify-center gap-2"
                    style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                    + Credit Wallet
                  </button>
                  <button onClick={() => setDeductModal(true)}
                    className="w-full py-3 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90 flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600">
                    — Deduct Funds
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}