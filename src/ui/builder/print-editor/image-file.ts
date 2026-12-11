// Reading a picture that a person chose or dropped (SPEC 22.1 item 5, 22.2 item 3). Pure: it gets the bytes and the name, and gives the type, the size in pixels
// and the base64 text, or the reason it is refused with what to do. The type is read from the first bytes, never from the name (D182).
import { looksLikeSvg, sniffImage } from '../../../engine/output/print/canvas/image';
import { CANVAS_LIMITS } from '../../../engine/output/print/canvas/types';
import type { ImageType } from '../../../engine/output/print/canvas/types';

export type ImageRefusal =
  | { code: 'tooLarge'; kb: number; max: number }
  | { code: 'svg' }
  | { code: 'wrongType' }
  | { code: 'unreadable' }
  | { code: 'tooBig'; width: number; height: number; max: number }
  | { code: 'tooMany'; max: number };

export interface ReadImage {
  type: ImageType;
  data: string;
  width: number;
  height: number;
  bytes: number;
}

export type ImageOutcome = { ok: true; image: ReadImage } | { ok: false; refusal: ImageRefusal };

const u32 = (b: Uint8Array, at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
const u16 = (b: Uint8Array, at: number): number => (b[at]! << 8) | b[at + 1]!;

/** The width and height in pixels from the header of a png or a jpg, or null when the header cannot be read. */
export function pixelSize(bytes: Uint8Array, type: ImageType): { width: number; height: number } | null {
  if (type === 'image/png') return bytes.length >= 24 ? { width: u32(bytes, 16), height: u32(bytes, 20) } : null;
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return { height: u16(bytes, at + 5), width: u16(bytes, at + 7) };
    at += 2 + u16(bytes, at + 2);
  }
  return null;
}

/** The base64 text of some bytes, in pieces so that a large file does not overflow the call stack. */
export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Checks the bytes of a file against the limits and reads what the editor needs. `count` is the images that the sheet already has. */
export function readImage(bytes: Uint8Array, count: number): ImageOutcome {
  if (count >= CANVAS_LIMITS.imagesPerSheet) return { ok: false, refusal: { code: 'tooMany', max: CANVAS_LIMITS.imagesPerSheet } };
  if (bytes.length > CANVAS_LIMITS.imageBytes) return { ok: false, refusal: { code: 'tooLarge', kb: Math.ceil(bytes.length / 1024), max: CANVAS_LIMITS.imageBytes / 1024 } };
  if (looksLikeSvg(bytes)) return { ok: false, refusal: { code: 'svg' } };
  const type = sniffImage(bytes);
  if (!type) return { ok: false, refusal: { code: 'wrongType' } };
  const size = pixelSize(bytes, type);
  if (!size || size.width < 1 || size.height < 1) return { ok: false, refusal: { code: 'unreadable' } };
  return { ok: true, image: { type, data: toBase64(bytes), width: size.width, height: size.height, bytes: bytes.length } };
}

/** The size to put an image at: its own size, shrunk with the same shape to fit `box` pixels, and never above the limit of the sheet. */
export function placedSize(width: number, height: number, box = 240): { width: number; height: number } {
  const k = Math.min(1, box / Math.max(width, height), CANVAS_LIMITS.imagePixels / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** The new size when one side is typed and the shape is kept: the other side follows the shape of the picture. */
export function keepShapeSize(side: 'width' | 'height', value: number, shape: { width: number; height: number }): { width: number; height: number } {
  const v = Math.min(CANVAS_LIMITS.imagePixels, Math.max(1, Math.round(value)));
  if (side === 'width') return { width: v, height: Math.min(CANVAS_LIMITS.imagePixels, Math.max(1, Math.round((v * shape.height) / shape.width))) };
  return { height: v, width: Math.min(CANVAS_LIMITS.imagePixels, Math.max(1, Math.round((v * shape.width) / shape.height))) };
}
