import { columnRoomPx, wrapLines } from '../../../engine/output/print/text-measure';
import { displayText, wrapsText } from '../../../engine/output/print/plan';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { FONT_POINTS, LINE_POINTS, MARGIN_POINTS, columnPoints } from '../../../engine/output/print/pagination';
import type { CanvasPlan, PagePreview } from '../../../engine/output/print/canvas/plan-canvas';
import { HANDLES } from '../../../engine/output/print/canvas/grid';
import type { Guide, Handle } from '../../../engine/output/print/canvas/grid';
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
  /** Text columns that hold numbers (the setting of the sheet), so that a cell reads as the file reads it. */
  numberLikeText?: readonly string[];
  /** The id of the selected object, and the click that selects one. */
  selected?: string | null;
  onSelect?: (id: string) => void;
  /** A press on an object (handle null) or on one of its handles: the dialog starts the drag. */
  onGrab?: (e: ReactPointerEvent<HTMLElement>, id: string, handle: Handle | null) => void;
  /** The alignment guides while a drag runs. */
  guides?: readonly Guide[];
  /** The text box that is edited in place, its stored text, and the ways out: commit with the typed text, or cancel. */
  editing?: { id: string; text: string } | null;
  onEdit?: (id: string) => void;
  onCommit?: (id: string, text: string) => void;
  onCancel?: () => void;
  editLabel?: string;
}

/** The side of a handle in points of the sheet. */
const HANDLE = 7;
const pt = (n: number): string => `${n}pt`;
const sum = (list: readonly number[], from: number, to: number): number => list.slice(from, to).reduce((s, w) => s + w, 0);


/**
 * One page of the layout drawn from the plan of the file at its true size (a point is a CSS pixel), then scaled: the widths of the columns,
 * the height of every row, the lines of every text and the scale of the sheet are the ones that the file states (D141).
 */
export function PageView({ plan, table, preview, margins, scale, grid, label, numberLikeText = [], selected = null, onSelect, onGrab, guides = [], editing = null, onEdit, onCommit, onCancel, editLabel = '' }: PageViewProps) {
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

  const numberLike = new Set(numberLikeText);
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
      const value: Cell = table.rows[dataIndex]?.[j] ?? null;
      const text = isHeader ? c.name : displayText(value, c, numberLike);
      // A cell wraps where the plan wrapped it, so the drawing has the lines that the row height was made for.
      const lines = isHeader ? plan.tableHeaderLines[j] ?? [c.name] : wrapsText(value, c, numberLike) ? wrapLines(text, columnRoomPx(plan.columnWidths[plan.tableCol - 1 + j]!), 11, false) : [text];
      nodes.push(
        <div key={`t${r}-${j}`} className={`${styles.cell} ${isHeader ? styles.head : ''} ${selected === tableId ? styles.selected : ''}`} data-object={tableId} onClick={tableId ? () => onSelect?.(tableId) : undefined} onPointerDown={tableId && onGrab ? (e) => onGrab(e, tableId, null) : undefined} data-user-content style={{ left: pt(left), top: pt(tops[i]!), width: pt(w), height: pt(heights[i]!), fontSize: pt(11), lineHeight: pt(15), fontWeight: isHeader ? 700 : 400, textAlign: !isHeader && (c.type === 'number' || c.type === 'date') ? 'right' : 'left' }}>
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
        <img key={`i${it.objectId}-${it.r1}`} className={`${styles.picture} ${selected === it.objectId ? styles.selected : ''}`} data-object={it.objectId} onClick={() => onSelect?.(it.objectId)} onPointerDown={onGrab ? (e) => onGrab(e, it.objectId, null) : undefined} alt={it.image.alt} src={source ? `data:${source.type};base64,${source.data}` : undefined} style={{ left: pt(left + (it.image.offsetX * 72) / 96), top: pt(top + (it.image.offsetY * 72) / 96), width: pt((it.image.width * 72) / 96), height: pt((it.image.height * 72) / 96) }} />,
      );
      continue;
    }
    const line = LINE_POINTS[it.size];
    const source = plan.objects.find((o) => o.id === it.objectId);
    const isText = source?.kind === 'text';
    if (isText && editing?.id === it.objectId) {
      nodes.push(
        <input
          key={`e${it.objectId}`}
          className={styles.editor}
          aria-label={editLabel}
          autoFocus
          maxLength={200}
          defaultValue={editing.text}
          data-editing={it.objectId}
          style={{ left: pt(left), top: pt(top), width: pt(width), height: pt(height), fontSize: pt(FONT_POINTS[it.size]), fontWeight: it.bold ? 700 : 400, textAlign: it.align }}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              onCommit?.(it.objectId, e.currentTarget.value);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              onCancel?.();
            }
          }}
          onBlur={(e) => onCommit?.(it.objectId, e.currentTarget.value)}
        />,
      );
      continue;
    }
    nodes.push(
      <div key={`x${it.objectId}-${it.r1}-${it.c1}-${it.part}`} className={`${styles.item} ${selected === it.objectId ? styles.selected : ''}`} data-object={it.objectId} onClick={() => onSelect?.(it.objectId)} onPointerDown={onGrab ? (e) => onGrab(e, it.objectId, null) : undefined} onDoubleClick={isText ? () => onEdit?.(it.objectId) : undefined} data-user-content style={{ left: pt(left), top: pt(top), width: pt(width), height: pt(height), fontSize: pt(FONT_POINTS[it.size]), fontWeight: it.bold ? 700 : 400, fontStyle: it.italic ? 'italic' : 'normal', textAlign: it.align }}>
        {it.lines.map((l, k) => (
          <div key={k} className={styles.line} style={{ height: pt(line), lineHeight: pt(line) }}>{l === '' ? ' ' : l}</div>
        ))}
      </div>,
    );
  }
  const handles: ReactNode[] = [];
  const picked = selected ? preview.items.filter((i) => i.objectId === selected && i.kind === 'text') : [];
  if (onGrab && selected && picked.length > 0) {
    const boxes = picked.map((i) => ({ x: sum(widths, 0, i.c1 - 1), y: tops[i.localRow - 1] ?? 0, w: sum(widths, i.c1 - 1, i.c2), h: sum(heights, i.localRow - 1, i.localRow + (i.r2 - i.r1)) }));
    const x1 = Math.min(...boxes.map((b) => b.x));
    const y1 = Math.min(...boxes.map((b) => b.y));
    const x2 = Math.max(...boxes.map((b) => b.x + b.w));
    const y2 = Math.max(...boxes.map((b) => b.y + b.h));
    const at: Record<Handle, [number, number]> = { n: [(x1 + x2) / 2, y1], ne: [x2, y1], e: [x2, (y1 + y2) / 2], se: [x2, y2], s: [(x1 + x2) / 2, y2], sw: [x1, y2], w: [x1, (y1 + y2) / 2], nw: [x1, y1] };
    for (const h of HANDLES) handles.push(<div key={`h${h}`} className={styles.handle} data-handle={h} data-handle-of={selected} style={{ left: pt(at[h][0] - HANDLE / 2), top: pt(at[h][1] - HANDLE / 2), width: pt(HANDLE), height: pt(HANDLE) }} onPointerDown={(e) => onGrab(e, selected, h)} />);
  }
  const guideLines = guides.map((g, i) => {
    if (g.axis === 'x') return <div key={`gl${i}`} className={styles.guide} data-guide="x" style={{ left: pt(sum(widths, 0, g.at)), top: 0, width: 0, height: pt(total) }} />;
    const y = g.at < tops.length ? tops[g.at]! : total + (g.at - tops.length) * 15;
    return <div key={`gl${i}`} className={styles.guide} data-guide="y" style={{ left: 0, top: pt(y), width: pt(allWidth), height: 0 }} />;
  });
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
      <div className={styles.paper} aria-hidden={editing ? undefined : true} style={{ width: pt(plan.page.width), height: pt(plan.page.height), transform: `scale(${scale})` }}>
        <div className={styles.area} style={{ left: pt(m.side), top: pt(m.topBottom), width: pt(plan.printable.width), height: pt(plan.printable.height) }}>
          <div className={styles.sheet} style={{ width: pt(allWidth), height: pt(total), transform: `scale(${plan.scale / 100})` }}>
            {gridLines}
            {nodes}
            {handles}
            {guideLines}
          </div>
        </div>
        {preview.footer ? <div className={styles.footer} data-user-content style={{ textAlign: preview.footer.align }}>{preview.footer.text}</div> : null}
      </div>
    </div>
  );
}
