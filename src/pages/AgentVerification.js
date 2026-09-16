import { useState, useEffect } from "react";
import { collection, getDocs, doc, updateDoc, query, where, collectionGroup } from "firebase/firestore";
import { db } from "../firebase/config";
import { logActivity } from "../hooks/logActivity";
import Layout from "../component/Layout";
import { Badge, statusTone, LoadingRows, EmptyState, Avatar, Modal, Button, Toast, useToast } from "../component/ui";
import { ShieldCheck, ShieldX, FileText, Fingerprint, Mail, Phone, IdCard, Star } from "lucide-react";
import { buildAgentReviewSummary } from "../utils/reviewHelpers";

const STATUS_TONE = { VERIFIED: "green", APPROVED: "green", REJECTED: "red", PENDING: "orange" };

const isUrlLike = (value) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return /^(https?:\/\/|data:image\/|gs:\/\/)/i.test(trimmed) || trimmed.includes("cloudinary") || trimmed.includes("firebasestorage") || trimmed.includes("blob:");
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
      value.previewUrl,
    ];
    for (const candidate of candidates) {
      const resolved = resolveMediaUrl(candidate);
      if (resolved) return resolved;
    }
  }
  return "";
};

const collectUrlsByKey = (node, keyMatcher, seen = new Set()) => {
  if (!node || seen.has(node)) return [];
  seen.add(node);

  if (Array.isArray(node)) {
    return node.flatMap((item) => collectUrlsByKey(item, keyMatcher, seen));
  }

  if (typeof node === "string") {
    return [];
  }

  if (typeof node === "object") {
    const results = [];
    for (const [key, value] of Object.entries(node)) {
      const normalizedKey = String(key).toLowerCase();
      const directUrl = resolveMediaUrl(value);
      if (directUrl && keyMatcher(normalizedKey, value)) {
        results.push(directUrl);
      }
      results.push(...collectUrlsByKey(value, keyMatcher, seen));
    }
    return [...new Set(results)];
  }

  return [];
};

// 🔧 FIX: "Live Selfie with ID Card" was being picked up as the agent's profile
// picture. Two problems caused this:
//   1. The exclude regex only blocked keys containing front/back/cnic/nic/card/
//      id/identity/document/proof — it never blocked "selfie" or "live", so a
//      field like `liveSelfieUrl` or `selfieWithCardUrl` slipped through.
//   2. The `|| isUrlLike(String(value))` fallback meant ANY field holding a URL
//      (even ones with no "profile/photo/avatar"-style key name) was treated as
//      a valid profile-picture candidate — far too permissive.
// Now: only keys that look like an actual profile-picture field AND do NOT look
// like a document/selfie field are considered, and the loose isUrlLike fallback
// is removed entirely so it can't grab an arbitrary image URL.
const DOCUMENT_OR_SELFIE_KEY_PATTERN = /(front|back|cnic|nic|card|id|identity|document|proof|selfie|live|withcard)/i;

export const getAgentPhoto = (agent = {}) => {
  const profileUrls = collectUrlsByKey(agent, (key) => {
    const normalizedKey = String(key).toLowerCase();
    const looksLikeDocumentOrSelfie = DOCUMENT_OR_SELFIE_KEY_PATTERN.test(normalizedKey);
    const looksLikeProfilePic = /(photo|profile|avatar|picture|image|user|portrait|face)/.test(normalizedKey);
    return !looksLikeDocumentOrSelfie && looksLikeProfilePic;
  });

  if (profileUrls.length > 0) return profileUrls[0];

  const candidateKeys = [
    "photoURL", "profilePic", "avatar", "imageUrl", "imagesUrl", "imagesURL", "imageURL",
    "photoUrl", "photo", "profileImage", "profileImageUrl", "profileImageURL", "profile_image", "profilePicture", "profile_picture",
    "image", "logo", "imgUrl", "profile", "avatarUrl", "profilePhoto", "profile_photo_url",
    "picture", "url", "profileImageUrl", "profileImageURL", "mediaUrl", "mediaURL",
    "avatarURL", "userPhoto", "userPhotoUrl", "image_url", "profile_url", "profileImage",
    "profilePictureURL", "userImage", "userImageUrl"
    // 🔧 FIX: removed "idCardFrontUrl", "idCardBackUrl", "idCardFrontURL", "idCardBackURL"
    // from this list — these are clearly ID-card images, never a profile picture.
  ];

  for (const key of candidateKeys) {
    const resolved = resolveMediaUrl(agent[key]);
    if (resolved && !DOCUMENT_OR_SELFIE_KEY_PATTERN.test(resolved)) return resolved;
  }

  return "";
};

const getTextValue = (value, seen = new Set()) => {
  if (!value || seen.has(value)) return "";
  seen.add(value);

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed && !isUrlLike(trimmed) ? trimmed : "";
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const text = getTextValue(item, seen);
      if (text) return text;
    }
    return "";
  }

  if (typeof value === "object") {
    for (const nestedValue of Object.values(value)) {
      const text = getTextValue(nestedValue, seen);
      if (text) return text;
    }
  }

  return "";
};

const findExactNestedTextByKeys = (node, keys, seen = new Set()) => {
  if (!node || seen.has(node)) return "";
  seen.add(node);

  if (Array.isArray(node)) {
    for (const item of node) {
      const text = findExactNestedTextByKeys(item, keys, seen);
      if (text) return text;
    }
    return "";
  }

  if (typeof node !== "object") {
    const text = getTextValue(node);
    return text;
  }

  for (const [key, value] of Object.entries(node)) {
    const normalizedKey = String(key).toLowerCase();
    if (keys.some((field) => normalizedKey === field.toLowerCase())) {
      const text = getTextValue(value, new Set());
      if (text) return text;
    }
  }

  for (const [, value] of Object.entries(node)) {
    const nestedText = findExactNestedTextByKeys(value, keys, seen);
    if (nestedText) return nestedText;
  }

  return "";
};

const findNestedTextByKeys = (node, keys, seen = new Set()) => {
  if (!node || seen.has(node)) return "";
  seen.add(node);

  if (Array.isArray(node)) {
    for (const item of node) {
      const text = findNestedTextByKeys(item, keys, seen);
      if (text) return text;
    }
    return "";
  }

  if (typeof node !== "object") return "";

  for (const [key, value] of Object.entries(node)) {
    const normalizedKey = String(key).toLowerCase();
    const isMatch = keys.some((field) => normalizedKey === field.toLowerCase());

    if (isMatch) {
      const exactNestedText = findExactNestedTextByKeys(value, keys, new Set());
      if (exactNestedText) return exactNestedText;

      const directText = getTextValue(value, new Set());
      if (directText) return directText;
    }

    const nestedText = findNestedTextByKeys(value, keys, seen);
    if (nestedText) return nestedText;
  }

  return "";
};

export const getAgentCity = (agent = {}) => {
  const cityCandidateKeys = [
    "city", "cityName", "city_name", "locationCity", "currentCity", "homeCity", "town", "district", "state",
    "province", "region", "area", "locality"
  ];

  const direct = cityCandidateKeys.map((key) => agent[key]).filter(Boolean);
  for (const value of direct) {
    const text = getTextValue(value);
    if (text) return text;
  }

  return findNestedTextByKeys(agent, cityCandidateKeys);
};

const getAddressFromCandidate = (value) => {
  if (!value) return "";

  if (typeof value === "string") return getTextValue(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      const text = getAddressFromCandidate(item);
      if (text) return text;
    }
    return "";
  }

  if (typeof value === "object") {
    const exactAddressKeys = [
      "address", "fullAddress", "full_address", "currentAddress", "permanentAddress", "residentAddress",
      "residentialAddress", "homeAddress", "streetAddress", "street", "officeAddress", "mailingAddress"
    ];

    for (const key of exactAddressKeys) {
      const directValue = value[key];
      const text = getTextValue(directValue);
      if (text) return text;
    }

    const nestedAddress = findExactNestedTextByKeys(value, exactAddressKeys, new Set());
    if (nestedAddress) return nestedAddress;

    const locationText = findExactNestedTextByKeys(value, ["city", "cityName", "town", "district", "state", "province", "region"], new Set());
    if (locationText && !/^(https?:\/\/|data:|blob:)/i.test(locationText)) {
      return "";
    }
  }

  return getTextValue(value);
};

export const getAgentAddress = (agent = {}) => {
  const addressCandidateKeys = [
    "address", "fullAddress", "full_address", "currentAddress", "permanentAddress", "residentAddress",
    "residentialAddress", "homeAddress", "streetAddress", "street", "officeAddress", "mailingAddress", "location"
  ];

  for (const key of addressCandidateKeys) {
    const value = agent[key];
    const text = key === "location" ? getAddressFromCandidate(value) : getTextValue(value);
    if (text) return text;
  }

  return findNestedTextByKeys(agent, addressCandidateKeys.filter((key) => key !== "location"));
};

export const getAgentDocuments = (agent = {}) => {
  const directDocValues = [
    agent.docs,
    agent.documents,
    agent.idDocs,
    agent.identityDocs,
    agent.verificationDocs,
    agent.cnicDocs,
    agent.nicDocs,
    agent.photoDocs,
    agent.idCardDocs,
    agent.identityDocuments,
    agent.cnicImages,
    agent.nicImages,
    agent.idImages,
    agent.identityPhotos,
    agent.selfieUrl,
    agent.selfieWithCardUrl,
    agent.liveSelfieUrl,
    agent.liveSelfieWithCardUrl,
  ].filter(Boolean);

  const flattened = directDocValues.flatMap((entry) => {
    if (Array.isArray(entry)) return entry;
    return [entry];
  });

  const normalizedDocs = flattened
    .map((item) => {
      if (typeof item === "string") {
        const isSelfie = /(selfie|liveselfie|facecard|withcard)/i.test(item);
        return { 
          name: isSelfie ? "Live Selfie with Card" : "Document", 
          type: isSelfie ? "SELFIE" : "CNIC", 
          previewUrl: item 
        };
      }
      if (item && typeof item === "object") {
        const previewUrl = resolveMediaUrl(item.previewUrl || item.url || item.secure_url || item.src || item.link || item.imageUrl || item.imageURL || item.photoURL || item.profilePic);
        if (!previewUrl) return null;
        const isSelfie = /(selfie|liveselfie|facecard|withcard)/i.test(item.name || item.label || item.type || previewUrl);
        return {
          name: item.name || item.label || (isSelfie ? "Live Selfie with Card" : "Document"),
          type: item.type || (isSelfie ? "SELFIE" : "CNIC"),
          previewUrl,
        };
      }
      return null;
    })
    .filter(Boolean);

  const frontUrls = collectUrlsByKey(agent, (key) => {
    const normalizedKey = String(key).toLowerCase();
    return /(front|fronturl|frontimage|cnicfront|nicfront|idfront|cardfront|idcardfront|idcardfronturl)/.test(normalizedKey);
  });

  const backUrls = collectUrlsByKey(agent, (key) => {
    const normalizedKey = String(key).toLowerCase();
    return /(back|backurl|backimage|cnicback|nicback|idback|cardback|idcardback|idcardbackurl)/.test(normalizedKey);
  });

  const selfieUrls = collectUrlsByKey(agent, (key) => {
    const normalizedKey = String(key).toLowerCase();
    return /(selfie|liveselfie|facecard|withcard|cardwithselfie)/.test(normalizedKey);
  });

  const allDocs = [...normalizedDocs];

  if (frontUrls[0] && !allDocs.some(d => d.previewUrl === frontUrls[0])) {
    allDocs.push({ name: "CNIC Front", type: "CNIC", previewUrl: frontUrls[0] });
  }
  if (backUrls[0] && !allDocs.some(d => d.previewUrl === backUrls[0])) {
    allDocs.push({ name: "CNIC Back", type: "CNIC", previewUrl: backUrls[0] });
  }
  if (selfieUrls[0] && !allDocs.some(d => d.previewUrl === selfieUrls[0])) {
    allDocs.push({ name: "Live Selfie with Card", type: "SELFIE", previewUrl: selfieUrls[0] });
  }

  const uniqueDocs = [];
  const urlsSeen = new Set();
  for (const docItem of allDocs) {
    if (docItem.previewUrl && !urlsSeen.has(docItem.previewUrl)) {
      urlsSeen.add(docItem.previewUrl);
      uniqueDocs.push(docItem);
    }
  }

  return uniqueDocs;
};

export default function AgentVerification() {
  const { toast, showToast } = useToast();
  const [agents, setAgents] = useState([]);
  const [requests, setRequests] = useState([]);
  // 🔧 FIX: reviews live in a SUBCOLLECTION (requests/{requestId}/reviews/{reviewId}),
  // not as fields on the top-level "requests" documents. A plain
  // collection(db, "requests") query never returns subcollection data, so ratings
  // were always missing. We now fetch all "reviews" subcollections in one go using
  // a Firestore collectionGroup query.
  const [reviews, setReviews] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState("");
  const [agentStatuses, setAgentStatuses] = useState({});
  const [docModal, setDocModal] = useState(null);
  const [profileImageModal, setProfileImageModal] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchAgents = async () => {
      try {
        setLoading(true);
        const [agentsSnapshot, requestsSnapshot, reviewsSnapshot] = await Promise.all([
          getDocs(query(collection(db, "users"), where("role", "==", "AGENT"))),
          getDocs(collection(db, "requests")),
          // 🔧 FIX: collectionGroup("reviews") pulls every "reviews" subcollection
          // document across ALL requests, regardless of which request it belongs to.
          getDocs(collectionGroup(db, "reviews")),
        ]);

        const agentsList = agentsSnapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() }));
        setAgents(agentsList);
        setRequests(requestsSnapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        setReviews(reviewsSnapshot.docs.map((d) => ({ firestoreId: d.id, ...d.data() })));
        if (agentsList.length > 0) setSelectedAgent(agentsList[0]);
      } catch (error) {
        console.log("Error fetching agents:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgents();
  }, []);

  const handleApprove = async () => {
    if (!selectedAgent) return;
    try {
      await updateDoc(doc(db, "users", selectedAgent.firestoreId), { status: "VERIFIED", verified: true });
      setAgentStatuses({ ...agentStatuses, [selectedAgent.firestoreId]: "VERIFIED" });
      showToast(`${selectedAgent.name || "Agent"} has been approved.`, "success");
      logActivity(`${selectedAgent.name || "An agent"} was verified`);
    } catch (error) {
      console.log("Error approving agent:", error);
      showToast("Failed to approve agent.", "error");
    }
  };

  const handleReject = async () => {
    if (!selectedAgent) return;
    try {
      await updateDoc(doc(db, "users", selectedAgent.firestoreId), { status: "REJECTED", verified: false });
      setAgentStatuses({ ...agentStatuses, [selectedAgent.firestoreId]: "REJECTED" });
      showToast(`${selectedAgent.name || "Agent"} has been rejected.`, "error");
      logActivity(`${selectedAgent.name || "An agent"} was rejected`);
    } catch (error) {
      console.log("Error rejecting agent:", error);
      showToast("Failed to reject agent.", "error");
    }
  };

  const normalizeStatus = (value) => String(value || "PENDING").toUpperCase();
  const isApprovedStatus = (value) => ["VERIFIED", "APPROVED"].includes(normalizeStatus(value));

  const filteredAgents = agents.filter((a) => !search || `${a.name || ""} ${a.email || ""}`.toLowerCase().includes(search.toLowerCase()));
  const currentStatus = selectedAgent ? (agentStatuses[selectedAgent.firestoreId] || selectedAgent.status || "PENDING") : "";
  const pendingCount = agents.filter((a) => !agentStatuses[a.firestoreId] && normalizeStatus(a.status) === "PENDING").length;
  const isDecided = selectedAgent && !!agentStatuses[selectedAgent.firestoreId];

  const renderStars = (rating) => {
    const safeRating = Math.max(0, Math.min(5, Number(rating) || 0));
    return Array.from({ length: 5 }, (_, index) => (
      <span key={index} className={index < Math.round(safeRating) ? "text-amber-400" : "text-slate-300"}>★</span>
    ));
  };

  // 🔧 FIX: match reviews to the selected agent directly by agentId (that's how
  // the "reviews" subcollection documents store the relationship — see screenshot:
  // agentId, buyerId, feedback, rating, requestId, timestamp are all flat fields).
  const selectedAgentReviewsSummary = selectedAgent
    ? buildAgentReviewSummary(selectedAgent, reviews.filter((review) => {
        const agentId = selectedAgent.uid || selectedAgent.firestoreId;
        return review.agentId === agentId;
      }))
    : { totalReviews: 0, averageRating: 0, latestReview: null, reviews: [] };

  // 🔥 FIRESTORE FALLBACK FOR RATINGS & REVIEWS COUNT
  const finalTotalReviews = selectedAgentReviewsSummary.totalReviews || Number(selectedAgent?.reviewsCount || selectedAgent?.ratingCount || 0);
  const finalAverageRating = selectedAgentReviewsSummary.totalReviews > 0 
    ? selectedAgentReviewsSummary.averageRating 
    : Number(selectedAgent?.rating || selectedAgent?.averageRating || 0);

  return (
    <Layout title="Agent Verification" search={search} onSearchChange={setSearch} searchPlaceholder="Search applications...">
      <Toast toast={toast} />

      {docModal && (
        <Modal title={docModal.name || "Document"} subtitle={docModal.type} onClose={() => setDocModal(null)} maxWidth="max-w-2xl">
          {docModal.previewUrl ? (
            <img src={docModal.previewUrl} className="w-full rounded-2xl object-contain max-h-[65vh]" alt={docModal.name} />
          ) : (
            <EmptyState icon={FileText} title="No preview available" />
          )}
        </Modal>
      )}

      {profileImageModal && (
        <Modal title="Agent Profile Photo" onClose={() => setProfileImageModal(null)} maxWidth="max-w-xl">
          <img src={profileImageModal} className="w-full rounded-2xl object-contain max-h-[70vh]" alt="Agent profile" />
        </Modal>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-ink-900">Agent Verification</h1>
        <p className="text-sm text-slate-400 mt-1">Review agent identities, documents and approve platform access.</p>
      </div>

      {loading ? (
        <LoadingRows label="Loading agent applications..." />
      ) : agents.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No agents have registered yet" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5">
          {/* Applications list */}
          <div className="bg-white rounded-2.5xl border border-slate-100 shadow-soft flex flex-col overflow-hidden lg:max-h-[calc(100vh-140px)]">
            <div className="px-4 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-ink-900">Applications</h2>
              <p className="text-xs text-slate-400 mt-0.5">{pendingCount} awaiting review · {agents.length} total</p>
            </div>
            <div className="flex-1 overflow-y-auto">
              {filteredAgents.map((agent) => {
                const st = agentStatuses[agent.firestoreId] || agent.status || "PENDING";
                const isActive = selectedAgent?.firestoreId === agent.firestoreId;
                return (
                  <div key={agent.firestoreId}
                    onClick={() => { setSelectedAgent(agent); setNotes(""); }}
                    className={`flex items-start gap-3 px-4 py-3.5 border-b border-slate-50 cursor-pointer transition-all hover:bg-brand-50/50 ${isActive ? "bg-brand-50 border-l-[3px] border-l-brand-500" : ""}`}>
                    <Avatar name={agent.name} photoURL={getAgentPhoto(agent)} size={38} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-ink-900 truncate">{agent.name || "—"}</p>
                      <p className="text-xs text-slate-400 truncate">{agent.email || "—"}</p>
                      <div className="mt-1"><Badge tone={statusTone(normalizeStatus(st), STATUS_TONE)}>{normalizeStatus(st)}</Badge></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Profile / ID card */}
          <div className="flex flex-col gap-5">
            {/* ID Card */}
            <div className="rounded-3xl overflow-hidden shadow-card" style={{ background: "linear-gradient(135deg, #171c36 0%, #0b0f19 100%)" }}>
              <div className="p-6 flex items-start justify-between gap-4">
                <div className="flex items-center gap-2 text-indigo-300/70">
                  <IdCard size={16} />
                  <span className="text-[10px] font-bold tracking-[0.16em]">TRUSTBUY VERIFIED AGENT ID</span>
                </div>
                <Badge tone={statusTone(normalizeStatus(currentStatus), STATUS_TONE)} dot>{normalizeStatus(currentStatus)}</Badge>
              </div>
              <div className="px-6 pb-6 flex items-center gap-5">
                {getAgentPhoto(selectedAgent) ? (
                  <img
                    src={getAgentPhoto(selectedAgent)}
                    alt={selectedAgent.name}
                    className="w-24 h-24 rounded-2xl object-cover ring-4 ring-white/10 cursor-pointer"
                    onClick={() => setProfileImageModal(getAgentPhoto(selectedAgent))}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/tbLogo.png";
                    }}
                  />
                ) : (
                  <div
                    className="w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-extrabold text-white cursor-pointer"
                    style={{ background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)" }}
                    onClick={() => setProfileImageModal(getAgentPhoto(selectedAgent) || "")}
                  >
                    {selectedAgent.name ? selectedAgent.name.slice(0, 2).toUpperCase() : "?"}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-2xl font-extrabold text-white truncate">{selectedAgent.name || "Unnamed Agent"}</h2>
                  <p className="text-sm text-indigo-200/70 truncate">{selectedAgent.email}</p>
                  <div className="flex items-center gap-1.5 mt-2 text-indigo-300/60 text-xs font-mono">
                    <Fingerprint size={13} />
                    {(selectedAgent.uid || selectedAgent.firestoreId || "").slice(0, 24)}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
                <p className="text-[11px] font-bold text-slate-400 tracking-wide mb-3">CONTACT DETAILS</p>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0"><Mail size={14} /></div>
                    <div className="min-w-0"><p className="text-xs text-slate-400">Email</p><p className="text-sm font-semibold text-ink-900 truncate">{selectedAgent.email || "—"}</p></div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0"><Phone size={14} /></div>
                    <div className="min-w-0"><p className="text-xs text-slate-400">Phone</p><p className="text-sm font-semibold text-ink-900">{selectedAgent.phone || selectedAgent.mobile || "—"}</p></div>
                  </div>
                  <div><p className="text-xs text-slate-400">City</p><p className="text-sm font-semibold text-ink-900">{getAgentCity(selectedAgent) || "—"}</p></div>
                  <div><p className="text-xs text-slate-400">Address</p><p className="text-sm font-semibold text-ink-900">{getAgentAddress(selectedAgent) || "—"}</p></div>
                </div>
              </div>
              <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
                <p className="text-[11px] font-bold text-slate-400 tracking-wide mb-3">PROFESSIONAL INFO</p>
                <div className="flex flex-col gap-3">
                  <div><p className="text-xs text-slate-400">Registered UID</p><p className="text-sm font-semibold text-ink-900 font-mono">{(selectedAgent.uid || selectedAgent.firestoreId || "").slice(0, 18)}...</p></div>
                  <div><p className="text-xs text-slate-400">Application Status</p><p className="text-sm font-semibold text-ink-900">{selectedAgent.status || "pending"}</p></div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
              <div className="flex items-center justify-between gap-3 mb-3">
                <p className="text-sm font-bold text-ink-900">Buyer Ratings</p>
                <Badge tone="blue">{finalTotalReviews} reviews</Badge>
              </div>

              {finalTotalReviews === 0 ? (
                <p className="text-sm text-slate-500">No buyer ratings or reviews have been submitted for this agent yet.</p>
              ) : (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex items-center gap-1 text-lg">{renderStars(finalAverageRating)}</div>
                    <span className="text-2xl font-extrabold text-ink-900">{finalAverageRating.toFixed(1)}</span>
                  </div>
                  {selectedAgentReviewsSummary.latestReview ? (
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center gap-2 mb-1 text-amber-500">
                        <Star size={14} fill="currentColor" />
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Latest feedback</span>
                      </div>
                      <p className="text-sm text-slate-700">“{selectedAgentReviewsSummary.latestReview.review || "Buyer left a rating without a comment."}”</p>
                    </div>
                  ) : (selectedAgent?.latestReviewComment || selectedAgent?.feedback) ? (
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center gap-2 mb-1 text-amber-500">
                        <Star size={14} fill="currentColor" />
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Latest feedback</span>
                      </div>
                      <p className="text-sm text-slate-700">“{selectedAgent.latestReviewComment || selectedAgent.feedback}”</p>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            {getAgentDocuments(selectedAgent).length > 0 && (
              <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
                <p className="text-sm font-bold text-ink-900 mb-4">Uploaded Documents</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {getAgentDocuments(selectedAgent).map((docItem, i) => (
                    <div key={`${docItem.name}-${i}`} onClick={() => setDocModal(docItem)}
                      className="border border-slate-200 rounded-xl overflow-hidden cursor-pointer hover:shadow-soft hover:border-brand-300 transition-all">
                      <div className="h-28 bg-slate-50 flex items-center justify-center overflow-hidden">
                        {docItem.previewUrl ? (
                          <img src={docItem.previewUrl} className="w-full h-full object-cover" alt={docItem.name} />
                        ) : (
                          <FileText size={28} className="text-slate-300" />
                        )}
                      </div>
                      <div className="flex items-center justify-between px-2.5 py-2 bg-white border-t border-slate-100">
                        <p className="text-xs text-slate-600 font-medium truncate flex-1">{docItem.name}</p>
                        <span className="text-[10px] font-bold text-slate-400 ml-1">{docItem.type}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-2.5xl p-5 border border-slate-100 shadow-soft">
              <p className="text-sm font-bold text-ink-900 mb-3">Verification Notes</p>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add internal review notes here..."
                className="w-full h-24 px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 outline-none resize-none focus:border-brand-400 focus:ring-4 focus:ring-brand-50 bg-slate-50 focus:bg-white transition-all" />
            </div>

            {!isDecided ? (
              <div className="flex gap-3">
                <Button variant="success" size="lg" className="flex-1" onClick={handleApprove}><ShieldCheck size={16} /> Approve Agent</Button>
                <Button variant="danger" size="lg" className="flex-1" onClick={handleReject}><ShieldX size={16} /> Reject Application</Button>
              </div>
            ) : (
              <div className={`w-full py-4 rounded-2xl text-white text-sm font-bold text-center flex items-center justify-center gap-2 ${currentStatus === "VERIFIED" ? "bg-emerald-500" : "bg-rose-500"}`}>
                {isApprovedStatus(currentStatus) ? <ShieldCheck size={16} /> : <ShieldX size={16} />}
                {isApprovedStatus(currentStatus) ? "Agent Approved" : "Application Rejected"}
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}