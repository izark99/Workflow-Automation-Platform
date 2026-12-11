import type { CSSProperties, ReactNode } from 'react';
import { FONT_POINTS, LINE_POINTS, MARGIN_POINTS, columnPoints } from '../../../engine/output/print/pagination';
import type { CanvasPlan, PagePreview } from '../../../engine/output/print/canvas/plan-canvas';
import type { CanvasImage } from '../../../engine/output/print/canvas/types';
import type { Margins } from '../../../engine/output/print/settings';
import type { Cell } from '../../../engine/types';
import { pageRows } from './editor-model';
import type { SampleTable } from './editor-model';
import styles from './page-view.module.css';

export interface PageViewProps {
  plan: CanvasPlan;
  table: SampleTable;
  preview: PagePreview;
  margins: Margins;
  /** 1 is the paper at 96 dpi. */
  scale: number;
  grid: boolean;
  label: string;
  /** The id of the selected object, and the click that selects one. */
  selected?: string | null;
  onSelect?: (id: string) => void;
}

const pt = (n: number): string => `${n}pt`;
const sum = (list: readonly number[], from: number, to: number): number => list.slice(from, to).reduce((s, w) => s + w, 0);

const show = (v: Cell | undefined): string => (v === null || v === undefined ? '' : typeof v === 'number' ? v.toLocaleString('en-US') : String(v));

/**
 * One page of the layout drawn from the plan of the file at its true size (a point is a CSS pixel), then scaled: the widths of the columns,
 * the height of every row, the lines of every text and the scale of the sheet are the ones that the file states (D141).
 */
export function PageView({ plan, table, preview, margins, scale, grid, label, selected = null, onSelect }: PageViewProps) {
  const m = MARGIN_POINTS[margins];
  const widths = plan.columnWidths.map((w) => columnPoints(w));
  const allWidth = sum(widths, 0, widths.length);
  const rows = pageRows(plan, preview.number);
  const heights = rows.map((r) => plan.rowHeights[r - 1] ?? 15);
  const tops: number[] = [];
  heights.reduce((y, h, i) => {
    tops[i] = y;
    return y + h;
  }, 0);
  const total = sum(heights, 0, heights.length);
  const page = plan.pages[preview.number - 1];
  const box: CSSProperties = { width: (plan.page.width * 96 * scale) / 72, height: (plan.page.height * 96 * scale) / 72 };

  const tableId = plan.objects.find((o) => o.kind === 'table')?.id;
  const nodes: ReactNode[] = [];
  const tableLeft = sum(widths, 0, plan.tableCol - 1);
  rows.forEach((r, i) => {
    const isHeader = r === plan.tableHeaderRow;
    const dataIndex = page ? page.from + (r - page.dataFirstRow) : -1;
    const isData = page !== undefined && !isHeader && r >= page.dataFirstRow && dataIndex >= page.from && dataIndex < page.to;
    if (!isHeader && !isData) return;
    table.columns.forEach((c, j) => {
      const left = tableLeft + sum(widths, plan.tableCol - 1, plan.tableCol - 1 + j);
      const w = widths[plan.tableCol - 1 + j] ?? 0;
      const lines = isHeader ? plan.tableHeaderLines[j] ?? [c.name] : [show(table.rows[dataIndex]?.[j])];
      nodes.push(
        <div key={`t${r}-${j}`} className={`${styles.cell} ${isHeader ? styles.head : ''} ${selected === tableId ? styles.selected : ''}`} data-object={tableId} onClick={tableId ? () => onSelect?.(tableId) : undefined} data-user-content style={{ left: pt(left), top: pt(tops[i]!), width: pt(w), height: pt(heights[i]!), fontSize: pt(11), lineHeight: pt(15), fontWeight: isHeader ? 700 : 400, textAlign: !isHeader && c.type === 'number' ? 'right' : 'left' }}>
          {lines.map((l, k) => (
            <div key={k} className={styles.line}>{l === '' ? ' ' : l}</div>
          ))}
        </div>,
      );
    });
  });
  for (const it of preview.items) {
    const top = tops[it.localRow - 1];
    if (top === undefined) continue;
    const left = sum(widths, 0, it.c1 - 1);
    const width = sum(widths, it.c1 - 1, it.c2);
    const height = sum(heights, it.localRow - 1, it.localRow + (it.r2 - it.r1));
    if (it.kind === 'image' && it.image) {
      const source = plan.objects.find((o): o is CanvasImage => o.id === it.objectId && o.kind === 'image');
      nodes.push(
        <img key={`i${it.objectId}-${it.r1}`} className={`${styles.picture} ${selected === it.objectId ? styles.selected : ''}`} data-object={it.objectId} onClick={() => onSelect?.(it.objectId)} alt={it.image.alt} src={source ? `data:${source.type};base64,${source.data}` : undefined} style={{ left: pt(left + (it.image.offsetX * 72) / 96), top: pt(top + (it.image.offsetY * 72) / 96), width: pt((it.image.width * 72) / 96), height: pt((it.image.height * 72) / 96) }} />,
      );
      continue;
    }
    const line = LINE_POINTS[it.size];
    nodes.push(
      <div key={`x${it.objectId}-${it.r1}-${it.c1}-${it.part}`} className={`${styles.item} ${selected === it.objectId ? styles.selected : ''}`} data-object={it.objectId} onClick={() => onSelect?.(it.objectId)} data-user-content style={{ left: pt(left), top: pt(top), width: pt(width), height: pt(height), fontSize: pt(FONT_POINTS[it.size]), fontWeight: it.bold ? 700 : 400, fontStyle: it.italic ? 'italic' : 'normal', textAlign: it.align }}>
        {it.lines.map((l, k) => (
          <div key={k} className={styles.line} style={{ height: pt(line), lineHeight: pt(line) }}>{l === '' ? ' ' : l}</div>
        ))}
      </div>,
    );
  }
  const gridLines: ReactNode[] = [];
  if (grid) {
    rows.forEach((_, i) => {
      widths.forEach((w, j) => {
        gridLines.push(<div key={`g${i}-${j}`} className={styles.grid} data-grid style={{ left: pt(sum(widths, 0, j)), top: pt(tops[i]!), width: pt(w), height: pt(heights[i]!) }} />);
      });
    });
  }

  return (
    <div className={styles.box} role="img" aria-label={label} data-drawing="print-editor-page" data-page={preview.number} data-scale={scale} style={box}>
      <div className={styles.paper} aria-hidden="true" style={{ width: pt(plan.page.width), height: pt(plan.page.height), transform: `scale(${scale})` }}>
        <div className={styles.area} style={{ left: pt(m.side), top: pt(m.topBottom), width: pt(plan.printable.width), height: pt(plan.printable.height) }}>
          <div className={styles.sheet} style={{ width: pt(allWidth), height: pt(total), transform: `scale(${plan.scale / 100})` }}>
            {gridLines}
            {nodes}
          </div>
        </div>
        {preview.footer ? <div className={styles.footer} data-user-content style={{ textAlign: preview.footer.align }}>{preview.footer.text}</div> : null}
      </div>
    </div>
  );
}
