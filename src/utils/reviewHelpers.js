const NUMBER_KEYS = ["rating", "stars", "score", "averageRating", "value"];
const REVIEW_KEYS = ["review", "comment", "feedback", "message", "note", "remarks", "testimonial"];
const BUYER_KEYS = ["buyerId", "buyer_uid", "buyerUid", "buyer", "userId", "reviewerId", "user_uid", "uid"];
const AGENT_KEYS = ["agentId", "agent_uid", "agentUid", "agent", "providerId", "agentUserId", "agent_id"];
const DATE_KEYS = ["createdAt", "timestamp", "date", "reviewedAt", "updatedAt", "time"];

const toNumber = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
};

const pickFirstFrom = (source, keys) => {
  if (!source || typeof source !== "object") return undefined;

  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null && source[key] !== "") return source[key];
  }

  for (const [key, value] of Object.entries(source)) {
    const lowerKey = key.toLowerCase();
    const match = keys.find((candidate) => candidate.toLowerCase() === lowerKey);
    if (match && value !== undefined && value !== null && value !== "") return value;
  }

  return undefined;
};

const resolveText = (value) => {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const directText = pickFirstFrom(value, ["text", "message", "comment", "review", "feedback", "description", "note"]);
    if (typeof directText === "string") return directText.trim();
    if (value.name) return String(value.name).trim();
  }
  return "";
};

const resolveRating = (value) => {
  if (value === undefined || value === null || value === "") return 0;

  if (typeof value === "object") {
    const found = pickFirstFrom(value, NUMBER_KEYS.concat(["ratingValue", "starsCount", "scoreValue"]));
    if (found !== undefined) return Math.min(5, Math.max(0, toNumber(found)));
  }

  const numeric = toNumber(value);
  return Math.min(5, Math.max(0, numeric));
};

const resolveDate = (value) => {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const normalizeReviewRecord = (record = {}) => {
  const candidate = record && typeof record === "object" ? record : {};

  const buyerId = pickFirstFrom(candidate, BUYER_KEYS);
  const agentId = pickFirstFrom(candidate, AGENT_KEYS);
  const ratingValue = pickFirstFrom(candidate, NUMBER_KEYS) ?? pickFirstFrom(candidate, ["average", "overallRating"]);
  const reviewText = resolveText(
    pickFirstFrom(candidate, REVIEW_KEYS) ??
    candidate.reviewText ??
    candidate.commentText ??
    candidate.feedbackText ??
    candidate.messageText
  );

  const normalized = {
    buyerId: buyerId && typeof buyerId === "object" ? buyerId.uid || buyerId.id || buyerId.firestoreId || "" : String(buyerId || ""),
    agentId: agentId && typeof agentId === "object" ? agentId.uid || agentId.id || agentId.firestoreId || "" : String(agentId || ""),
    rating: Math.min(5, Math.max(0, resolveRating(ratingValue))),
    review: reviewText,
    createdAt: resolveDate(pickFirstFrom(candidate, DATE_KEYS) ?? candidate.created_at ?? candidate.reviewedAt ?? candidate.timestamp ?? candidate.date) || null,
    raw: candidate,
  };

  if (!normalized.buyerId && typeof candidate.buyer === "object" && candidate.buyer) {
    normalized.buyerId = String(candidate.buyer.uid || candidate.buyer.id || candidate.buyer.firestoreId || "");
  }
  if (!normalized.agentId && typeof candidate.agent === "object" && candidate.agent) {
    normalized.agentId = String(candidate.agent.uid || candidate.agent.id || candidate.agent.firestoreId || "");
  }

  return normalized;
};

export const extractReviewRecordsFromValue = (value) => {
  if (!value) return [];

  const records = [];
  const seenReviewPayloads = new Set();

  const hasScalarReviewFields = (node) => {
    if (!node || typeof node !== "object") return false;
    return NUMBER_KEYS.some((key) => typeof node[key] === "number" || typeof node[key] === "string") ||
      REVIEW_KEYS.some((key) => typeof node[key] === "string" && node[key].trim());
  };

  const getNestedReviewObject = (node, seen = new Set()) => {
    if (!node || typeof node !== "object" || seen.has(node)) return null;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const item of node) {
        const nested = getNestedReviewObject(item, seen);
        if (nested) return nested;
      }
      return null;
    }

    if (hasScalarReviewFields(node)) return node;

    for (const [key, child] of Object.entries(node)) {
      if (key === "buyer" || key === "agent" || key === "buyerId" || key === "agentId") continue;
      const nested = getNestedReviewObject(child, seen);
      if (nested) return nested;
    }

    return null;
  };

  const collect = (node, parentBuyerId = "", parentAgentId = "", seen = new Set()) => {
    if (!node || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      node.forEach((item) => collect(item, parentBuyerId, parentAgentId, seen));
      return;
    }

    const buyerId = pickFirstFrom(node, BUYER_KEYS) || parentBuyerId;
    const agentId = pickFirstFrom(node, AGENT_KEYS) || parentAgentId;
    const reviewPayload = getNestedReviewObject(node, new Set()) || (hasScalarReviewFields(node) ? node : null);

    if (reviewPayload) {
      const isWrapperObject = reviewPayload !== node && Object.keys(node).some((key) => ["buyer", "agent", "buyerId", "agentId"].includes(key));

      if (!isWrapperObject) {
        const candidate = normalizeReviewRecord(reviewPayload);
        const normalizedBuyerId = String(candidate.buyerId || buyerId || "");
        const normalizedAgentId = String(candidate.agentId || agentId || "");
        const merged = {
          ...candidate,
          buyerId: normalizedBuyerId,
          agentId: normalizedAgentId,
        };

        const hasSignal = merged.rating > 0 || Boolean(merged.review);
        const signature = `${normalizedBuyerId}|${normalizedAgentId}|${merged.rating}|${String(merged.review || "").trim()}|${merged.createdAt ? merged.createdAt.toISOString() : ""}`;
        if (hasSignal && !seenReviewPayloads.has(signature)) {
          seenReviewPayloads.add(signature);
          records.push(merged);
        }
      }
    }

    for (const [key, child] of Object.entries(node)) {
      if (!child || typeof child !== "object") continue;
      if (key === "buyer" || key === "agent") continue;

      const nextBuyer = buyerId && typeof buyerId === "object" ? buyerId.uid || buyerId.id || buyerId.firestoreId || "" : buyerId || pickFirstFrom(child, BUYER_KEYS) || (key === "buyer" ? pickFirstFrom(child, BUYER_KEYS) : "");
      const nextAgent = agentId && typeof agentId === "object" ? agentId.uid || agentId.id || agentId.firestoreId || "" : agentId || pickFirstFrom(child, AGENT_KEYS) || (key === "agent" ? pickFirstFrom(child, AGENT_KEYS) : "");
      collect(child, nextBuyer, nextAgent, seen);
    }
  };

  collect(value);

  return records.filter((record) => record && (record.agentId || record.buyerId || record.rating > 0 || record.review));
};

export const buildReviewSummary = (records = []) => {
  const normalized = records.map((record) => normalizeReviewRecord(record)).filter((record) => record && (record.rating > 0 || record.review));

  if (normalized.length === 0) {
    return {
      totalReviews: 0,
      averageRating: 0,
      latestReview: null,
      reviews: [],
    };
  }

  const totalReviews = normalized.length;
  const averageRating = normalized.reduce((sum, record) => sum + Number(record.rating || 0), 0) / totalReviews;
  const latestReview = [...normalized].sort((a, b) => {
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return dateB - dateA;
  })[0] || null;

  return {
    totalReviews,
    averageRating: Number(averageRating.toFixed(1)),
    latestReview,
    reviews: normalized,
  };
};

export const buildAgentReviewSummary = (agent = {}, extraRecords = []) => {
  const directRecords = extractReviewRecordsFromValue(agent.reviews)
    .concat(extractReviewRecordsFromValue(agent.ratings))
    .concat(extractReviewRecordsFromValue(agent.feedback))
    .concat(extractReviewRecordsFromValue(agent.reviewHistory))
    .concat(extractReviewRecordsFromValue(agent.ratingHistory))
    .concat(extractReviewRecordsFromValue(agent.testimonials));

  // 🔧 FIX: extraRecords ab raw Firestore "requests" docs hain (poore document,
  // review sirf kisi nested field ke andar ho sakti hai jaise request.feedback.rating).
  // Pehle ye seedha normalizeReviewRecord tak ja rahe the jo sirf TOP-LEVEL fields
  // parhta hai, is liye nested rating/review miss ho rahi thi aur review card khaali
  // (0 reviews) show ho raha tha. Ab har record ko pehle extractReviewRecordsFromValue
  // se deep-scan karwaya ja raha hai, jaisa agent.reviews / agent.feedback ke sath
  // pehle se ho raha hai.
  const extractedExtraRecords = extraRecords.flatMap((record) => extractReviewRecordsFromValue(record));

  const records = directRecords
    .concat(extractedExtraRecords)
    .filter((record) => !record.agentId || record.agentId === String(agent.uid || agent.firestoreId || ""));

  return buildReviewSummary(records);
};