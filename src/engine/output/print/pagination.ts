// The geometry of the paper for a printed sheet (SPEC 16.1): the size of the paper, the margins, the heights and the widths of the rows and
// the columns in points. The plan (`plan.ts`) decides the layout from these.
import type { Margins, Orientation, Paper } from './settings';

/** Sizes of the paper in points (1/72 inch), portrait. */
export const PAPER_POINTS: Readonly<Record<Paper, { width: number; height: number }>> = {
  A4: { width: 595.28, height: 841.89 },
  A3: { width: 841.89, height: 1190.55 },
  Letter: { width: 612, height: 792 },
};

/** The margins of Excel in points: left and right, top and bottom. */
export const MARGIN_POINTS: Readonly<Record<Margins, { side: number; topBottom: number }>> = {
  normal: { side: 0.7 * 72, topBottom: 0.75 * 72 },
  narrow: { side: 0.25 * 72, topBottom: 0.75 * 72 },
  wide: { side: 72, topBottom: 72 },
};

/** The height of a row of normal text, and of one line of wrapped text, in points. */
export const ROW_POINTS = 15;
/** The height of the line of a header line by its size, in points. */
export const LINE_POINTS = { normal: 15, large: 21, xlarge: 27 } as const;
/** The font sizes of the header lines by their size, in points. */
export const FONT_POINTS = { normal: 11, large: 14, xlarge: 18 } as const;

export interface PageSetup {
  paper: Paper;
  orientation: Orientation;
  margins: Margins;
  fitWidth: boolean;
}

/** The size of the printable area of a page in points, and the size of the paper in its orientation. */
export function printableArea(p: PageSetup): { width: number; height: number; page: { width: number; height: number } } {
  const paper = PAPER_POINTS[p.paper];
  const page = p.orientation === 'landscape' ? { width: paper.height, height: paper.width } : paper;
  const m = MARGIN_POINTS[p.margins];
  return { width: page.width - 2 * m.side, height: page.height - 2 * m.topBottom, page };
}

/** The width of a column of `chars` characters in points (7 pixels a character and 5 of padding, at 96 dpi). */
export const columnPoints = (chars: number): number => (chars * 7 + 5) * 0.75;
