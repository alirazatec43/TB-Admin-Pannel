import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, updateDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config";
import Layout from "../component/Layout";
import { SectionCard, Button, EmptyState, LoadingRows, useToast, Toast } from "../component/ui";
import { Bell, CheckCheck, X, ChevronDown } from "lucide-react";

const timeAgo = (timestamp) => {
  if (!timestamp) return "—";
  const ms = typeof timestamp === "number" ? timestamp : (timestamp?.toDate ? timestamp.toDate().getTime() : new Date(timestamp).getTime());
  if (isNaN(ms)) return "—";
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hours ago`;
  return `${Math.floor(hrs / 24)} days ago`;
};

export default function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showOlder, setShowOlder] = useState(false);
  const { toast, showToast } = useToast();

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        setLoading(true);
        const snapshot = await getDocs(collection(db, "notifications"));
        const list = snapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() }));
        list.sort((a, b) => {
          const ta = a.timestamp?.toDate ? a.timestamp.toDate().getTime() : Number(a.timestamp) || 0;
          const tb = b.timestamp?.toDate ? b.timestamp.toDate().getTime() : Number(b.timestamp) || 0;
          return tb - ta;
        });
        setNotifications(list);
      } catch (error) {
        console.log("Error fetching notifications:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      const batch = writeBatch(db);
      notifications.filter((n) => !n.read).forEach((n) => {
        batch.update(doc(db, "notifications", n.firestoreId), { read: true });
      });
      await batch.commit();
      setNotifications(notifications.map((n) => ({ ...n, read: true })));
      showToast("All notifications marked as read.", "success");
    } catch (error) {
      console.log("Error marking notifications read:", error);
      showToast("Something went wrong.", "error");
    }
  };

  const handleMarkRead = async (n) => {
    try {
      if (!n.read) {
        await updateDoc(doc(db, "notifications", n.firestoreId), { read: true });
      }
      setNotifications(notifications.map((x) => (x.firestoreId === n.firestoreId ? { ...x, read: true } : x)));
      if (n.route) navigate(n.route);
    } catch (error) {
      console.log("Error marking notification read:", error);
      if (n.route) navigate(n.route);
    }
  };

  const handleDismiss = async (id) => {
    try {
      await deleteDoc(doc(db, "notifications", id));
      setNotifications(notifications.filter((n) => n.firestoreId !== id));
    } catch (error) {
      console.log("Error dismissing notification:", error);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleNotifications = showOlder ? notifications : notifications.slice(0, 8);

  return (
    <Layout title="Notifications">
      <Toast toast={toast} />

      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">System Notifications</h1>
          <p className="text-sm text-slate-400 mt-1">{unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}</p>
        </div>
        <Button variant="outline" onClick={handleMarkAllRead}>
          <CheckCheck size={15} /> Mark all as read
        </Button>
      </div>

      <SectionCard
        title="All Notifications"
        subtitle={`Showing ${notifications.length} notifications`}
      >
        {loading ? (
          <LoadingRows label="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet" subtitle="System events and platform activity will show up here." />
        ) : (
          <div className="flex flex-col divide-y divide-slate-50 -mx-6 md:-mx-6">
            {visibleNotifications.map((n) => (
              <div
                key={n.firestoreId}
                onClick={() => handleMarkRead(n)}
                className={`flex gap-4 px-6 py-4 hover:bg-slate-50/70 transition-all cursor-pointer ${!n.read ? "bg-brand-50/30" : ""}`}
              >
                <div className="w-11 h-11 bg-brand-50 text-brand-600 rounded-xl flex items-center justify-center shrink-0">
                  <Bell size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between mb-1 gap-3">
                    <h3 className="text-[13.5px] font-bold text-ink-900">{n.title || "Notification"}</h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-slate-400">{timeAgo(n.timestamp)}</span>
                      {!n.read && <span className="w-2 h-2 bg-brand-500 rounded-full" />}
                    </div>
                  </div>
                  {n.body && <p className="text-[13px] text-slate-500 mb-2 leading-relaxed">{n.body}</p>}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDismiss(n.firestoreId); }}
                    className="flex items-center gap-1 text-xs font-bold text-slate-400 bg-transparent border-none cursor-pointer hover:text-rose-500"
                  >
                    <X size={12} /> Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {notifications.length > 8 && !showOlder && (
          <div className="flex justify-center pt-5 mt-2 border-t border-slate-100">
            <button
              onClick={() => setShowOlder(true)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer border border-slate-200 bg-white transition-all"
            >
              Load older notifications <ChevronDown size={14} />
            </button>
          </div>
        )}
      </SectionCard>
    </Layout>
  );
}
