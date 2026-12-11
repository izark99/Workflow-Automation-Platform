import { describe, expect, it } from 'vitest';
import { decodeBase64 } from '../../../engine/output/print/canvas/image';
import { JPG_B64, PNG_B64 } from '../../../engine/output/print/canvas/image-fixtures';
import { keepShapeSize, pixelSize, placedSize, readImage, toBase64 } from './image-file';

const png = decodeBase64(PNG_B64);
const jpg = decodeBase64(JPG_B64);

describe('reading a picture', () => {
  it('reads the type, the size and the base64 text of a png and of a jpg', () => {
    const p = readImage(png, 0);
    expect(p.ok && p.image.type).toBe('image/png');
    expect(p.ok && p.image.data).toBe(PNG_B64);
    const j = readImage(jpg, 0);
    expect(j.ok && j.image.type).toBe('image/jpeg');
    expect(j.ok && j.image.width).toBeGreaterThan(0);
    expect(pixelSize(png, 'image/png')).toEqual({ width: expect.any(Number), height: expect.any(Number) });
  });
  it('refuses a file over 200 KB with its size, an svg, a file of another type and a header that cannot be read', () => {
    const big = new Uint8Array(201 * 1024);
    big.set(png.subarray(0, 24));
    expect(readImage(big, 0)).toEqual({ ok: false, refusal: { code: 'tooLarge', kb: 201, max: 200 } });
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(readImage(svg, 0)).toEqual({ ok: false, refusal: { code: 'svg' } });
    expect(readImage(new TextEncoder().encode('hello world, not a picture'), 0)).toEqual({ ok: false, refusal: { code: 'wrongType' } });
    expect(readImage(png.subarray(0, 12), 0)).toEqual({ ok: false, refusal: { code: 'unreadable' } });
  });
  it('refuses a fourth image on a sheet', () => {
    expect(readImage(png, 3)).toEqual({ ok: false, refusal: { code: 'tooMany', max: 3 } });
    expect(readImage(png, 2).ok).toBe(true);
  });
  it('turns bytes into base64 text and back, also for a long file', () => {
    const long = new Uint8Array(100_000).map((_, i) => i % 251);
    expect(decodeBase64(toBase64(long))).toEqual(long);
  });
});

describe('the size of a picture on the sheet', () => {
  it('shrinks a large picture to fit the box with the same shape and keeps a small one', () => {
    expect(placedSize(1200, 600)).toEqual({ width: 240, height: 120 });
    expect(placedSize(100, 50)).toEqual({ width: 100, height: 50 });
  });
  it('follows the shape when one side is typed, within the limit', () => {
    expect(keepShapeSize('width', 200, { width: 100, height: 50 })).toEqual({ width: 200, height: 100 });
    expect(keepShapeSize('height', 40, { width: 100, height: 50 })).toEqual({ width: 80, height: 40 });
    expect(keepShapeSize('width', 99999, { width: 100, height: 50 }).width).toBe(2000);
  });
});
