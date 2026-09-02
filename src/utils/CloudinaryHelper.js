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

/**
 * Uploads a single file (image) to Cloudinary and returns the hosted URL.
 * @param {File} file - the file selected via an <input type="file"> element
 * @returns {Promise<string|null>} the secure_url of the uploaded asset, or null on failure
 */
export async function uploadToCloudinary(file) {
  if (!file) return null;

  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    console.error(
      "Cloudinary is not configured. Add REACT_APP_CLOUDINARY_CLOUD_NAME and " +
      "REACT_APP_CLOUDINARY_UPLOAD_PRESET to a .env file at the project root, then restart npm start."
    );
    return null;
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData }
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
  }
}
