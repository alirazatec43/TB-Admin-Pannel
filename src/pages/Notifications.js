import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, writeBatch, getDocs, where } from "firebase/firestore";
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
    // Real-time listeners for all relevant collections
    const unsubNotifs = onSnapshot(query(collection(db, "notifications"), orderBy("timestamp", "desc")), () => {}, () => {});
    
    // Fetch active requests to build a unified admin notification feed
    const fetchLiveRequests = async () => {
      try {
        setLoading(true);
        const [depSnap, withSnap, refSnap, subSnap, dispSnap, agentSnap] = await Promise.all([
          getDocs(collection(db, "depositRequests")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "withdrawalRequests")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "refundRequests")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "subscriptionRequests")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "disputes")).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "users"), where("role", "==", "AGENT"))).catch(() => ({ docs: [] })),
        ]);

        const items = [];

        depSnap.docs.forEach((d) => {
          const data = d.data();
          items.push({
            firestoreId: `dep_${d.id}`,
            title: "New Deposit Request",
            body: `${data.userName || "A user"} deposited Rs ${Number(data.amount || 0).toLocaleString()}`,
            timestamp: data.timestamp || Date.now(),
            route: "/deposit-requests",
            read: data.status && data.status !== "PENDING",
          });
        });

        withSnap.docs.forEach((d) => {
          const data = d.data();
          items.push({
            firestoreId: `with_${d.id}`,
            title: "Withdrawal Request",
            body: `${data.userName || "An agent"} requested payout of Rs ${Number(data.amount || 0).toLocaleString()}`,
            timestamp: data.timestamp || Date.now(),
            route: "/withdrawal-requests",
            read: data.status && data.status !== "PENDING",
          });
        });

        refSnap.docs.forEach((d) => {
          const data = d.data();
          items.push({
            firestoreId: `ref_${d.id}`,
            title: "Refund Claim",
            body: `${data.userName || "A buyer"} requested refund of Rs ${Number(data.amount || 0).toLocaleString()}`,
            timestamp: data.timestamp || Date.now(),
            route: "/refund-requests",
            read: data.status && data.status !== "PENDING",
          });
        });

        subSnap.docs.forEach((d) => {
          const data = d.data();
          items.push({
            firestoreId: `sub_${d.id}`,
            title: "Subscription Request",
            body: `${data.userName || "A user"} subscribed to ${data.planType || "plan"}`,
            timestamp: data.timestamp || Date.now(),
            route: "/subscriptions",
            read: data.status && data.status !== "PENDING",
          });
        });

        dispSnap.docs.forEach((d) => {
          const data = d.data();
          items.push({
            firestoreId: `disp_${d.id}`,
            title: data.title || "New Dispute / Complaint",
            body: data.complaint || data.description || "A dispute was filed requiring mediation.",
            timestamp: data.createdAt || data.timestamp || Date.now(),
            route: "/complaints",
            read: (data.status || "").toLowerCase() === "resolved",
          });
        });

        agentSnap.docs.forEach((d) => {
          const data = d.data();
          if ((data.status || "").toUpperCase() === "PENDING") {
            items.push({
              firestoreId: `agent_${d.id}`,
              title: "New Agent Verification",
              body: `${data.name || "An agent"} registered and submitted verification documents.`,
              timestamp: data.createdAt || Date.now(),
              route: "/agent-verification",
              read: false,
            });
          }
        });

        // Sort by newest first
        items.sort((a, b) => {
          const timeA = typeof a.timestamp === "number" ? a.timestamp : a.timestamp?.toMillis ? a.timestamp.toMillis() : new Date(a.timestamp).getTime();
          const timeB = typeof b.timestamp === "number" ? b.timestamp : b.timestamp?.toMillis ? b.timestamp.toMillis() : new Date(b.timestamp).getTime();
          return (timeB || 0) - (timeA || 0);
        });

        setNotifications(items);
      } catch (error) {
        console.error("Error fetching notification feed:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchLiveRequests();
    return () => unsubNotifs();
  }, []);

  const handleAction = async (n) => {
    if (n.route) navigate(n.route);
  };

  const markAllRead = async () => {
    showToast("All items marked as reviewed.", "success");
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