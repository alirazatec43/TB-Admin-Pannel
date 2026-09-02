import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, updateDoc, arrayUnion } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import Sidebar from "../component/sidebar";

const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export default function ComplaintsDisputes() {
  const navigate = useNavigate();
  const { adminName, adminPhoto } = useAdminProfile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [disputes, setDisputes] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [note, setNote] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [messageModal, setMessageModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [evidenceModal, setEvidenceModal] = useState(null);
  const [filterMode, setFilterMode] = useState("all");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [disputesSnap, usersSnap] = await Promise.all([
          getDocs(collection(db, "disputes")),
          getDocs(collection(db, "users")),
        ]);
        const disputesList = disputesSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() }));
        setDisputes(disputesList);
        setUsers(usersSnap.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        if (disputesList.length > 0) setSelectedDispute(disputesList[0]);
      } catch (error) {
        console.log("Error fetching disputes:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const nameById = Object.fromEntries(users.map((u) => [u.uid || u.firestoreId, u]));

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const handleResolve = async () => {
    if (!selectedDispute) return;
    try {
      await updateDoc(doc(db, "disputes", selectedDispute.firestoreId), { status: "resolved" });
      const updated = { ...selectedDispute, status: "resolved" };
      setDisputes(disputes.map((d) => (d.firestoreId === selectedDispute.firestoreId ? updated : d)));
      setSelectedDispute(updated);
      showToast(`Dispute ${selectedDispute.firestoreId} resolved.`, "bg-green-500");
    } catch (error) {
      console.log("Error resolving dispute:", error);
      showToast("Failed to resolve dispute.", "bg-red-500");
    }
  };

  const handlePostNote = async () => {
    if (!note.trim() || !selectedDispute) return;
    const newNote = { text: note, by: "Admin", time: new Date().toISOString() };
    try {
      await updateDoc(doc(db, "disputes", selectedDispute.firestoreId), { notes: arrayUnion(newNote) });
      const updated = { ...selectedDispute, notes: [...(selectedDispute.notes || []), newNote] };
      setDisputes(disputes.map((d) => (d.firestoreId === selectedDispute.firestoreId ? updated : d)));
      setSelectedDispute(updated);
      setNote("");
    } catch (error) {
      console.log("Error posting note:", error);
      showToast("Failed to save note.", "bg-red-500");
    }
  };

  const handleSelectDispute = (dispute) => {
    setSelectedDispute(dispute);
    setNote("");
  };

  const urgentCount = disputes.filter((d) => (d.priority || "").toUpperCase() === "URGENT").length;
  const filteredDisputes = disputes.filter((d) => (filterMode === "urgent" ? (d.priority || "").toUpperCase() === "URGENT" : true));

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-50 items-center justify-center">
        <p className="text-gray-400 text-sm">Loading disputes...</p>
      </div>
    );
  }

  if (!selectedDispute) {
    return (
      <div className="flex min-h-screen bg-gray-50 items-center justify-center">
        <p className="text-gray-400 text-sm">No disputes have been filed yet.</p>
      </div>
    );
  }

  const buyer = nameById[selectedDispute.buyerId];
  const agent = nameById[selectedDispute.agentId];
  const evidence = selectedDispute.evidence || [];
  const notes = selectedDispute.notes || [];
  const isResolved = (selectedDispute.status || "").toLowerCase() === "resolved";

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={() => setProfileOpen(false)}>

      {toast && (
        <div className={`fixed top-6 right-6 z-50 ${toast.color} text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold`}>
          {toast.msg}
        </div>
      )}

      {evidenceModal && (
        <div className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4"
          onClick={() => setEvidenceModal(null)}>
          <div className="bg-white rounded-2xl overflow-hidden max-w-2xl w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <p className="text-sm font-bold text-gray-800">Evidence Preview</p>
              <button onClick={() => setEvidenceModal(null)} className="text-gray-400 hover:text-gray-700 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <img src={evidenceModal} className="w-full object-contain max-h-96" alt="evidence" />
          </div>
        </div>
      )}

      {messageModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4"
          onClick={() => setMessageModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Message Users</h2>
              <button onClick={() => setMessageModal(false)} className="text-gray-400 hover:text-gray-700 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-1">To</label>
                <div className="flex gap-2 flex-wrap">
                  {buyer && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 rounded-lg text-sm text-blue-700 font-medium">
                      {buyer.name} (Buyer)
                    </div>
                  )}
                  {agent && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 rounded-lg text-sm text-blue-700 font-medium">
                      {agent.name} (Agent)
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-1">Message</label>
                <textarea placeholder="Type your message here..."
                  className="w-full h-28 px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none resize-none focus:border-blue-400" />
              </div>
              <button onClick={() => setMessageModal(false)}
                className="w-full py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
                style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                Send Message
              </button>
            </div>
          </div>
        </div>
      )}

      <Sidebar activeMenu="Complaints & Disputes" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">

        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
              className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
            </button>
            <h1 className="text-lg font-bold text-gray-900">Complaints & Disputes</h1>
          </div>
          <div className="flex-1 max-w-sm mx-6">
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search disputes..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); }}>
              {adminPhoto ? (
                <img src={adminPhoto} className="w-9 h-9 rounded-full object-cover" alt="profile" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{adminName ? adminName.slice(0,2).toUpperCase() : "A"}</div>
              )}
              <div>
                <p className="text-sm font-semibold text-gray-800">{adminName}</p>
                <p className="text-xs text-gray-500">Super Admin</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">

          <div className="w-80 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
            <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">Active Disputes</h2>
              <div className="flex items-center gap-2">
                <span
                  onClick={(e) => { e.stopPropagation(); setFilterMode(filterMode === "urgent" ? "all" : "urgent"); }}
                  className={`px-2 py-0.5 text-xs font-bold rounded-full cursor-pointer transition-all ${filterMode === "urgent" ? "bg-red-500 text-white" : "bg-red-100 text-red-600 hover:bg-red-200"}`}>
                  {urgentCount} Urgent
                </span>
                <span
                  onClick={(e) => { e.stopPropagation(); setFilterMode("all"); }}
                  className={`px-2 py-0.5 text-xs font-bold rounded-full cursor-pointer transition-all ${filterMode === "all" ? "bg-gray-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                  {disputes.length} Total
                </span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
              {filteredDisputes.map((d) => {
                const dBuyer = nameById[d.buyerId];
                return (
                  <div key={d.firestoreId}
                    onClick={(e) => { e.stopPropagation(); handleSelectDispute(d); }}
                    className={`p-4 rounded-xl border cursor-pointer transition-all hover:shadow-md ${selectedDispute.firestoreId === d.firestoreId ? "border-blue-400 bg-blue-50" : "border-gray-200 bg-white hover:border-blue-200"}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-blue-600">{d.firestoreId.slice(0, 8)}...</span>
                      <span className={`text-xs font-bold ${(d.priority || "").toUpperCase() === "URGENT" ? "text-red-500" : "text-yellow-600"}`}>{d.priority || "—"}</span>
                    </div>
                    <p className="text-sm font-bold text-gray-900 mb-1">{d.title || "Untitled Dispute"}</p>
                    <p className="text-xs text-gray-500 leading-relaxed">{dBuyer ? `Filed by ${dBuyer.name}` : ""}</p>
                    {(d.status || "").toLowerCase() === "resolved" && (
                      <span className="mt-2 inline-block text-xs font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">Resolved</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">

            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 text-white text-xs font-bold rounded ${(selectedDispute.priority || "").toUpperCase() === "URGENT" ? "bg-red-500" : "bg-yellow-500"}`}>
                    {selectedDispute.priority || "—"}
                  </span>
                  <h2 className="text-xl font-bold text-gray-900">Dispute {selectedDispute.firestoreId.slice(0, 10)}...</h2>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={(e) => { e.stopPropagation(); setMessageModal(true); }}
                    className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
                    Message Users
                  </button>
                  {!isResolved ? (
                    <button onClick={handleResolve}
                      className="px-4 py-2 rounded-lg text-white text-sm font-bold border-none cursor-pointer hover:opacity-90"
                      style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                      Resolve
                    </button>
                  ) : (
                    <span className="px-4 py-2 rounded-lg text-white text-sm font-bold bg-green-500">Resolved</span>
                  )}
                </div>
              </div>
              <p className="text-xs text-gray-400 mt-2">Opened on {formatDate(selectedDispute.createdAt)}</p>

              <div className="flex items-center gap-8 mt-4 pt-4 border-t border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">{getInitials(buyer?.name)}</div>
                  <div>
                    <p className="text-xs text-gray-400">Buyer</p>
                    <p className="text-sm font-bold text-gray-800">{buyer?.name || "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">{getInitials(agent?.name)}</div>
                  <div>
                    <p className="text-xs text-gray-400">Agent</p>
                    <p className="text-sm font-bold text-gray-800">{agent?.name || "—"}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mb-4">
              <p className="text-xs font-bold text-gray-400 tracking-wider mb-3">COMPLAINT DESCRIPTION</p>
              <p className="text-sm text-gray-700 leading-relaxed">{selectedDispute.complaint || selectedDispute.description || "No description provided."}</p>
            </div>

            {evidence.length > 0 && (
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mb-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-gray-400 tracking-wider">EVIDENCE</p>
                  <span className="text-xs text-gray-400">{evidence.length} Files</span>
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {evidence.map((img, i) => (
                    <div key={i} onClick={() => setEvidenceModal(img)}
                      className="h-28 rounded-xl overflow-hidden border border-gray-200 cursor-pointer hover:shadow-md hover:border-blue-300 transition-all">
                      <img src={img} className="w-full h-full object-cover" alt={`evidence-${i}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <p className="text-xs font-bold text-gray-400 tracking-wider mb-4">INTERNAL NOTES</p>
              <div className="flex flex-col gap-3 mb-4">
                {notes.map((n, i) => (
                  <div key={i} className="bg-gray-50 rounded-xl p-3">
                    <p className="text-sm text-gray-700">{n.text}</p>
                    <p className="text-xs text-gray-400 mt-1">{n.by} • {formatDate(n.time)}</p>
                  </div>
                ))}
                {notes.length === 0 && (
                  <p className="text-sm text-gray-400 italic">No notes yet.</p>
                )}
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add note..."
                  onKeyDown={(e) => e.key === "Enter" && handlePostNote()}
                  className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400"
                />
                <button onClick={handlePostNote}
                  className="px-5 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, #374151, #1f2937)" }}>
                  Post
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}