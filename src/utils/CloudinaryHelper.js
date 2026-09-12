// Uploads a file to Cloudinary using an UNSIGNED upload preset.
// This is the standard safe pattern for uploading directly from the browser
// (admin panel) without exposing your Cloudinary API secret.
//
// SETUP REQUIRED (one-time, in your Cloudinary dashboard):
// 1. Go to https://console.cloudinary.com/ -> Settings -> Upload
// 2. Under "Upload presets", click "Add upload preset"
// 3. Set "Signing Mode" to "Unsigned", give it a name, Save
// 4. Copy your "Cloud name" from the dashboard home page
// 5. Create a file named ".env" in the project root (same level as package.json)
//    with these two lines:
//      REACT_APP_CLOUDINARY_CLOUD_NAME=your_cloud_name_here
//      REACT_APP_CLOUDINARY_UPLOAD_PRESET=your_unsigned_preset_name_here
// 6. Restart `npm start` after creating/editing .env (CRA only reads env vars on startup)

const CLOUD_NAME = process.env.REACT_APP_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET;

async function prepareImageForUpload(file) {
  if (!file || !file.type || !file.type.startsWith("image/")) return file;
  if (file.size < 500 * 1024) return file;
  if (typeof window === "undefined" || typeof document === "undefined") return file;
  if (typeof Image === "undefined") return file;

  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.readAsDataURL(file);
    });

    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = dataUrl;
    });

    const maxSize = 1200;
    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => {
      canvas.toBlob(resolve, file.type || "image/jpeg", 0.82);
    });

    if (!blob || blob.size >= file.size) return file;

    return new File([blob], file.name || "profile-image.jpg", {
      type: blob.type || file.type,
      lastModified: Date.now(),
    });
  } catch (error) {
    console.warn("Image optimization skipped:", error);
    return file;
  }
}

async function uploadToFirebaseStorage(file) {
  try {
    const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");
    const { storage } = await import("../firebase/config");

    const safeName = (file.name || "profile-image").replace(/[^a-zA-Z0-9_.-]/g, "_");
    const storageRef = ref(storage, `trustbuy_media/${Date.now()}_${safeName}`);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  } catch (error) {
    console.error("Firebase Storage upload failed:", error);
    return null;
  }
}

async function uploadToCloudinaryWithTimeout(file) {
  if (!CLOUD_NAME || !UPLOAD_PRESET) return null;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData, signal: controller.signal }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Cloudinary upload failed:", errorData);
      return null;
    }

    const data = await response.json();
    return data.secure_url || null;
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Uploads a single file (image) and returns a public URL.
 * Firebase Storage is the primary upload path for this app because it is faster and more reliable.
 * Cloudinary is kept as a secondary option when the Firebase path is unavailable.
 */
export async function uploadToCloudinary(file) {
  if (!file) return null;

  const optimizedFile = await prepareImageForUpload(file);

  const firebaseUrl = await uploadToFirebaseStorage(optimizedFile);
  if (firebaseUrl) return firebaseUrl;

  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    console.warn(
      "Cloudinary is not configured. Firebase Storage upload failed. " +
      "Add REACT_APP_CLOUDINARY_CLOUD_NAME and REACT_APP_CLOUDINARY_UPLOAD_PRESET to a .env file to enable Cloudinary."
    );
    return null;
  }

  return uploadToCloudinaryWithTimeout(optimizedFile);
}
