import { normalizeReviewRecord, buildReviewSummary, extractReviewRecordsFromValue } from "./reviewHelpers";

test("extracts review records from nested request data and computes an average rating", () => {
  const request = {
    buyerId: "buyer_1",
    agentId: "agent_7",
    itemName: "Laptop",
    rating: 4,
    review: "Good communication and quick delivery.",
    createdAt: { toDate: () => new Date("2024-01-01T00:00:00Z") },
  };

  const records = extractReviewRecordsFromValue(request);
  expect(records).toHaveLength(1);
  expect(normalizeReviewRecord(records[0])).toMatchObject({
    agentId: "agent_7",
    buyerId: "buyer_1",
    rating: 4,
    review: "Good communication and quick delivery.",
  });

  const summary = buildReviewSummary(records);
  expect(summary.averageRating).toBe(4);
  expect(summary.totalReviews).toBe(1);
  expect(summary.latestReview.review).toBe("Good communication and quick delivery.");
});

test("handles nested review objects with alternate Firestore field names", () => {
  const request = {
    buyer: { uid: "buyer_9" },
    agent: { uid: "agent_3" },
    feedback: {
      rating: "5",
      comment: "Excellent work.",
      timestamp: { toDate: () => new Date("2024-02-02T12:00:00Z") },
    },
  };

  const records = extractReviewRecordsFromValue(request);
  expect(records).toHaveLength(1);
  expect(normalizeReviewRecord(records[0])).toMatchObject({
    agentId: "agent_3",
    buyerId: "buyer_9",
    rating: 5,
    review: "Excellent work.",
  });
});
