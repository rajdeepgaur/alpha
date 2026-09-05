/**
 * Pure Node.js PNG icon generator for Alpha Chrome Extension.
 * Generates crisp Alpha branded icons at 16x16, 32x32, 48x48, and 128x128.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ICONS_DIR = path.resolve(__dirname, "../icons");

// CRC32 implementation for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    if (c & 1) {
      c = 0xedb88320 ^ (c >>> 1);
    } else {
      c = c >>> 1;
    }
  }
  CRC_TABLE[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(4 + 4 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4);
  data.copy(chunk, 8);
  const typeAndData = Buffer.concat([Buffer.from(type), data]);
  const crcVal = crc32(typeAndData);
  chunk.writeUInt32BE(crcVal, 8 + len);
  return chunk;
}

function generatePng(size) {
  // Generate RGBA buffer (width x height x 4 bytes)
  const width = size;
  const height = size;
  const rawData = Buffer.alloc(height * (1 + width * 4));

  // Alpha brand colors
  // Background: Dark Slate #080C14 with rounded corners
  // Accent: Emerald #10B981 and Cyan #06B6D4
  const bgR = 11, bgG = 15, bgB = 23, bgA = 255;
  const emeraldR = 16, emeraldG = 185, emeraldB = 129;
  const cyanR = 6, cyanG = 182, cyanB = 212;
  const goldR = 245, goldG = 158, goldB = 11;

  const center = size / 2;
  const radius = size * 0.46;
  const cornerRadius = size * 0.22;

  let offset = 0;
  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // Filter type 0 (None)

    for (let x = 0; x < width; x++) {
      // Rounded rectangle distance
      const dx = Math.max(0, Math.abs(x - center) - (center - cornerRadius));
      const dy = Math.max(0, Math.abs(y - center) - (center - cornerRadius));
      const distToCorner = Math.hypot(dx, dy);

      let r = 0, g = 0, b = 0, a = 0;

      if (distToCorner <= cornerRadius) {
        // Base dark background
        r = bgR;
        g = bgG;
        b = bgB;
        a = bgA;

        // Border glow
        const borderDist = Math.max(
          Math.abs(x - center) / (size * 0.46),
          Math.abs(y - center) / (size * 0.46)
        );
        if (borderDist > 0.88 && borderDist <= 1.0) {
          r = Math.round(r * 0.4 + cyanR * 0.6);
          g = Math.round(g * 0.4 + cyanG * 0.6);
          b = Math.round(b * 0.4 + cyanB * 0.6);
        }

        // Draw Alpha Stylized "A" + Candlestick Pattern
        // Left Candlestick (Bullish green bar)
        const leftBarX = center - size * 0.24;
        const leftBarWidth = Math.max(1, size * 0.12);
        const leftBarTop = center - size * 0.18;
        const leftBarBottom = center + size * 0.28;
        const leftWickTop = center - size * 0.34;
        const leftWickBottom = center + size * 0.38;

        // Right Candlestick (Ascending Alpha peak)
        const rightBarX = center + size * 0.12;
        const rightBarWidth = Math.max(1, size * 0.12);
        const rightBarTop = center - size * 0.32;
        const rightBarBottom = center + size * 0.14;
        const rightWickTop = center - size * 0.42;
        const rightWickBottom = center + size * 0.26;

        // Left Wick
        if (Math.abs(x - (leftBarX + leftBarWidth / 2)) <= Math.max(0.5, size * 0.02) && y >= leftWickTop && y <= leftWickBottom) {
          r = emeraldR; g = emeraldG; b = emeraldB; a = 255;
        }
        // Left Body
        if (x >= leftBarX && x <= leftBarX + leftBarWidth && y >= leftBarTop && y <= leftBarBottom) {
          r = emeraldR; g = emeraldG; b = emeraldB; a = 255;
        }

        // Right Wick
        if (Math.abs(x - (rightBarX + rightBarWidth / 2)) <= Math.max(0.5, size * 0.02) && y >= rightWickTop && y <= rightWickBottom) {
          r = cyanR; g = cyanG; b = cyanB; a = 255;
        }
        // Right Body
        if (x >= rightBarX && x <= rightBarX + rightBarWidth && y >= rightBarTop && y <= rightBarBottom) {
          r = cyanR; g = cyanG; b = cyanB; a = 255;
        }

        // Cross trendline / Alpha bar connecting the two
        const crossY = center + size * 0.02;
        const crossHeight = Math.max(1, size * 0.08);
        if (x >= leftBarX && x <= rightBarX + rightBarWidth && Math.abs(y - crossY) <= crossHeight / 2) {
          r = goldR; g = goldG; b = goldB; a = 255;
        }

        // Upward arrow / peak indicator at top right
        const tipX = center + size * 0.28;
        const tipY = center - size * 0.36;
        if (Math.hypot(x - tipX, y - tipY) <= Math.max(1.5, size * 0.06)) {
          r = cyanR; g = cyanG; b = cyanB; a = 255;
        }
      }

      rawData[offset++] = r;
      rawData[offset++] = g;
      rawData[offset++] = b;
      rawData[offset++] = a;
    }
  }

  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR Chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData.writeUInt8(8, 8); // 8-bit depth
  ihdrData.writeUInt8(6, 9); // Color type 6 (RGBA)
  ihdrData.writeUInt8(0, 10); // Compression method
  ihdrData.writeUInt8(0, 11); // Filter method
  ihdrData.writeUInt8(0, 12); // Interlace method
  const ihdrChunk = createChunk("IHDR", ihdrData);

  // IDAT Chunk (Compressed scanlines)
  const compressed = zlib.deflateSync(rawData);
  const idatChunk = createChunk("IDAT", compressed);

  // IEND Chunk
  const iendChunk = createChunk("IEND", Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Ensure icons directory exists
if (!fs.existsSync(ICONS_DIR)) {
  fs.mkdirSync(ICONS_DIR, { recursive: true });
}

const sizes = [16, 32, 48, 128];
for (const size of sizes) {
  const iconBuffer = generatePng(size);
  const iconPath = path.join(ICONS_DIR, `icon-${size}.png`);
  fs.writeFileSync(iconPath, iconBuffer);
  console.log(`Generated ${iconPath} (${size}x${size}, ${iconBuffer.length} bytes)`);
}

console.log("All Alpha PNG icon assets generated successfully!");
