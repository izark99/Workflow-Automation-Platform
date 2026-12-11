// The images of a canvas (SPEC 22.2 item 3): the type is read from the first bytes of the file, never from its name or from what the browser says, and a file
// that is not a png or a jpg is refused with what to do. No React, no ExcelJS.
import type { ImageType } from './types';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

const startsWith = (bytes: Uint8Array, magic: readonly number[]): boolean => bytes.length >= magic.length && magic.every((b, i) => bytes[i] === b);

/** The bytes of a base64 text. Throws when it is not base64. */
export function decodeBase64(data: string): Uint8Array {
  const text = atob(data);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

/** The type of an image file by its first bytes, or null when it is neither a png nor a jpg. */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, PNG)) return 'image/png';
  if (startsWith(bytes, JPEG)) return 'image/jpeg';
  return null;
}

/** True for the start of an SVG or another xml text (the common file that a person picks by mistake). */
export function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.slice(0, 256)).trimStart().toLowerCase();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg')) || head.startsWith('<!doctype svg');
}

const NAME: Readonly<Record<ImageType, string>> = { 'image/png': 'png', 'image/jpeg': 'jpg' };

/** Why a file cannot be used as the image of the type that it claims to be, with what to do; null when it can. */
export function imageProblem(bytes: Uint8Array, claimed: ImageType): string | null {
  if (looksLikeSvg(bytes)) return 'is an SVG file, which cannot be printed. Save the picture as png or jpg and choose it again.';
  const real = sniffImage(bytes);
  if (real === null) return 'is not a png or jpg file (its first bytes are not those of a picture). Choose a png or jpg file.';
  if (real !== claimed) return `is a ${NAME[real]} file, but its type says ${NAME[claimed]}. Choose the image again.`;
  return null;
}
