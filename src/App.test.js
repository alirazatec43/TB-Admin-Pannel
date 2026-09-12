import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import Login from "./pages/Login";
import { getAgentPhoto, getAgentDocuments, getAgentCity, getAgentAddress } from "./pages/AgentVerification";
import { persistAdminProfile } from "./hooks/useAdminProfile";

jest.mock("firebase/storage", () => ({
  ref: jest.fn(() => ({ path: "trustbuy_media/mock" })),
  uploadBytes: jest.fn(() => Promise.resolve()),
  getDownloadURL: jest.fn(() => Promise.resolve("https://firebasestorage.googleapis.com/mock/profile.jpg")),
}));

jest.mock("./firebase/config", () => ({
  storage: { name: "mock-storage" },
}));

const { uploadToCloudinary } = require("./utils/CloudinaryHelper");

// Smoke test only — full app requires a live Firebase session.
test("app module loads without crashing", () => {
  expect(App).toBeDefined();
});

test("login form loads with the default admin credentials", () => {
  render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>
  );

  expect(screen.getByDisplayValue("trustbuyapp03@gmail.com")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Tru$tBuy@123")).toBeInTheDocument();
});

test("agent profile and CNIC URLs resolve from real Firestore field variants", () => {
  const agent = {
    name: "Ali Khan",
    profilePic: { url: "https://cdn.example.com/profile.jpg" },
    documents: {
      front: { url: "https://cdn.example.com/front.jpg" },
      back: { url: "https://cdn.example.com/back.jpg" },
    },
  };

  expect(getAgentPhoto(agent)).toBe("https://cdn.example.com/profile.jpg");
  expect(getAgentDocuments(agent)).toEqual([
    { name: "CNIC Front", type: "CNIC", previewUrl: "https://cdn.example.com/front.jpg" },
    { name: "CNIC Back", type: "CNIC", previewUrl: "https://cdn.example.com/back.jpg" },
  ]);
});

test("agent profile and CNIC URLs resolve from deeply nested real-world object shapes", () => {
  const agent = {
    name: "Sara Ali",
    verification: {
      profile: { imageUrl: "https://cdn.example.com/sara.png" },
      identity: {
        cnicFront: { secure_url: "https://cdn.example.com/sara-front.png" },
        cnicBack: { secure_url: "https://cdn.example.com/sara-back.png" },
      },
    },
  };

  expect(getAgentPhoto(agent)).toBe("https://cdn.example.com/sara.png");
  expect(getAgentDocuments(agent)).toEqual([
    { name: "CNIC Front", type: "CNIC", previewUrl: "https://cdn.example.com/sara-front.png" },
    { name: "CNIC Back", type: "CNIC", previewUrl: "https://cdn.example.com/sara-back.png" },
  ]);
});

test("agent resolver matches the exact Firestore field names from the real admin record", () => {
  const agent = {
    name: "Dr Subashi",
    profileImageUrl: "https://res.cloudinary.com/twsvrcfg/image/upload/v123/profile.jpg",
    idCardFrontUrl: "https://res.cloudinary.com/twsvrcfg/image/upload/v123/front.jpg",
    idCardBackUrl: "https://res.cloudinary.com/twsvrcfg/image/upload/v123/back.jpg",
    city: "Lahore",
    address: "Model Town, Lahore",
  };

  expect(getAgentPhoto(agent)).toBe("https://res.cloudinary.com/twsvrcfg/image/upload/v123/profile.jpg");
  expect(getAgentDocuments(agent)).toEqual([
    { name: "CNIC Front", type: "CNIC", previewUrl: "https://res.cloudinary.com/twsvrcfg/image/upload/v123/front.jpg" },
    { name: "CNIC Back", type: "CNIC", previewUrl: "https://res.cloudinary.com/twsvrcfg/image/upload/v123/back.jpg" },
  ]);
  expect(getAgentCity(agent)).toBe("Lahore");
  expect(getAgentAddress(agent)).toBe("Model Town, Lahore");
});

test("agent city and address resolve from nested location objects", () => {
  const agent = {
    name: "Hamza",
    location: {
      city: "Karachi",
      address: "Clifton Block 5",
    },
  };

  expect(getAgentCity(agent)).toBe("Karachi");
  expect(getAgentAddress(agent)).toBe("Clifton Block 5");
});

test("profile image upload prefers Firebase Storage for reliable admin uploads", async () => {
  jest.resetModules();
  process.env.REACT_APP_CLOUDINARY_CLOUD_NAME = "twsvrcfg";
  process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET = "admin_pannel";

  const { uploadToCloudinary: uploadToCloudinaryFresh } = require("./utils/CloudinaryHelper");
  const file = new File(["image-bytes"], "avatar.png", { type: "image/png" });

  const result = await uploadToCloudinaryFresh(file);

  expect(result).toBe("https://firebasestorage.googleapis.com/mock/profile.jpg");
});

test("admin profile cache updates immediately after a profile photo upload", () => {
  const updateEvent = jest.fn();
  window.addEventListener("trustbuy-admin-profile-update", updateEvent);

  persistAdminProfile({ name: "TrustBuy Admin", photo: "https://example.com/admin.png" });

  const saved = JSON.parse(localStorage.getItem("trustbuy_admin_profile"));
  expect(saved).toEqual({ name: "TrustBuy Admin", photo: "https://example.com/admin.png" });
  expect(updateEvent).toHaveBeenCalled();

  window.removeEventListener("trustbuy-admin-profile-update", updateEvent);
});

test("admin profile cache merges saved values instead of wiping the photo during partial updates", () => {
  const previous = { name: "TrustBuy Admin", photo: "https://example.com/old-photo.png" };
  localStorage.setItem("trustbuy_admin_profile", JSON.stringify(previous));

  persistAdminProfile({ name: "TrustBuy Admin" });

  const saved = JSON.parse(localStorage.getItem("trustbuy_admin_profile"));
  expect(saved).toEqual({ name: "TrustBuy Admin", photo: "https://example.com/old-photo.png" });
});
