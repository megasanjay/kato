// Turns a blurhash into a tiny image data URL without a canvas, so it can be
// rendered on the server and be part of the very first paint.
import { decode } from "blurhash";

/**
 * Decodes a blurhash into an uncompressed 24-bit BMP data URL. BMP needs no
 * compression step, so this is pure JS and works in both Node and the browser.
 * The browser upscales it smoothly, which matches the blurhash look.
 * Returns null if the hash is missing or invalid.
 */
export const blurhashToDataUrl = (
  hash: string | null | undefined,
  width = 32,
  height = 18,
): string | null => {
  if (!hash) return null;

  let pixels: Uint8ClampedArray;
  try {
    pixels = decode(hash, width, height);
  } catch {
    return null;
  }

  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowSize * height;
  const headerSize = 14 + 40;
  const buffer = new Uint8Array(headerSize + pixelBytes);
  const view = new DataView(buffer.buffer);

  // BITMAPFILEHEADER
  buffer[0] = 0x42; // "B"
  buffer[1] = 0x4d; // "M"
  view.setUint32(2, buffer.length, true);
  view.setUint32(10, headerSize, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // positive = rows stored bottom-up
  view.setUint16(26, 1, true); // planes
  view.setUint16(28, 24, true); // bits per pixel
  view.setUint32(34, pixelBytes, true);

  for (let y = 0; y < height; y++) {
    const rowOffset = headerSize + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dst = rowOffset + x * 3;
      buffer[dst] = pixels[src + 2]!; // B
      buffer[dst + 1] = pixels[src + 1]!; // G
      buffer[dst + 2] = pixels[src]!; // R
    }
  }

  let binary = "";
  for (let i = 0; i < buffer.length; i++) {
    binary += String.fromCharCode(buffer[i]!);
  }

  return `data:image/bmp;base64,${btoa(binary)}`;
};
