import { useState, useEffect } from "react";
import { collection, getDocs, doc, updateDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import Sidebar from "../component/sidebar";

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
  const days = Math.floor(hrs / 24);
  return `${days} days ago`;
};

export default function Notifications() {
  const { adminName, adminPhoto } = useAdminProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showOlder, setShowOlder] = useState(false);
  const [toast, setToast] = useState(null);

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

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const handleMarkAllRead = async () => {
    try {
      const batch = writeBatch(db);
      notifications.filter((n) => !n.read).forEach((n) => {
        batch.update(doc(db, "notifications", n.firestoreId), { read: true });
      });
      await batch.commit();
      setNotifications(notifications.map((n) => ({ ...n, read: true })));
      showToast("All notifications marked as read.", "bg-green-500");
    } catch (error) {
      console.log("Error marking notifications read:", error);
      showToast("Something went wrong.", "bg-red-500");
    }
  };

  const handleMarkRead = async (n) => {
    if (n.read) return;
    try {
      await updateDoc(doc(db, "notifications", n.firestoreId), { read: true });
      setNotifications(notifications.map((x) => (x.firestoreId === n.firestoreId ? { ...x, read: true } : x)));
    } catch (error) {
      console.log("Error marking notification read:", error);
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
    <div className="flex min-h-screen bg-gray-50" onClick={() => setProfileOpen(false)}>

      {toast && (
        <div className={`fixed top-6 right-6 z-50 ${toast.color} text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold`}>
          {toast.msg}
        </div>
      )}

      <Sidebar activeMenu="Notifications" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">

        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
              className="bg-blue-600 text-white w-9 h-9 rounded-lg flex items-center justify-center border-none cursor-pointer text-base">
              ☰
            </button>
            <div className="relative flex-1">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search notifications..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); }}>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-800">{adminName}</p>
                <p className="text-xs text-gray-500">Super Administrator</p>
              </div>
              {adminPhoto ? (
                <img src={adminPhoto} className="w-9 h-9 rounded-full object-cover" alt="profile" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{adminName ? adminName.slice(0,2).toUpperCase() : "A"}</div>
              )}
            </div>
          </div>
        </div>

        <div className="p-6">

          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">System Notifications</h1>
              <p className="text-sm text-gray-500 mt-1">{unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}</p>
            </div>
            <button onClick={handleMarkAllRead}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
              Mark all as read
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-600">
                Showing <span className="font-bold text-gray-900">{notifications.length}</span> notifications
              </p>
            </div>

            {loading ? (
              <p className="text-sm text-gray-400 text-center py-10">Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">No notifications yet.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {visibleNotifications.map((n) => (
                  <div key={n.firestoreId}
                    onClick={() => handleMarkRead(n)}
                    className={`flex gap-4 p-5 hover:bg-gray-50 transition-all cursor-pointer ${!n.read ? "bg-blue-50/30" : ""}`}>
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-xl flex-shrink-0">🔔</div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-1">
                        <h3 className="text-sm font-bold text-gray-900">{n.title || "Notification"}</h3>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                          <span className="text-xs text-gray-400">{timeAgo(n.timestamp)}</span>
                          {!n.read && <span className="w-2.5 h-2.5 bg-blue-500 rounded-full flex-shrink-0"></span>}
                        </div>
                      </div>
                      {n.body && <p className="text-sm text-gray-600 mb-2 leading-relaxed">{n.body}</p>}
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDismiss(n.firestoreId); }}
                        className="text-sm font-semibold text-gray-500 bg-transparent border-none cursor-pointer hover:underline">
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {notifications.length > 8 && !showOlder && (
              <div className="p-5 flex justify-center border-t border-gray-100 bg-gray-50">
                <button onClick={() => setShowOlder(true)}
                  className="flex items-center gap-3 px-8 py-3 bg-white rounded-full text-sm font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer border border-gray-200 shadow-sm transition-all">
                  Load older notifications
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}