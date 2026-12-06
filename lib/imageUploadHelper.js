import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_EXTENSIONS = new Set(["jpg", "png", "webp", "gif"]);
const MAX_BASE64_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const hasValidImageMagicBytes = (buffer, ext) => {
  if (!buffer || buffer.length < 12) return false;
  if (ext === "png") {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === "jpg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === "gif") {
    const header = buffer.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (ext === "webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
};

/**
 * Persists a base64 data-URI image to `public/uploads/` or passes through
 * an existing `/uploads/...` or `http(s)://` URL. Disallows SVG/executable types.
 *
 * @param {string} imageData
 * @param {string} [prefix="image"]
 * @returns {string|null}
 */
export const saveImageIfBase64 = (imageData, prefix = "image") => {
  if (!imageData || typeof imageData !== "string") return null;
  const trimmed = imageData.trim();

  if (!trimmed.startsWith("data:image/")) {
    if (trimmed.startsWith("/uploads/") || /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return null;
  }

  try {
    const matches = trimmed.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;

    let ext = matches[1].toLowerCase();
    if (ext === "jpeg") ext = "jpg";
    // Disallow SVG or executable formats to prevent Stored XSS
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      return null;
    }

    const buffer = Buffer.from(matches[2], "base64");
    if (buffer.length === 0 || buffer.length > MAX_BASE64_IMAGE_BYTES) {
      return null;
    }
    if (!hasValidImageMagicBytes(buffer, ext)) {
      return null;
    }

    const uploadsDir = path.join(__dirname, "../public/uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const fileName = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
    return `/uploads/${fileName}`;
  } catch (err) {
    console.error(`Error saving ${prefix}:`, err);
    return null;
  }
};

export const saveAvatarIfBase64 = (avatarData) => saveImageIfBase64(avatarData, "avatar");
