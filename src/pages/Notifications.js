import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Button, EmptyState, LoadingRows, useToast, Toast } from "../component/ui";
import { Bell, CheckCheck } from "lucide-react";

export default function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const { toast, showToast } = useToast();

  useEffect(() => {
    const q = query(collection(db, "notifications"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const allDocs = snap.docs.map((d) => ({ firestoreId: d.id, ...d.data() }));
      
      // Srf wahi notifications filter karna jo aapne bataye hain:
      const filtered = allDocs.filter((n) => {
        const text = `${n.type || ""} ${n.category || ""} ${n.title || ""} ${n.route || ""} ${n.body || ""}`.toLowerCase();
        
        const isWalletPayment = /deposit|refund|withdrawal|subscription|wallet/i.test(text);
        const isDispute = /dispute|complain|complaint/i.test(text);
        const isAgentVerification = /agent|verification/i.test(text);

        return isWalletPayment || isDispute || isAgentVerification;
      });

      setNotifications(filtered);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleAction = async (n) => {
    if (!n.read) {
      await updateDoc(doc(db, "notifications", n.firestoreId), { read: true });
    }
    if (n.route) navigate(n.route);
  };

  const markAllRead = async () => {
    const batch = writeBatch(db);
    notifications.filter(n => !n.read).forEach(n => {
      batch.update(doc(db, "notifications", n.firestoreId), { read: true });
    });
    await batch.commit();
    showToast("Marked all as read.", "success");
  };

  return (
    <Layout title="System Notifications">
      <Toast toast={toast} />
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Activity Feed</h1>
        <Button variant="outline" size="sm" onClick={markAllRead}><CheckCheck size={16}/> Mark All Read</Button>
      </div>
      <SectionCard>
        {loading ? <LoadingRows /> : notifications.length === 0 ? <EmptyState icon={Bell} title="Clear!" /> : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div key={n.firestoreId} 
                   onClick={() => handleAction(n)}
                   className={`p-4 hover:bg-slate-50 cursor-pointer flex gap-4 ${!n.read ? 'bg-brand-50/20' : ''}`}>
                <div className="w-10 h-10 bg-brand-50 text-brand-600 rounded-lg flex items-center justify-center shrink-0">
                  <Bell size={18} />
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <p className="text-sm font-bold text-ink-900">{n.title}</p>
                    {!n.read && <span className="w-2 h-2 bg-brand-500 rounded-full"></span>}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{n.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </Layout>
  );
}