import { useState, useEffect, useMemo } from "react";
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import { logActivity } from "../hooks/logActivity";
import Layout from "../component/Layout";
import {
  SectionCard, StatCard, Badge, statusTone, LoadingRows, EmptyState, Avatar,
  Modal, Button, Field, inputClass, Pagination, useToast, Toast,
} from "../component/ui";
import { Users2, UserCheck, UserX, Plus, Eye, Pencil, Ban, RotateCcw, Trash2 } from "lucide-react";
import { buildAgentReviewSummary } from "../utils/reviewHelpers";

const ROLE_TONE = { AGENT: "blue", BUYER: "gray" };
const STATUS_TONE = { ACTIVE: "green", APPROVED: "green", VERIFIED: "green", SUSPENDED: "red", REJECTED: "red", PENDING: "orange" };

// 🔧 FIX: registration date wasn't showing because the code only ever looked at
// `u.createdAt`. If Firestore stores it under a different field name (very common
// across different signup flows: registeredAt, joinedAt, created_at, etc.) the
// date silently fell back to "—". This checks every likely field name in order.
const REGISTERED_AT_KEYS = [
  "createdAt", "created_at", "registeredAt", "registered_at", "joinedAt", "joined_at",
  "signupDate", "signUpDate", "dateJoined", "date_joined", "createdOn", "created_on",
  "registrationDate", "timestamp", "accountCreatedAt",
];

const getUserRegisteredAt = (user = {}) => {
  for (const key of REGISTERED_AT_KEYS) {
    if (user[key]) return user[key];
  }
  return null;
};

const resolveMediaUrl = (value) => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const resolved = resolveMediaUrl(item);
      if (resolved) return resolved;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const candidates = [
      value.url,
      value.secure_url,
      value.src,
      value.link,
      value.imageUrl,
      value.imageURL,
      value.profilePic,
      value.photoURL,
      value.photoUrl,
      value.profileImageUrl,
      value.profileImageURL,
      value.mediaUrl,
      value.mediaURL,
      value.avatarURL,
      value.image,
      value.picture,
      value.fileUrl,
      value.fileURL,
      value.downloadURL,
    ];

    for (const candidate of candidates) {
      const resolved = resolveMediaUrl(candidate);
      if (resolved) return resolved;
    }
  }

  return "";
};

const getUserPhoto = (user = {}) => {
  const candidateKeys = [
    "photoURL", "profilePic", "avatar", "imageUrl", "imagesUrl", "imagesURL", "imageURL",
    "photoUrl", "photo", "profileImage", "profile_image", "profilePicture", "profile_picture",
    "image", "logo", "imgUrl", "profile", "avatarUrl", "profilePhoto", "profile_photo_url",
    "picture", "url", "profileImageUrl", "profileImageURL", "mediaUrl", "mediaURL",
    "avatarURL", "userPhoto", "userPhotoUrl", "image_url", "profile_url", "profileImage",
    "profilePictureURL", "userImage", "userImageUrl"
  ];

  for (const key of candidateKeys) {
    const resolved = resolveMediaUrl(user[key]);
    if (resolved) return resolved;
  }

  return "";
};

const formatDate = (timestamp) => {
  if (!timestamp) return "—";
  const d = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (isNaN(d)) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export default function Users() {
  const { toast, showToast } = useToast();
  const [activeTab, setActiveTab] = useState("All Users");
  const [statusFilter, setStatusFilter] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewUser, setViewUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [addModal, setAddModal] = useState(false);
  // 🔧 FIX: was 8, changed to 30 so the table shows "1–30 of 48" instead of "1–8 of 48"
  const [rowsPerPage] = useState(30);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "BUYER" });
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        const [usersSnapshot, requestsSnapshot] = await Promise.all([
          getDocs(collection(db, "users")),
          getDocs(collection(db, "requests")),
        ]);
        setUsers(usersSnapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setRequests(requestsSnapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
      } catch (error) {
        console.log("Error fetching users:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => users.filter((u) => {
    if (activeTab === "Buyers" && u.role !== "BUYER") return false;
    if (activeTab === "Agents" && u.role !== "AGENT") return false;
    if (statusFilter === "Active" && u.suspended) return false;
    if (statusFilter === "Suspended" && !u.suspended) return false;
    if (search && !`${u.name || ""} ${u.email || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [users, activeTab, statusFilter, search]);

  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage) || 1;
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const handleDelete = async (u) => {
    try {
      await deleteDoc(doc(db, "users", u.firestoreId));
      setUsers(users.filter((x) => x.firestoreId !== u.firestoreId));
      setViewUser(null);
      logActivity(`${u.name || "A user"} was deleted`);
      showToast(`${u.name || "User"} deleted.`, "success");
    } catch (error) {
      console.log("Error deleting user:", error);
      showToast("Failed to delete user.", "error");
    }
  };

  const handleSuspend = async (u) => {
    const newSuspendedState = !u.suspended;
    const newStatus = newSuspendedState ? "SUSPENDED" : "ACTIVE";
    try {
      await updateDoc(doc(db, "users", u.firestoreId), { status: newStatus, suspended: newSuspendedState });
      setUsers(users.map((x) => (x.firestoreId === u.firestoreId ? { ...x, status: newStatus, suspended: newSuspendedState } : x)));
      logActivity(`${u.name || "A user"} was ${newSuspendedState ? "suspended" : "restored"}`);
      showToast(`${u.name || "User"} ${newSuspendedState ? "suspended" : "restored"}.`, newSuspendedState ? "warning" : "success");
    } catch (error) {
      console.log("Error updating user:", error);
      showToast("Failed to update user.", "error");
    }
  };

  // 🔧 FIX: full detail editing. Previously only name/email/role were saved to
  // Firestore. Now every field exposed in the Edit modal (phone, CNIC/NIC,
  // address, status, balance) is written back, and "status" is kept in sync
  // with the "suspended" boolean so the rest of the app (which reads
  // u.suspended) keeps working correctly.
  const handleEditSave = async () => {
    try {
      const isSuspended = editUser.status === "SUSPENDED";
      const updatedFields = {
        name: editUser.name || "",
        email: editUser.email || "",
        role: editUser.role,
        phone: editUser.phone || "",
        cnic: editUser.cnic || "",
        address: editUser.address || "",
        status: editUser.status || (isSuspended ? "SUSPENDED" : "ACTIVE"),
        suspended: isSuspended,
        balance: editUser.balance === "" || editUser.balance === undefined ? 0 : Number(editUser.balance),
      };

      await updateDoc(doc(db, "users", editUser.firestoreId), updatedFields);
      setUsers(users.map((u) => (u.firestoreId === editUser.firestoreId ? { ...u, ...updatedFields } : u)));
      setEditUser(null);
      logActivity(`${updatedFields.name || "A user"}'s details were updated`);
      showToast("User updated.", "success");
    } catch (error) {
      console.log("Error saving user:", error);
      showToast("Failed to save changes.", "error");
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
      showToast("User added.", "success");
    } catch (error) {
      console.log("Error adding user:", error);
      showToast("Failed to add user.", "error");
    }
  };

  const totalBuyers = users.filter((u) => u.role === "BUYER").length;
  const totalAgents = users.filter((u) => u.role === "AGENT").length;
  const activeCount = users.filter((u) => !u.suspended).length;
  const suspendedCount = users.filter((u) => u.suspended).length;

  const renderStars = (rating) => {
    const safeRating = Math.max(0, Math.min(5, Number(rating) || 0));
    return Array.from({ length: 5 }, (_, index) => (
      <span key={index} className={index < Math.round(safeRating) ? "text-amber-400" : "text-slate-300"}>★</span>
    ));
  };

  const agentReviewSummary = viewUser && viewUser.role === "AGENT"
    ? buildAgentReviewSummary(viewUser, requests.filter((request) => {
        const agentId = viewUser.uid || viewUser.firestoreId;
        return request.agentId === agentId || request.agent?.uid === agentId || request.agent?.id === agentId || request.agent?.firestoreId === agentId;
      }))
    : null;

  return (
    <Layout title="Users" search={search} onSearchChange={setSearch} searchPlaceholder="Search all users...">
      <Toast toast={toast} />

      {viewUser && (
        <Modal title="User Details" onClose={() => setViewUser(null)}>
          <div className="flex items-center gap-4 mb-5">
            <Avatar name={viewUser.name} photoURL={getUserPhoto(viewUser)} size={60} />
            <div>
              <p className="text-lg font-extrabold text-ink-900">{viewUser.name || "—"}</p>
              <p className="text-xs text-slate-400">{viewUser.uid ? `UID: ${viewUser.uid.slice(0, 14)}...` : viewUser.firestoreId}</p>
            </div>
          </div>
          <div className="flex flex-col gap-0 divide-y divide-slate-50 text-sm">
            {[
              ["Email", viewUser.email],
              ["Phone", viewUser.phone || viewUser.mobile || "—"],
              ["CNIC / NIC", viewUser.cnic || viewUser.nationalId || viewUser.idNumber || viewUser.nic || "—"],
              ["Address", viewUser.address || viewUser.city || "—"],
              ["Role", <Badge tone={statusTone(viewUser.role, ROLE_TONE)}>{viewUser.role}</Badge>],
              ["Status", <Badge tone={statusTone(viewUser.status || (viewUser.suspended ? "SUSPENDED" : "ACTIVE"), STATUS_TONE)}>{viewUser.status || (viewUser.suspended ? "SUSPENDED" : "ACTIVE")}</Badge>],
              ["Balance", viewUser.balance ? `Rs ${Number(viewUser.balance).toLocaleString()}` : "—"],
              ["Registered", formatDate(getUserRegisteredAt(viewUser))],
            ].map(([label, value], i) => (
              <div key={i} className="flex justify-between items-center py-2.5">
                <span className="text-slate-400">{label}</span>
                <span className="font-semibold text-ink-900">{value || "—"}</span>
              </div>
            ))}
          </div>

          {agentReviewSummary && (
            <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/40 p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-bold text-ink-900">Buyer Rating & Review</p>
                <span className="text-xs text-slate-500">{agentReviewSummary.totalReviews} feedback</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl font-extrabold text-ink-900">{agentReviewSummary.averageRating || "0.0"}</span>
                <div className="flex text-lg">{renderStars(agentReviewSummary.averageRating)}</div>
              </div>
              {agentReviewSummary.latestReview ? (
                <div className="rounded-xl bg-white p-3 border border-slate-100">
                  <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Latest review</p>
                  <p className="text-sm text-slate-700">“{agentReviewSummary.latestReview.review || "Buyer left a rating without a comment."}”</p>
                </div>
              ) : (
                <p className="text-sm text-slate-500">No buyer review available for this agent yet.</p>
              )}
            </div>
          )}

          <div className="flex gap-3 mt-5">
            <Button variant="outline" className="flex-1" onClick={() => {
              setEditUser({
                ...viewUser,
                phone: viewUser.phone || viewUser.mobile || "",
                cnic: viewUser.cnic || viewUser.nationalId || viewUser.idNumber || viewUser.nic || "",
                address: viewUser.address || viewUser.city || "",
                status: viewUser.status || (viewUser.suspended ? "SUSPENDED" : "ACTIVE"),
                balance: viewUser.balance ?? "",
              });
              setViewUser(null);
            }}><Pencil size={14} /> Edit</Button>
            <Button variant="danger" className="flex-1" onClick={() => handleDelete(viewUser)}><Trash2 size={14} /> Delete</Button>
          </div>
        </Modal>
      )}

      {editUser && (
        <Modal title="Edit User" onClose={() => setEditUser(null)}>
          <div className="flex flex-col gap-4">
            <Field label="Name"><input value={editUser.name || ""} onChange={(e) => setEditUser({ ...editUser, name: e.target.value })} className={inputClass} /></Field>
            <Field label="Email"><input value={editUser.email || ""} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} className={inputClass} /></Field>
            <Field label="Phone"><input value={editUser.phone || ""} onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })} className={inputClass} placeholder="03xxxxxxxxx" /></Field>
            <Field label="CNIC / NIC"><input value={editUser.cnic || ""} onChange={(e) => setEditUser({ ...editUser, cnic: e.target.value })} className={inputClass} placeholder="xxxxx-xxxxxxx-x" /></Field>
            <Field label="Address"><input value={editUser.address || ""} onChange={(e) => setEditUser({ ...editUser, address: e.target.value })} className={inputClass} /></Field>
            <Field label="Role">
              <select value={editUser.role} onChange={(e) => setEditUser({ ...editUser, role: e.target.value })} className={inputClass}>
                <option>BUYER</option><option>AGENT</option>
              </select>
            </Field>
            <Field label="Status">
              <select value={editUser.status || "ACTIVE"} onChange={(e) => setEditUser({ ...editUser, status: e.target.value })} className={inputClass}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </Field>
            <Field label="Balance (Rs)"><input type="number" value={editUser.balance ?? ""} onChange={(e) => setEditUser({ ...editUser, balance: e.target.value })} className={inputClass} placeholder="0" /></Field>
            <Button onClick={handleEditSave}>Save Changes</Button>
          </div>
        </Modal>
      )}

      {addModal && (
        <Modal title="Add New User" onClose={() => setAddModal(false)}>
          <div className="flex flex-col gap-4">
            <Field label="Name"><input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className={inputClass} placeholder="Full name" /></Field>
            <Field label="Email"><input value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className={inputClass} placeholder="user@example.com" /></Field>
            <Field label="Role">
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className={inputClass}>
                <option>BUYER</option><option>AGENT</option>
              </select>
            </Field>
            <Button onClick={handleAddUser}>Add User</Button>
          </div>
        </Modal>
      )}

      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">User Management</h1>
          <p className="text-sm text-slate-400 mt-1">Manage buyer and agent accounts across TrustBuy.</p>
        </div>
        <Button onClick={() => setAddModal(true)}><Plus size={15} /> Add User</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Users2} label="TOTAL USERS" value={users.length.toLocaleString()} sub={`${totalBuyers} buyers, ${totalAgents} agents`} tone="brand" />
        <StatCard icon={UserCheck} label="ACTIVE USERS" value={activeCount.toLocaleString()} sub="Currently active accounts" tone="light" />
        <StatCard icon={UserX} label="SUSPENDED" value={suspendedCount.toLocaleString()} sub="Accounts currently suspended" tone="light" />
      </div>

      <SectionCard
        actions={
          <div className="relative">
            <button onClick={(e) => { e.stopPropagation(); setFilterOpen(!filterOpen); }} className="flex items-center gap-2 px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 bg-white hover:bg-slate-50 cursor-pointer">
              Status: {statusFilter}
            </button>
            {filterOpen && (
              <div className="absolute right-0 mt-2 w-40 bg-white border border-slate-100 rounded-xl shadow-card z-50 p-1.5" onClick={(e) => e.stopPropagation()}>
                {["All", "Active", "Suspended"].map((f) => (
                  <button key={f} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-brand-50 hover:text-brand-600 rounded-lg bg-transparent border-none cursor-pointer"
                    onClick={() => { setStatusFilter(f); setFilterOpen(false); setCurrentPage(1); }}>{f}</button>
                ))}
              </div>
            )}
          </div>
        }
      >
        <div className="flex gap-2 mb-5">
          {["All Users", "Buyers", "Agents"].map((tab) => (
            <button key={tab} onClick={() => { setActiveTab(tab); setCurrentPage(1); }}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border-none cursor-pointer ${activeTab === tab ? "text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}
              style={activeTab === tab ? { background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)" } : {}}>
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingRows label="Loading users..." />
        ) : paginatedUsers.length === 0 ? (
          <EmptyState title="No users found" subtitle="Try changing your filters or search." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100">
                  {["USER", "EMAIL", "ROLE", "STATUS", "REG. DATE", "ACTIONS"].map((h) => (
                    <th key={h} className="text-left text-[11px] font-bold text-slate-400 tracking-wide pb-3 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.map((u) => (
                  <tr key={u.firestoreId} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} photoURL={getUserPhoto(u)} size={36} />
                        <div>
                          <p className="text-sm font-bold text-ink-900">{u.name || "—"}</p>
                          <p className="text-xs text-slate-400">{u.uid ? `${u.uid.slice(0, 8)}...` : "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-sm text-slate-600">{u.email}</td>
                    <td className="py-3.5 pr-4"><Badge tone={statusTone(u.role, ROLE_TONE)}>{u.role}</Badge></td>
                    <td className="py-3.5 pr-4"><Badge tone={statusTone(u.status || (u.suspended ? "SUSPENDED" : "ACTIVE"), STATUS_TONE)}>{u.status || (u.suspended ? "SUSPENDED" : "ACTIVE")}</Badge></td>
                    <td className="py-3.5 pr-4 text-sm text-slate-500">{formatDate(getUserRegisteredAt(u))}</td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-1">
                        <button onClick={() => setViewUser(u)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-brand-600 hover:bg-brand-50 bg-transparent border-none cursor-pointer transition-colors" title="View"><Eye size={15} /></button>
                        <button onClick={() => setEditUser({
                          ...u,
                          phone: u.phone || u.mobile || "",
                          cnic: u.cnic || u.nationalId || u.idNumber || u.nic || "",
                          address: u.address || u.city || "",
                          status: u.status || (u.suspended ? "SUSPENDED" : "ACTIVE"),
                          balance: u.balance ?? "",
                        })} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 bg-transparent border-none cursor-pointer transition-colors" title="Edit"><Pencil size={15} /></button>
                        <button onClick={() => handleSuspend(u)} className={`w-8 h-8 rounded-lg flex items-center justify-center bg-transparent border-none cursor-pointer transition-colors ${u.suspended ? "text-emerald-500 hover:bg-emerald-50" : "text-slate-400 hover:text-amber-500 hover:bg-amber-50"}`} title={u.suspended ? "Restore" : "Suspend"}>
                          {u.suspended ? <RotateCcw size={15} /> : <Ban size={15} />}
                        </button>
                        <button onClick={() => handleDelete(u)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 bg-transparent border-none cursor-pointer transition-colors" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={currentPage} totalPages={totalPages} onChange={setCurrentPage}
          label={`Showing ${paginatedUsers.length ? (currentPage - 1) * rowsPerPage + 1 : 0}–${Math.min(currentPage * rowsPerPage, filteredUsers.length)} of ${filteredUsers.length} users`}
        />
      </SectionCard>
    </Layout>
  );
}