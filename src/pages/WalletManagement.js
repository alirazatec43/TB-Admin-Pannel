import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, collectionGroup, getDocs, doc, updateDoc, increment } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, StatCard, Modal, Button, Field, inputClass, useToast, Toast, EmptyState, LoadingRows, Badge } from "../component/ui";
import { Landmark, ShoppingCart, Handshake, Plus, Minus, CreditCard, TrendingUp, Wallet } from "lucide-react";

export const parseMoneyValue = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (value && typeof value === "object") {
    const nested = value.amount ?? value.value ?? value.total ?? value.balance ?? value.price ?? value.net;
    return parseMoneyValue(nested);
  }
  return 0;
};

export const getPlatformCommission = (requests = [], transactions = []) => {
  const totalCompletedRequestValue = requests
    .filter((r) => ["COMPLETED", "APPROVED", "RELEASED", "DELIVERED"].includes(String(r.status || "").toUpperCase()))
    .reduce((sum, r) => sum + parseMoneyValue(r.totalAmount ?? r.amount ?? r.price ?? r.value ?? r.net), 0);

  const derivedCommission = totalCompletedRequestValue * 0.05;
  const transactionCommission = transactions.reduce((sum, t) => sum + parseMoneyValue(t.commission), 0);

  return transactionCommission > 0 ? transactionCommission : derivedCommission;
};

export default function WalletManagement() {
  const navigate = useNavigate();
  const { toast, showToast } = useToast();
  const [showAll, setShowAll] = useState(false);
  const [creditModal, setCreditModal] = useState(false);
  const [deductModal, setDeductModal] = useState(false);
  const [holdingModal, setHoldingModal] = useState(false);
  const [buyerModal, setBuyerModal] = useState(false);
  const [agentModal, setAgentModal] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditEmail, setCreditEmail] = useState("");
  const [deductAmount, setDeductAmount] = useState("");
  const [deductEmail, setDeductEmail] = useState("");
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [usersSnap, requestsSnap, txnSnap] = await Promise.all([
          getDocs(collection(db, "users")),
          getDocs(collection(db, "requests")),
          getDocs(collectionGroup(db, "transactions")),
        ]);
        setUsers(usersSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setRequests(requestsSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setTransactions(txnSnap.docs.map((d) => ({ firestoreId: d.id, path: d.ref.path, ...d.data() })));
      } catch (error) {
        console.log("Error fetching wallet data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const buyers = users.filter((u) => u.role === "BUYER");
  const agents = users.filter((u) => u.role === "AGENT");
  const buyerTotal = buyers.reduce((s, u) => s + parseMoneyValue(u.balance), 0);
  const agentTotal = agents.reduce((s, u) => s + parseMoneyValue(u.balance), 0);
  const platformTotal = buyerTotal + agentTotal;
  const normalizeStatus = (value) => String(value || "").trim().toUpperCase();
  const releasedTotal = transactions.filter((t) => ["RELEASED", "APPROVED", "VERIFIED", "COMPLETED", "SETTLED"].includes(normalizeStatus(t.status))).reduce((s, t) => s + parseMoneyValue(t.amount), 0);
  const heldTotal = transactions.filter((t) => ["HELD", "PENDING", "IN REVIEW"].includes(normalizeStatus(t.status))).reduce((s, t) => s + parseMoneyValue(t.amount), 0);
  const commissionTotal = getPlatformCommission(requests, transactions);
  const visibleTxns = showAll ? transactions : transactions.slice(0, 5);

  const findUserByEmail = (email) => users.find((u) => (u.email || "").toLowerCase() === email.trim().toLowerCase());

  const handleCredit = async () => {
    const user = findUserByEmail(creditEmail);
    const amt = Number(creditAmount);
    if (!user || !amt) return showToast("User not found or amount is invalid.", "error");
    try {
      await updateDoc(doc(db, "users", user.firestoreId), { balance: increment(amt) });
      setUsers(users.map((u) => (u.firestoreId === user.firestoreId ? { ...u, balance: (Number(u.balance) || 0) + amt } : u)));
      setCreditModal(false); setCreditAmount(""); setCreditEmail("");
      showToast(`Rs ${amt} credited to ${user.name}!`, "success");
    } catch (error) {
      showToast("Credit failed.", "error");
    }
  };

  const handleDeduct = async () => {
    const user = findUserByEmail(deductEmail);
    const amt = Number(deductAmount);
    if (!user || !amt) return showToast("User not found or amount is invalid.", "error");
    try {
      await updateDoc(doc(db, "users", user.firestoreId), { balance: increment(-amt) });
      setUsers(users.map((u) => (u.firestoreId === user.firestoreId ? { ...u, balance: (Number(u.balance) || 0) - amt } : u)));
      setDeductModal(false); setDeductAmount(""); setDeductEmail("");
      showToast(`Rs ${amt} deducted from ${user.name}!`, "error");
    } catch (error) {
      showToast("Deduction failed.", "error");
    }
  };

  const formatMoney = (value) => {
    const parsed = parseMoneyValue(value);
    return `Rs ${parsed.toLocaleString()}`;
  };

  const DetailRows = (rows) => (
    <div className="flex flex-col divide-y divide-slate-50">
      {rows.map(([label, value], i) => (
        <div key={i} className="flex justify-between py-2.5 text-sm"><span className="text-slate-400">{label}</span><span className="font-semibold text-ink-900">{value}</span></div>
      ))}
    </div>
  );

  return (
    <Layout title="Wallets">
      <Toast toast={toast} />

      {holdingModal && (
        <Modal title="Platform Holding Details" onClose={() => setHoldingModal(false)}>
          {DetailRows([
            ["Total Balance (all users)", `Rs ${platformTotal.toLocaleString()}`],
            ["Buyer Wallets", `Rs ${buyerTotal.toLocaleString()}`],
            ["Agent Wallets", `Rs ${agentTotal.toLocaleString()}`],
          ])}
        </Modal>
      )}
      {buyerModal && (
        <Modal title="Buyer Wallets" onClose={() => setBuyerModal(false)}>
          <div className="mb-4 flex items-center justify-between"><span className="text-xs uppercase tracking-[0.14em] text-slate-400">Active buyers</span><span className="text-sm font-bold text-ink-900">{buyers.length}</span></div>
          <div className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto pr-1">
            {buyers.length === 0 ? (
              <p className="text-sm text-slate-500">No buyer wallets found.</p>
            ) : (
              buyers.map((user) => (
                <div key={user.firestoreId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-ink-900">{user.name || "Unnamed Buyer"}</p>
                    <p className="text-[11px] text-slate-400">{user.email || "—"}</p>
                  </div>
                  <span className="text-sm font-bold text-brand-600">Rs {parseMoneyValue(user.balance).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
          <Button className="w-full mt-4" onClick={() => { setBuyerModal(false); navigate("/users"); }}>View All Buyers</Button>
        </Modal>
      )}
      {agentModal && (
        <Modal title="Agent Wallets" onClose={() => setAgentModal(false)}>
          <div className="mb-4 flex items-center justify-between"><span className="text-xs uppercase tracking-[0.14em] text-slate-400">Active agents</span><span className="text-sm font-bold text-ink-900">{agents.length}</span></div>
          <div className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto pr-1">
            {agents.length === 0 ? (
              <p className="text-sm text-slate-500">No agent wallets found.</p>
            ) : (
              agents.map((user) => (
                <div key={user.firestoreId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-ink-900">{user.name || "Unnamed Agent"}</p>
                    <p className="text-[11px] text-slate-400">{user.email || "—"}</p>
                  </div>
                  <span className="text-sm font-bold text-slate-800">Rs {parseMoneyValue(user.balance).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
          <Button className="w-full mt-4" onClick={() => { setAgentModal(false); navigate("/agent-verification"); }}>View All Agents</Button>
        </Modal>
      )}
      {creditModal && (
        <Modal title="Credit Wallet" onClose={() => setCreditModal(false)}>
          <div className="flex flex-col gap-4">
            <Field label="User Email"><input value={creditEmail} onChange={(e) => setCreditEmail(e.target.value)} placeholder="Enter user's email" className={inputClass} /></Field>
            <Field label="Amount (Rs)"><input value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} placeholder="Enter amount" type="number" className={inputClass} /></Field>
            <Button variant="success" onClick={handleCredit}><Plus size={15} /> Confirm Credit</Button>
          </div>
        </Modal>
      )}
      {deductModal && (
        <Modal title="Deduct Funds" onClose={() => setDeductModal(false)}>
          <div className="flex flex-col gap-4">
            <Field label="User Email"><input value={deductEmail} onChange={(e) => setDeductEmail(e.target.value)} placeholder="Enter user's email" className={inputClass} /></Field>
            <Field label="Amount (Rs)"><input value={deductAmount} onChange={(e) => setDeductAmount(e.target.value)} placeholder="Enter amount" type="number" className={inputClass} /></Field>
            <Button variant="danger" onClick={handleDeduct}><Minus size={15} /> Confirm Deduction</Button>
          </div>
        </Modal>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Wallet Management</h1>
        <p className="text-sm text-slate-400 mt-1">Monitor and manage user wallet balances.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Landmark} label="TOTAL PLATFORM BALANCE" value={`Rs ${platformTotal.toLocaleString()}`} tone="brand" onClick={() => setHoldingModal(true)} />
        <StatCard icon={Wallet} label="HELD PAYMENTS" value={`Rs ${heldTotal.toLocaleString()}`} sub="In review" tone="light" />
        <StatCard icon={TrendingUp} label="RELEASED PAYMENTS" value={`Rs ${releasedTotal.toLocaleString()}`} sub="Settled" tone="light" />
        <StatCard icon={CreditCard} label="COMMISSIONS" value={`Rs ${commissionTotal.toLocaleString()}`} sub="Platform fees" tone="light" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <SectionCard title="Payment Overview" className="lg:col-span-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
            <div className="rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-4 text-white cursor-pointer" onClick={() => setBuyerModal(true)}>
              <p className="text-[11px] uppercase tracking-[0.14em] text-white/70">Buyer Wallets</p>
              <p className="text-2xl font-extrabold mt-3">Rs {buyerTotal.toLocaleString()}</p>
              <p className="text-xs text-white/70 mt-2">{buyers.length} active buyer wallets</p>
            </div>
            <div className="rounded-2xl bg-slate-900 p-4 text-white cursor-pointer" onClick={() => setAgentModal(true)}>
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-300">Agent Wallets</p>
              <p className="text-2xl font-extrabold mt-3">Rs {agentTotal.toLocaleString()}</p>
              <p className="text-xs text-slate-300 mt-2">{agents.length} active agent wallets</p>
            </div>
          </div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-ink-900">Recent Transactions</p>
            <Badge tone="blue">{transactions.length} total</Badge>
          </div>
          {loading ? (
            <LoadingRows label="Loading transactions..." />
          ) : visibleTxns.length === 0 ? (
            <EmptyState title="No transactions found" />
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  {["TRANSACTION ID", "AMOUNT", "STATUS"].map((h) => <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {visibleTxns.map((t) => (
                  <tr key={t.path} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 pr-3 text-sm font-semibold text-slate-700">{t.firestoreId.slice(0, 10)}...</td>
                    <td className="py-3.5 pr-3 text-sm font-bold text-ink-900">{t.amount ? formatMoney(t.amount) : "—"}</td>
                    <td className="py-3.5 text-sm font-semibold text-slate-600">{t.status || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!showAll && transactions.length > 5 && (
            <div className="flex justify-center mt-4"><Button onClick={() => setShowAll(true)}>Load More Transactions</Button></div>
          )}
        </SectionCard>

        <SectionCard title="Action Center">
          <div className="flex flex-col gap-3">
            <Button size="lg" onClick={() => setCreditModal(true)}><Plus size={16} /> Credit Wallet</Button>
            <Button size="lg" variant="danger" onClick={() => setDeductModal(true)}><Minus size={16} /> Deduct Funds</Button>
          </div>
        </SectionCard>
      </div>
    </Layout>
  );
}
