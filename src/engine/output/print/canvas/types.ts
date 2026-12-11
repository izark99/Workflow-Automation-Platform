// The layout of a printed sheet as objects on the grid of the sheet (SPEC 22.2, D179 to D183, D189). It is stored in the settings of the sheet as
// `print.canvas`. No React, no ExcelJS.
import type { Align, LineSize, PrintSigner } from '../settings';

export const OBJECT_KINDS = ['text', 'table', 'signatures', 'pageNumbers', 'image'] as const;
export const PAGE_MODES = ['first', 'every', 'last', 'follows'] as const;
export const IMAGE_TYPES = ['image/png', 'image/jpeg'] as const;

export type ObjectKind = (typeof OBJECT_KINDS)[number];
export type PageMode = (typeof PAGE_MODES)[number];
export type ImageType = (typeof IMAGE_TYPES)[number];

/** The limits of the layout. The image numbers are the defaults of SPEC 22.2 item 3 and can change (Needs Harold). */
export const CANVAS_LIMITS = {
  /** The most objects on one sheet. */
  objects: 60,
  /** The last column and the last row of the grid that an object may reach. */
  columns: 60,
  rows: 400,
  /** The decoded size of one image in bytes. */
  imageBytes: 200 * 1024,
  /** Images on one sheet, and in the whole flow. */
  imagesPerSheet: 3,
  imagesPerFlow: 10,
  /** The size of an image on the sheet in pixels. */
  imagePixels: 2000,
  /** The length of the id of an object. */
  idLength: 40,
} as const;

/** The cells of an object: the column and the row of its top left cell (1-based) and its size in cells. */
export interface CanvasRange {
  col: number;
  cols: number;
  row: number;
  rows: number;
}

interface Base {
  /** Unique in the layout; letters, digits, `-` and `_`. */
  id: string;
  mode: PageMode;
}

/** A text box: a merge of its range, with the tokens of section 16 and `{param:key}`. */
export interface CanvasText extends Base, CanvasRange {
  kind: 'text';
  text: string;
  align: Align;
  bold: boolean;
  size: LineSize;
}

/** The data table of the sheet, placed by its first row (its header row). It is always at column 1 in the editor (D189 item 5). */
export interface CanvasTable extends Base {
  kind: 'table';
  col: number;
  row: number;
  /** The header row repeats on each page. */
  repeatHeader: boolean;
}

/** Signers side by side over the columns of the range: the title, the line under it, the space to sign, the name. */
export interface CanvasSignatures extends Base, CanvasRange {
  kind: 'signatures';
  signers: PrintSigner[];
}

/** The page numbers: the footer of the file, so only an alignment and no place on the grid (D189 item 2). */
export interface CanvasPageNumbers extends Base {
  kind: 'pageNumbers';
  align: Align;
}

/** An image anchored at a cell with an offset, so its place and its size are exact. The bytes are stored in the flow as base64. */
export interface CanvasImage extends Base {
  kind: 'image';
  col: number;
  row: number;
  /** The offset from the top left of the cell and the size, in pixels. */
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  keepShape: boolean;
  alt: string;
  type: ImageType;
  /** The file, base64 without a prefix. */
  data: string;
}

export type CanvasObject = CanvasText | CanvasTable | CanvasSignatures | CanvasPageNumbers | CanvasImage;

export interface PrintCanvas {
  objects: CanvasObject[];
}

/** One problem of a layout: where it is (`objects[2].cols`) and what to do. */
export interface CanvasProblem {
  path: string;
  message: string;
}
