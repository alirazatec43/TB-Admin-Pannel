import { useState, useEffect } from "react";
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc, query, orderBy, limit, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/config";
import useAdminProfile from "../hooks/useAdminProfile";
import { logActivity } from "../hooks/logActivity";
import Sidebar from "../component/sidebar";

const AVATAR_COLORS = [
  "bg-blue-200 text-blue-700", "bg-orange-200 text-orange-700", "bg-green-200 text-green-700",
  "bg-purple-200 text-purple-700", "bg-yellow-200 text-yellow-700", "bg-pink-200 text-pink-700",
  "bg-indigo-200 text-indigo-700", "bg-teal-200 text-teal-700", "bg-red-200 text-red-700", "bg-cyan-200 text-cyan-700",
];

const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};

const getAvatarColor = (seed) => {
  if (!seed) return AVATAR_COLORS[0];
  const hash = seed.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

const getRoleColor = (role) => (role === "AGENT" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600");
const GOOD_STATUSES = ["ACTIVE", "APPROVED", "VERIFIED"];
const getStatusColor = (status) => (GOOD_STATUSES.includes((status || "").toUpperCase()) ? "text-green-500" : "text-red-500");

const timeAgo = (timestamp) => {
  if (!timestamp) return "just now";
  const ms = timestamp?.toDate ? timestamp.toDate().getTime() : new Date(timestamp).getTime();
  if (isNaN(ms)) return "just now";
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hours ago`;
  return `${Math.floor(hrs / 24)} days ago`;
};

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
      </div>
      <div className="p-6">{children}</div>
    </div>
  </div>
);

export default function Users() {
  const { adminName, adminPhoto } = useAdminProfile();
  const [activeTab, setActiveTab] = useState("All Users");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState([]);
  const [viewUser, setViewUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [addModal, setAddModal] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [rowsOpen, setRowsOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "BUYER" });
  const [statsModal, setStatsModal] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        const snapshot = await getDocs(collection(db, "users"));
        setUsers(snapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      } catch (error) {
        console.log("Error fetching users:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    const q = query(collection(db, "activityLogs"), orderBy("timestamp", "desc"), limit(6));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRecentActivity(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (error) => console.log("Error listening to activity log:", error));
    return () => unsubscribe();
  }, []);

  const filteredUsers = users.filter((u) => {
    if (activeTab === "Buyers" && u.role !== "BUYER") return false;
    if (activeTab === "Agents" && u.role !== "AGENT") return false;
    if (statusFilter === "Active" && u.suspended) return false;
    if (statusFilter === "Suspended" && !u.suspended) return false;
    return true;
  });

  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage);
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const handleDelete = async (idx) => {
    const userToDelete = paginatedUsers[idx];
    try {
      await deleteDoc(doc(db, "users", userToDelete.firestoreId));
      setUsers(users.filter((u) => u.firestoreId !== userToDelete.firestoreId));
      setViewUser(null);
      logActivity(`${userToDelete.name || "A user"} was deleted`);
    } catch (error) {
      console.log("Error deleting user:", error);
    }
  };

  const handleSuspend = async (idx) => {
    const user = paginatedUsers[idx];
    const newSuspendedState = !user.suspended;
    const newStatus = newSuspendedState ? "SUSPENDED" : "ACTIVE";
    try {
      await updateDoc(doc(db, "users", user.firestoreId), { status: newStatus, suspended: newSuspendedState });
      setUsers(users.map((u) => (u.firestoreId === user.firestoreId ? { ...u, status: newStatus, suspended: newSuspendedState } : u)));
      logActivity(`${user.name || "A user"} was ${newSuspendedState ? "suspended" : "restored"}`);
    } catch (error) {
      console.log("Error updating user:", error);
    }
  };

  const handleEdit = (u) => setEditUser({ ...u });

  const handleEditSave = async () => {
    try {
      await updateDoc(doc(db, "users", editUser.firestoreId), { name: editUser.name, email: editUser.email, role: editUser.role });
      setUsers(users.map((u) => (u.firestoreId === editUser.firestoreId ? editUser : u)));
      setEditUser(null);
    } catch (error) {
      console.log("Error saving user:", error);
    }
  };

  const handleAddUser = async () => {
    if (!newUser.name || !newUser.email) return;
    try {
      const newUserData = { name: newUser.name, email: newUser.email, role: newUser.role, status: "ACTIVE", suspended: false, createdAt: new Date() };
      const docRef = await addDoc(collection(db, "users"), newUserData);
      setUsers([...users, { firestoreId: docRef.id, ...newUserData }]);
      setNewUser({ name: "", email: "", role: "BUYER" });
      setAddModal(false);
    } catch (error) {
      console.log("Error adding user:", error);
    }
  };

  const closeAll = () => { setProfileOpen(false); setFilterOpen(false); setRowsOpen(false); };

  const totalUsersCount = users.length;
  const totalBuyers = users.filter((u) => u.role === "BUYER").length;
  const totalAgents = users.filter((u) => u.role === "AGENT").length;
  const activeCount = users.filter((u) => !u.suspended).length;
  const suspendedCount = users.filter((u) => u.suspended).length;

  return (
    <div className="flex min-h-screen bg-gray-50" onClick={closeAll}>

      {viewUser && (
        <Modal title="User Details" onClose={() => setViewUser(null)}>
          <div className="flex items-center gap-4 mb-4">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold ${getAvatarColor(viewUser.name)}`}>
              {getInitials(viewUser.name)}
            </div>
            <div>
              <p className="text-lg font-bold text-gray-900">{viewUser.name}</p>
              <p className="text-sm text-gray-500">{viewUser.uid ? `UID: ${viewUser.uid.slice(0, 10)}...` : "—"}</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Email</span><span className="font-medium">{viewUser.email}</span></div>
            <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Phone</span><span className="font-medium">{viewUser.phone || "—"}</span></div>
            <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Role</span><span className={`px-2 py-0.5 rounded text-xs font-bold ${getRoleColor(viewUser.role)}`}>{viewUser.role}</span></div>
            <div className="flex justify-between py-2 border-b border-gray-100"><span className="text-gray-500">Status</span><span className={`font-semibold ${getStatusColor(viewUser.status)}`}>{viewUser.status || "—"}</span></div>
            <div className="flex justify-between py-2"><span className="text-gray-500">Registered</span><span className="font-medium">{formatDate(viewUser.createdAt)}</span></div>
          </div>
        </Modal>
      )}

      {editUser && (
        <Modal title="Edit User" onClose={() => setEditUser(null)}>
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1">Name</label>
              <input value={editUser.name || ""} onChange={(e) => setEditUser({ ...editUser, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-400" />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1">Email</label>
              <input value={editUser.email || ""} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-400" />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1">Role</label>
              <select value={editUser.role} onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-400">
                <option>BUYER</option>
                <option>AGENT</option>
              </select>
            </div>
            <button onClick={handleEditSave} className="w-full py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>Save Changes</button>
          </div>
        </Modal>
      )}

      {addModal && (
        <Modal title="Add New User" onClose={() => setAddModal(false)}>
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1">Name</label>
              <input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-400" />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1">Email</label>
              <input value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-400" />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-700 block mb-1">Role</label>
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-400">
                <option>BUYER</option>
                <option>AGENT</option>
              </select>
            </div>
            <button onClick={handleAddUser} className="w-full py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
              style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>Add User</button>
          </div>
        </Modal>
      )}

      {statsModal && (
        <Modal title={statsModal.label} onClose={() => setStatsModal(null)}>
          <div className="flex flex-col gap-3">
            <div className={`w-16 h-16 ${statsModal.bg} rounded-full flex items-center justify-center text-3xl mx-auto mb-2`}>{statsModal.icon}</div>
            <p className="text-center text-4xl font-bold text-gray-900">{statsModal.value}</p>
            <p className="text-center text-sm text-gray-500">{statsModal.desc}</p>
          </div>
        </Modal>
      )}

      <Sidebar activeMenu="Users" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">

        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
            className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
            <span className="block w-5 h-0.5 bg-gray-600"></span>
            <span className="block w-5 h-0.5 bg-gray-600"></span>
            <span className="block w-5 h-0.5 bg-gray-600"></span>
          </button>
          <div className="flex-1 max-w-xl mx-6">
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">🔍</span>
              <input type="text" placeholder="Search all users..."
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 cursor-pointer" onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); }}>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-800">{adminName}</p>
                <p className="text-xs text-gray-500">Super Admin</p>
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

          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
            <div className="flex items-center gap-3">
              <button onClick={() => setAddModal(true)}
                className="px-4 py-2 rounded-lg text-sm font-bold text-white border-none cursor-pointer"
                style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                + Add User
              </button>
              <div className="relative">
                <button onClick={(e) => { e.stopPropagation(); setFilterOpen(!filterOpen); }}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                  Filters: {statusFilter}
                </button>
                {filterOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-lg z-50 p-3" onClick={(e) => e.stopPropagation()}>
                    <p className="text-xs font-semibold text-gray-400 mb-2">FILTER BY STATUS</p>
                    {["All", "Active", "Suspended"].map((f) => (
                      <button key={f} className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 rounded-lg bg-transparent border-none cursor-pointer"
                        onClick={() => { setStatusFilter(f); setFilterOpen(false); setCurrentPage(1); }}>{f}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { icon: "👥", label: "TOTAL USERS", value: totalUsersCount.toLocaleString(), bg: "bg-blue-50", desc: `${totalBuyers} buyers, ${totalAgents} agents` },
              { icon: "✅", label: "ACTIVE USERS", value: activeCount.toLocaleString(), bg: "bg-green-50", desc: "Currently active accounts" },
              { icon: "⚠️", label: "SUSPENDED", value: suspendedCount.toLocaleString(), bg: "bg-red-50", desc: "Accounts currently suspended" },
            ].map((s, i) => (
              <div key={i} onClick={() => setStatsModal(s)}
                className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm text-center cursor-pointer hover:shadow-md hover:border-blue-200 transition-all">
                <div className={`w-14 h-14 ${s.bg} rounded-full flex items-center justify-center text-2xl mx-auto mb-3`}>{s.icon}</div>
                <p className="text-xs font-semibold text-gray-400 tracking-wider mb-1">{s.label}</p>
                <p className="text-3xl font-bold text-gray-900">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                {["All Users", "Buyers", "Agents"].map((tab) => (
                  <button key={tab} onClick={() => { setActiveTab(tab); setCurrentPage(1); }}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all border-none cursor-pointer ${activeTab === tab ? "text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                    style={activeTab === tab ? { background: "linear-gradient(135deg, #1d4ed8, #2563eb)" } : {}}>
                    {tab}
                  </button>
                ))}
              </div>
              <div className="relative flex items-center gap-2 text-sm text-gray-500">
                Rows per page:
                <button onClick={(e) => { e.stopPropagation(); setRowsOpen(!rowsOpen); }}
                  className="flex items-center gap-1 font-semibold text-gray-700 bg-transparent border-none cursor-pointer">
                  {rowsPerPage} ▾
                </button>
                {rowsOpen && (
                  <div className="absolute right-0 top-8 w-20 bg-white border border-gray-200 rounded-xl shadow-lg z-50" onClick={(e) => e.stopPropagation()}>
                    {[5, 10, 20].map((n) => (
                      <button key={n} onClick={() => { setRowsPerPage(n); setRowsOpen(false); setCurrentPage(1); }}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 text-gray-700 bg-transparent border-none cursor-pointer">{n}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {loading ? (
              <p className="text-sm text-gray-400 text-center py-10">Loading users...</p>
            ) : paginatedUsers.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">No users found.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {["USER", "EMAIL", "ROLE", "STATUS", "REG. DATE", "ACTIONS"].map((h) => (
                      <th key={h} className="text-left text-xs font-semibold text-gray-400 pb-3 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((u, i) => (
                    <tr key={u.firestoreId} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                      <td className="py-4 pr-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${getAvatarColor(u.name)}`}>{getInitials(u.name)}</div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{u.name || "—"}</p>
                            <p className="text-xs text-gray-400">{u.uid ? `${u.uid.slice(0, 8)}...` : "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 pr-4 text-sm text-gray-600">{u.email}</td>
                      <td className="py-4 pr-4">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${getRoleColor(u.role)}`}>{u.role}</span>
                      </td>
                      <td className="py-4 pr-4">
                        <span className={`text-sm font-semibold ${getStatusColor(u.status)}`}>● {u.status || (u.suspended ? "SUSPENDED" : "ACTIVE")}</span>
                      </td>
                      <td className="py-4 pr-4 text-sm text-gray-600">{formatDate(u.createdAt)}</td>
                      <td className="py-4">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setViewUser(u)} className="text-gray-400 hover:text-blue-600 bg-transparent border-none cursor-pointer" title="View">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                            </svg>
                          </button>
                          <button onClick={() => handleEdit(u)} className="text-gray-400 hover:text-green-600 bg-transparent border-none cursor-pointer" title="Edit">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                          </button>
                          <button onClick={() => handleSuspend(i)} className={`bg-transparent border-none cursor-pointer ${u.suspended ? "text-green-500 hover:text-green-700" : "text-gray-400 hover:text-orange-500"}`}
                            title={u.suspended ? "Restore" : "Suspend"}>
                            {u.suspended ? (
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3 12a9 9 0 019-9 9 9 0 016.9 3.2"/><polyline points="13 3 19 3 19 9"/><path d="M21 12a9 9 0 01-9 9"/>
                              </svg>
                            ) : (
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                              </svg>
                            )}
                          </button>
                          <button onClick={() => handleDelete(i)} className="text-gray-400 hover:text-red-600 bg-transparent border-none cursor-pointer" title="Delete">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="flex items-center justify-center gap-3 mt-6">
              <button onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} disabled={currentPage === 1}
                className={`px-4 py-2 rounded-lg text-sm font-semibold border border-gray-200 ${currentPage === 1 ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-gray-50"}`}>
                Previous
              </button>
              <button onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0}
                className={`px-6 py-2 rounded-lg text-sm font-bold text-white transition-all border-none ${currentPage === totalPages || totalPages === 0 ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:opacity-90"}`}
                style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                Next
              </button>
            </div>
            <p className="text-xs text-gray-400 text-center mt-2">
              Showing {paginatedUsers.length ? (currentPage - 1) * rowsPerPage + 1 : 0}–{Math.min(currentPage * rowsPerPage, filteredUsers.length)} of {filteredUsers.length} users
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}