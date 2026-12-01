// Lucian UX/UI Prompt #449 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#449

/** The slots of the pagination, 0-based pages: at most 7, the first and the last page always there, `'gap'` where pages are left out. */
export function pageWindow(current: number, pages: number): Array<number | 'gap'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i);
  if (current <= 3) return [0, 1, 2, 3, 4, 'gap', pages - 1];
  if (current >= pages - 4) return [0, 'gap', pages - 5, pages - 4, pages - 3, pages - 2, pages - 1];
  return [0, 'gap', current - 1, current, current + 1, 'gap', pages - 1];
}
