import { describe, expect, it } from 'vitest';
import { checkCanvas } from './check';
import { JPG_B64, PNG_B64 } from './image-fixtures';
import { decodeBase64, imageProblem, looksLikeSvg, sniffImage } from './image';

const b64 = (text: string): string => btoa(text);
const table = { id: 'table', kind: 'table', col: 1, row: 4 };
const image = (data: string, type = 'image/png'): unknown => ({ id: 'i', kind: 'image', mode: 'first', col: 1, row: 1, width: 10, height: 10, type, data });

describe('the type of an image is read from its first bytes', () => {
  it('knows a png and a jpg, and nothing else', () => {
    expect(sniffImage(decodeBase64(PNG_B64))).toBe('image/png');
    expect(sniffImage(decodeBase64(JPG_B64))).toBe('image/jpeg');
    expect(sniffImage(decodeBase64(b64('GIF89a....')))).toBeNull();
    expect(sniffImage(new Uint8Array([]))).toBeNull();
  });
  it('knows an SVG, with or without an xml line', () => {
    expect(looksLikeSvg(new TextEncoder().encode('  <svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe(true);
    expect(looksLikeSvg(new TextEncoder().encode('<?xml version="1.0"?><svg></svg>'))).toBe(true);
    expect(looksLikeSvg(decodeBase64(PNG_B64))).toBe(false);
  });
  it('says what to do for an SVG, a wrong header and a type that does not match', () => {
    expect(imageProblem(new TextEncoder().encode('<svg></svg>'), 'image/png')).toMatch(/SVG.*Save the picture as png or jpg/);
    expect(imageProblem(new TextEncoder().encode('hello world, not a picture'), 'image/png')).toMatch(/not a png or jpg file.*Choose a png or jpg file/);
    expect(imageProblem(decodeBase64(JPG_B64), 'image/png')).toMatch(/is a jpg file, but its type says png/);
    expect(imageProblem(decodeBase64(PNG_B64), 'image/png')).toBeNull();
    expect(imageProblem(decodeBase64(JPG_B64), 'image/jpeg')).toBeNull();
  });
});

describe('the check of a canvas refuses the images that are not what they say', () => {
  const problems = (data: string, type?: string): { path: string; message: string }[] => checkCanvas({ objects: [table, image(data, type)] }).problems;
  it('accepts a png and a jpg', () => {
    expect(problems(PNG_B64)).toEqual([]);
    expect(problems(JPG_B64, 'image/jpeg')).toEqual([]);
  });
  it('refuses an SVG, a file with a wrong header and a type that does not match, each at its position', () => {
    expect(problems(b64('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toEqual([{ path: 'objects[1].data', message: expect.stringContaining('SVG') }]);
    expect(problems(b64('plain text, not a picture'))).toEqual([{ path: 'objects[1].data', message: expect.stringContaining('first bytes') }]);
    expect(problems(JPG_B64, 'image/png')).toEqual([{ path: 'objects[1].data', message: expect.stringContaining('jpg file, but its type says png') }]);
  });
});
