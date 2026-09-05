export interface ProcessedImage {
  base64Data: string;
  mimeType: string;
  byteSize: number;
}

const SUPPORTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp"
]);

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15MB max limit

/**
 * Validates, cleans, and extracts metadata from a raw base64 image or data URL
 */
export function processBase64Image(rawInput: string, fallbackMimeType: string = "image/png"): ProcessedImage {
  if (!rawInput || typeof rawInput !== "string") {
    throw new Error("Invalid image input: base64 string required");
  }

  let mimeType = fallbackMimeType;
  let base64Data = rawInput.trim();

  // Handle Data URL format: data:image/png;base64,iVBORw0KGgo...
  if (base64Data.startsWith("data:")) {
    const commaIndex = base64Data.indexOf(",");
    if (commaIndex !== -1) {
      const header = base64Data.slice(0, commaIndex);
      base64Data = base64Data.slice(commaIndex + 1);

      const mimeMatch = header.match(/^data:([^;]+);base64/);
      if (mimeMatch && mimeMatch[1]) {
        mimeType = mimeMatch[1].toLowerCase();
      }
    }
  }

  // Normalize jpg to jpeg
  if (mimeType === "image/jpg") {
    mimeType = "image/jpeg";
  }

  if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
    throw new Error(`Unsupported image MIME type: ${mimeType}. Supported: PNG, JPEG, WEBP`);
  }

  // Remove any whitespace or newlines inside base64 string
  base64Data = base64Data.replace(/\s/g, "");

  // Calculate approximate decoded byte size
  // 4 base64 chars = 3 bytes
  const padding = (base64Data.match(/=+$/) || [""])[0].length;
  const byteSize = (base64Data.length * 3) / 4 - padding;

  if (byteSize <= 0) {
    throw new Error("Base64 image buffer is empty");
  }

  if (byteSize > MAX_IMAGE_SIZE_BYTES) {
    throw new Error(`Image size exceeds maximum limit of 15MB (Current: ${(byteSize / (1024 * 1024)).toFixed(2)}MB)`);
  }

  return {
    base64Data,
    mimeType,
    byteSize
  };
}
