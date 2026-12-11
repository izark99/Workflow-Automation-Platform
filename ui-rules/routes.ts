// Every route that the UI rules run on. A route added to the app is added here in the same task, so it is checked at once.
import type { Page } from '@playwright/test';
import { seedParameterFlow } from '../e2e/parameter-flow';
import { REF_FLOW, seedReferenceStep } from '../e2e/reference-step-flow';
import { ambiguousLayouts, clearLayouts } from '../scripts/lib/layout-fixtures';
import { seedAllSteps } from '../e2e/all-steps-flow';
import { seedRunnableFlow } from '../e2e/runnable-flow';
import { seedSnapshot } from '../src/store/seed';

/**
 * A route with a flow of an Input file step and one new step that reads it, the new step selected, on its Configure or Test tab.
 * Selectors are structural: the pseudo-locale check changes every name.
 */
function stepRoute(name: string, type: string, settings: Record<string, unknown>, tab: 'configure' | 'test', parameters?: unknown[], pseudo = true): RuleRoute {
  const id = `flow-step-${type}`;
  return {
    path: `/flows/${id}/versions/1`,
    name: `/flows/${id}/versions/1 (${name})`,
    sidebar: false,
    // The sentence of the engine about a layout that was edited by hand is English only (it names the field and says what to do).
    ...(pseudo ? {} : { pseudo: false }),
    before: async (page) => {
      const s = seedSnapshot();
      s.flows.push({
        id, name: `Step ${type}`, ownerId: 'user-harold', scope: 'personal', deletedAt: null, groupIds: [],
        versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'draft', changeNote: '', definition: {
          schemaVersion: type === 'column_list' ? 7 : (settings.print as { canvas?: unknown } | undefined)?.canvas ? 8 : settings.print ? 5 : 4,
          ...(parameters ? { parameters } : {}),
          nodes: [
            { id: 'a', type: 'input_file', label: 'Alpha', position: { x: 0, y: 100 }, settings: { key: 'a', headerRow: 1 } },
            ...(type === 'compare' ? [{ id: 'b', type: 'input_file', label: 'Bravo', position: { x: 0, y: 300 }, settings: { key: 'b', headerRow: 1 } }] : []),
            { id: 's', type, label: 'Beta', position: { x: 400, y: 100 }, settings: JSON.parse(JSON.stringify(settings)) },
          ],
          // Compare reads two tables: the new one from the first Input file and the old one from the second.
          edges: type === 'compare' ? [{ source: 'a', target: 's', targetHandle: 'new' }, { source: 'b', target: 's', targetHandle: 'old' }] : [{ source: 'a', target: 's' }],
        } }],
      });
      await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
    },
    prepare: async (page) => {
      await page.locator('.react-flow__node').last().click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab').nth(tab === 'configure' ? 1 : 2).click();
      await panel.getByRole('tabpanel').waitFor();
    },
  };
}

/**
 * The Configure tab of an Output step with sheets (SPEC 17.2): an Input file step, a Filter step, and the Output step with the given cards. The
 * connections follow the cards (`in1`, `in2`, ...) from the source of each card unless `edges` says otherwise.
 */
function sheetsRoute(name: string, sheets: Record<string, unknown>[], opts: { format?: string; parameters?: unknown[]; edges?: { source: string; sourceHandle?: string }[]; tab?: 'configure' | 'test'; pseudo?: boolean } = {}): RuleRoute {
  const id = 'flow-step-output';
  const edgesFor = opts.edges ?? sheets.map((c) => {
    const source = String(c.source ?? '');
    const cut = source.lastIndexOf(':');
    return { source: source.slice(0, cut), sourceHandle: source.slice(cut + 1) };
  }).filter((e) => e.source !== '');
  return {
    path: `/flows/${id}/versions/1`,
    name: `/flows/${id}/versions/1 (${name})`,
    sidebar: false,
    ...(opts.pseudo === false ? { pseudo: false } : {}),
    before: async (page) => {
      const s = seedSnapshot();
      s.flows.push({
        id, name: 'Step output', ownerId: 'user-harold', scope: 'personal', deletedAt: null, groupIds: [],
        versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'draft', changeNote: '', definition: {
          schemaVersion: 6,
          ...(opts.parameters ? { parameters: opts.parameters } : {}),
          nodes: [
            { id: 'a', type: 'input_file', label: 'Alpha', position: { x: 0, y: 100 }, settings: { key: 'a', headerRow: 1 } },
            { id: 'f', type: 'filter', label: 'Over 8', position: { x: 300, y: 100 }, settings: { condition: '[hours] > 8' } },
            { id: 'o', type: 'output', label: 'Beta', position: { x: 600, y: 100 }, settings: { file: 'Result', format: opts.format ?? 'xlsx', sheets: JSON.parse(JSON.stringify(sheets)) } },
          ],
          edges: [{ source: 'a', target: 'f' }, ...edgesFor.map((e, i) => ({ ...e, target: 'o', targetHandle: `in${i + 1}` }))],
        } }],
      });
      await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
    },
    prepare: async (page) => {
      await page.locator('.react-flow__node').last().click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab').nth((opts.tab ?? 'configure') === 'configure' ? 1 : 2).click();
      await panel.getByRole('tabpanel').first().waitFor();
    },
  };
}

/** A csv of n rows for the preview popup routes. */
function bigCsv(n: number): string {
  return `k,v\n${Array.from({ length: n }, (_, i) => `row${i + 1},${i + 1}`).join('\n')}\n`;
}

/** The print layout of the routes of the print preview: a header line, a date line and two signers. */
const PREVIEW_PRINT = {
  enabled: true, orientation: 'portrait',
  header: [{ text: 'BÁO CÁO GIỜ CÔNG {month_year}', align: 'center', bold: true, size: 'large' }],
  dateLine: 'Hà Nội, ngày {day} tháng {month} năm {year}',
  signers: [{ title: 'Người lập biểu', line: '(Ký, ghi rõ họ tên)', name: '' }, { title: 'Giám đốc', line: '(Ký, ghi rõ họ tên)', name: '' }],
};

/** The Test tab of an Output step with a print layout, after the first rows were loaded from a csv of `rows` rows (and the large dialog opened when `large`). */
function printPreviewRoute(name: string, rows: number, large: boolean): RuleRoute {
  const base = stepRoute(name, 'output', { file: 'Result', format: 'xlsx', sheet: 'Rows', print: PREVIEW_PRINT }, 'test');
  return {
    ...base,
    prepare: async (page) => {
      await base.prepare?.(page);
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.locator('input[type=file]').setInputFiles({ name: 'rows.csv', mimeType: 'text/csv', buffer: Buffer.from(bigCsv(rows)) });
      await panel.locator('div[style*="flex-wrap"] > button').first().click();
      await panel.locator('[class*=pages] [role=img]').first().waitFor({ timeout: 60_000 });
      if (rows > 150) await panel.locator('[class*=pages] [role=img]').nth(1).waitFor({ timeout: 60_000 });
      if (large) {
        await panel.locator('button[data-open-large]').click();
        await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
      }
    },
  };
}

/**
 * The large print preview in a state of the zoom bar (SPEC 17.1): the dialog opened on a table of `rows` rows, then the level set with the keys of the
 * region (`+` or `-` until the level is `level`), and the page stepper moved to the last page when `last`.
 */
function zoomRoute(name: string, level: number | null, last = false, rows = 300): RuleRoute {
  const base = printPreviewRoute(name, rows, true);
  return {
    ...base,
    prepare: async (page) => {
      await base.prepare?.(page);
      const dialog = page.getByRole('dialog');
      const region = dialog.getByRole('region', { name: 'Print preview' });
      await region.focus();
      if (level !== null) {
        for (let i = 0; i < 12; i++) {
          const now = Number(await region.getAttribute('data-zoom-level'));
          if (now === level) break;
          await page.keyboard.press(now < level ? '+' : '-');
        }
        await page.waitForFunction((l) => document.querySelector('[role=dialog] [data-zoom-level]')?.getAttribute('data-zoom-level') === String(l), level);
      }
      if (last) await dialog.locator('button[data-page="last"]').click();
    },
  };
}

/** A draft reference table of 250 rows, so the editable grid and its pager can be checked. */
const seedBigDraft = async (page: Page): Promise<void> => {
  const s = seedSnapshot();
  s.refTables.push({
    id: 'ref-big',
    name: 'Big list',
    description: 'A long table for paging.',
    versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'draft', columns: [{ name: 'id', type: 'text' }, { name: 'value', type: 'number' }], rows: Array.from({ length: 250 }, (_, i) => [`r${i + 1}`, i + 1]) }],
  });
  await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
};


/** Tables for the routes of the link dialog: Departments (a source), Costs (to link), Linked (already linked, with a draft), No columns (a table with no column). */
const seedLinkTables = async (page: Page): Promise<void> => {
  const s = seedSnapshot();
  const text = (name: string) => ({ name, type: 'text' as const });
  const v = (columns: { name: string; type: 'text' | 'number' }[], rows: (string | number | null)[][], status: 'draft' | 'published' = 'published') => ({ versionNo: 1, validFrom: '2026-01-01', validTo: null, status, columns, rows });
  s.refTables.push(
    { id: 'ref-dept', name: 'Departments', description: 'The departments.', versions: [v([text('dept'), text('note')], [['Kho', 'a'], ['QA', 'b'], ['Sản xuất', 'c']])] },
    { id: 'ref-costs', name: 'Costs', description: '', versions: [v([text('dept'), { name: 'limit', type: 'number' }], [])] },
    { id: 'ref-linked', name: 'Cost limits', description: '', link: { tableId: 'ref-dept', column: 'dept', keyColumn: 'dept' }, versions: [v([text('dept'), { name: 'limit', type: 'number' }], [['Kho', 10]]), { ...v([text('dept'), { name: 'limit', type: 'number' }], [['Kho', 10], ['QA', null], ['Sản xuất', null]], 'draft'), versionNo: 2, validFrom: '2026-12-01' }] },
    { id: 'ref-nocols', name: 'No columns', description: '', versions: [v([], [])] },
  );
  await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
};


/** The linked table "Cost limits" with an open notice: two new values in its draft v2, one value that Departments dropped, and the dot in the sidebar. */
const seedNotice = async (page: Page): Promise<void> => {
  await seedLinkTables(page);
  await page.addInitScript(() => {
    const s = JSON.parse(localStorage.getItem('dfw.seed')!);
    const linked = s.refTables.find((t: { id: string }) => t.id === 'ref-linked');
    // The draft holds Kho (published before), QA (new) and Old (dropped from Departments), with limits only for the first.
    linked.versions[1].rows = [['Kho', 10], ['QA', null], ['Sản xuất', null], ['Old', 5]];
    s.refLinkNotices = [{ id: 'n1', tableId: 'ref-linked', sourceTableId: 'ref-dept', column: 'dept', draftVersionNo: 2, values: ['QA', 'Sản xuất', 'IT', 'HR', 'Admin'], createdAt: '2026-11-17T00:00:00Z', closedAt: null }];
    localStorage.setItem('dfw.seed', JSON.stringify(s));
  });
};

/** Opens "Link to a table" on a table of `seedLinkTables`, and chooses a source when given. */
function linkDialogRoute(name: string, table: string, source?: string): RuleRoute {
  return {
    path: `/reference-tables?table=${table}`,
    name: `/reference-tables (${name})`,
    sidebar: true,
    before: seedLinkTables,
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for this table/ }).click();
      await page.getByRole('option', { name: /Link to a table/ }).click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      if (source) {
        await dialog.getByRole('button', { name: /Take the values from the table/ }).click();
        await page.getByRole('option', { name: source }).click();
      }
    },
  };
}

/** A user (Lan) whose four flows read "OT limits": the list with a Used by line and the rows of that table. */
const seedUserTables = async (page: Page): Promise<void> => {
  const s = seedSnapshot();
  s.currentUserId = 'user-lan';
  const node = (id: string, type: string, settings: Record<string, unknown>, y: number) => ({ id, type, label: id, position: { x: 0, y }, settings });
  const def = (table: string) => ({ schemaVersion: 1, nodes: [node('L', 'lookup_join', { source: { kind: 'reference', table }, keys: [], bring: [], onNoMatch: 'blank' }, 0)], edges: [] });
  const version = (definition: unknown) => [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'published' as const, changeNote: '', definition }];
  s.flows.push(
    { id: 'f-a', name: 'Flow A', ownerId: 'user-lan', scope: 'personal', deletedAt: null, groupIds: [], versions: version(def('OT limits')) },
    { id: 'f-b', name: 'Flow B', ownerId: 'user-lan', scope: 'personal', deletedAt: null, groupIds: [], versions: version(def('OT limits')) },
    { id: 'f-c', name: 'Flow C', ownerId: 'user-lan', scope: 'personal', deletedAt: null, groupIds: [], versions: version(def('OT limits')) },
    { id: 'f-d', name: 'Flow D', ownerId: 'user-lan', scope: 'personal', deletedAt: null, groupIds: [], versions: version(def('OT limits')) },
  );
  await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
};

/** The Export menu of the Reference tables screen (SPEC 21.2), open: for the admin on a published table and on a draft, and for a user. The trigger is the first menu button of the header. */
const exportMenu = async (page: Page): Promise<void> => {
  await page.locator('section[aria-label] [aria-haspopup=listbox]').first().click();
  await page.getByRole('option').first().waitFor();
};
const exportMenuRoutes = (): RuleRoute[] => [
  { path: '/reference-tables', name: '/reference-tables (Export menu open)', sidebar: true, table: true, prepare: exportMenu },
  { path: '/reference-tables?table=ref-big&v=1', name: '/reference-tables (Export menu open on a draft)', sidebar: true, table: true, before: seedBigDraft, prepare: exportMenu },
  { path: '/reference-tables', name: '/reference-tables (as a user, Export menu open)', sidebar: true, table: true, before: seedUserTables, prepare: exportMenu },
];

/** The dialog "Import table file" (SPEC 21.4), in each state. The file texts are made here from the format of SPEC 21.1. */
const importTableRoutes = (): RuleRoute[] => {
  const columns = [{ name: 'Grade', type: 'text' }, { name: 'Cap', type: 'number' }];
  const version = (n: number, over: Record<string, unknown> = {}) => ({ versionNo: n, validFrom: `2026-${String((n % 12) + 1).padStart(2, '0')}-01`, validTo: null, status: n % 2 === 0 ? 'draft' : 'published', columns, rows: [['A', n], ['B', null]], ...over });
  const file = (versions: unknown[], name = 'Grade caps', description = 'Caps per grade') => JSON.stringify({ format: 'data-flow-reference-table', formatVersion: 1, name, description, versions }, null, 2);
  const opened = (setup: (dialog: ReturnType<Page['locator']>, page: Page) => Promise<unknown>): RuleRoute['prepare'] => async (page) => {
    await page.getByRole('button', { name: /Import table file|^\W*Nhập tệp bảng/ }).click();
    const dialog = page.locator('[role="dialog"][aria-modal="true"]');
    await dialog.waitFor();
    await setup(dialog, page);
  };
  const choose = (name: string, text: string) => (dialog: ReturnType<Page['locator']>) => dialog.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
  const badCells = (n: number) => file([version(1, { rows: Array.from({ length: n }, (_, i) => ['A', `x${i}`]) })]);
  const route = (name: string, prepare: RuleRoute['prepare']): RuleRoute => ({ path: '/reference-tables', name: `/reference-tables (Import table file: ${name})`, sidebar: true, table: true, prepare });
  return [
    route('no file', opened(async () => undefined)),
    route(
      'a valid file with warnings',
      opened(async (d) => {
        await choose('Grade caps.reftable.json', file([version(1, { validTo: '2026-06-30' }), version(2, { validFrom: '2026-03-01' })]))(d);
        await d.getByRole('textbox').first().waitFor();
      }),
    ),
    route(
      'a file with 20 versions and a long name',
      opened(async (d) => {
        await choose(`${'Long name '.repeat(9)}.reftable.json`, file(Array.from({ length: 20 }, (_, i) => version(i + 1, { validFrom: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}` })), 'Long name '.repeat(9).trim()))(d);
        await d.getByRole('textbox').first().waitFor();
      }),
    ),
    route(
      'a file with 3 errors',
      opened(async (d) => {
        await choose('bad.reftable.json', badCells(3))(d);
        await d.getByRole('alert').waitFor();
      }),
    ),
    route(
      'a file with 20 errors and more',
      opened(async (d) => {
        await choose('many.reftable.json', badCells(57))(d);
        await d.getByRole('alert').getByRole('listitem').nth(20).waitFor();
      }),
    ),
    route(
      'a name that is taken',
      opened(async (d) => {
        await choose('Grade caps.reftable.json', file([version(1)]))(d);
        await d.getByRole('textbox').first().fill('ot limits');
        await d.getByRole('alert').waitFor();
      }),
    ),
    route(
      'a failure of the import',
      opened(async (d, page) => {
        await choose('Grade caps.reftable.json', file([version(1)]))(d);
        await d.getByRole('textbox').first().fill('Raced name');
        // The name is taken after the dialog checked it: the store refuses and the dialog says what failed.
        await page.evaluate(() => (window as unknown as { dfwStore: { createRefTable: (i: object) => Promise<unknown> } }).dfwStore.createRefTable({ name: 'raced NAME', description: '', columns: [] }));
        await d.getByRole('button').last().click();
        await d.getByRole('alert').waitFor();
      }),
    ),
  ];
};


/**
 * The print layout editor (Phase 15, T15.21): the group "Print layout" and every state of the popup, on the Configure tab of an Output step. The names of the
 * buttons are English, so the pseudo-locale check skips the states that click by name (the group itself is checked).
 */
const textBox = (id: string, row: number, text: string, over: Record<string, unknown> = {}) => ({ id, kind: 'text', mode: 'first', col: 1, cols: 3, row, rows: 1, text, align: 'left', bold: false, size: 'normal', ...over });
function printEditorRoutes(): RuleRoute[] {
  const phase9 = { file: 'Result', format: 'xlsx', sheet: 'Rows', print: PREVIEW_PRINT };
  const withCanvas = (objects: unknown[]) => ({ file: 'Result', format: 'xlsx', sheet: 'Rows', print: { enabled: true, orientation: 'portrait', header: [], dateLine: '', signers: [], canvas: { objects } } });
  const table = { id: 'table', kind: 'table', mode: 'first', col: 1, row: 1, repeatHeader: true };
  const numbers = { id: 'numbers', kind: 'pageNumbers', mode: 'every', align: 'center' };
  const route = (name: string, settings: Record<string, unknown>, after: (page: Page, dialog: ReturnType<Page['locator']>) => Promise<void>): RuleRoute => {
    const base = stepRoute(`print editor: ${name}`, 'output', settings, 'configure', undefined, false);
    return {
      ...base,
      prepare: async (page) => {
        await base.prepare?.(page);
        await page.getByRole('complementary', { name: 'Step settings' }).getByRole('button', { name: 'Edit layout' }).click();
        const dialog = page.getByRole('dialog', { name: /Edit layout/ });
        await dialog.waitFor();
        await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
        await after(page, dialog);
      },
    };
  };
  const group = stepRoute('print editor: the group Print layout', 'output', phase9, 'configure');
  const many = [table, numbers, ...Array.from({ length: 30 }, (_, i) => textBox(`t${i + 1}`, 6 + i, `Line ${i + 1} of a long page of notes that wraps when the box is narrow`, { cols: 2 + (i % 2) }))];
  return [
    group,
    { ...stepRoute('print editor: a layout with a table only', 'output', withCanvas([table]), 'configure', undefined, false), name: '/flows/flow-step-output/versions/1 (print editor: group of a canvas layout)' },
    route('opened on a layout of Phase 9', phase9, async () => {}),
    route('empty (only the table)', withCanvas([table]), async () => {}),
    route('an object selected', phase9, async (_page, dialog) => {
      await dialog.getByRole('complementary', { name: 'Objects on the page' }).getByRole('button', { name: /^Text box/ }).first().click();
      await dialog.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' }).waitFor();
    }),
    route('30 objects', withCanvas(many), async () => {}),
    // A canvas that the reader refuses (an object on the table): the popup opens the layout of the group and says why.
    route('a saved layout that cannot be read', withCanvas([table, textBox('over', 1, 'On the table')]), async (_page, dialog) => {
      await dialog.getByText(/The saved layout cannot be read/).waitFor();
    }),
    // A block that is taller than a page: the object reads the warning of the plan under its name.
    route('a warning of the plan (a block taller than a page)', withCanvas([{ ...table, row: 3 }, { id: 'tall', kind: 'signatures', mode: 'follows', col: 1, cols: 3, row: 5, rows: 70, signers: [{ title: 'Maker', line: '(Ký)', name: '' }] }]), async (_page, dialog) => {
      await dialog.getByRole('complementary', { name: 'Objects on the page' }).locator('[role="status"]').first().waitFor();
    }),
    route('all pages shown, grid on', phase9, async (_page, dialog) => {
      await dialog.getByRole('switch', { name: 'Show all pages' }).click();
      await dialog.getByRole('switch', { name: 'Show grid' }).click();
    }),
    route('the image error', phase9, async (_page, dialog) => {
      await dialog.locator('input[data-image-input]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') });
      await dialog.getByRole('alert').first().waitFor();
    }),
    route('the cancel prompt', phase9, async (page, dialog) => {
      await dialog.getByRole('group', { name: 'Layout tools' }).getByRole('button', { name: 'Text', exact: true }).click();
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('dialog', { name: /Discard your changes/ }).waitFor();
    }),
  ];
}

export interface RuleRoute {
  path: string;
  /** Names this state of the route when the same path is listed twice. */
  name?: string;
  /** Screens with the page header share the title y and the first block y. */
  sidebar: boolean;
  /** False for a page that has the page header but no sidebar (the components page). */
  nav?: boolean;
  /** The route is expected to show table rows. */
  table?: boolean;
  /** The route loads data from the store, so a delayed load must show the skeleton. */
  skeleton?: boolean;
  /** The route shows a skeleton while it loads, but not in a table (the Run screen): only `aria-busy` and the delay are checked. */
  busy?: boolean;
  /** False when the route's own steps need the English texts, so the pseudo-locale check skips it. */
  pseudo?: boolean;
  /** The sidebar is collapsed to its 64 px rail in this state of the route. */
  railSidebar?: boolean;
  /** Runs before the page loads, for example to put data into the store. */
  before?: (page: Page) => Promise<void>;
  /** Puts the page in the state to check after it has loaded, for example by selecting a step. */
  prepare?: (page: Page) => Promise<void>;
}

/** Puts the named panels in the collapsed state before the page loads (the key of src/ui/panels/panel-state.ts). */
export const collapsePanels = (...ids: string[]) => async (page: Page): Promise<void> => {
  const state = Object.fromEntries(ids.map((id) => [id, true]));
  await page.addInitScript((json) => localStorage.setItem('dfw.panels', json), JSON.stringify(state));
};

const USERS_JSON = JSON.stringify([{ email: 'harold@example.com', password: 'correct horse battery' }]);
/** The sign-in screen needs the stand-in sign-in (D67): the key makes the app ask for a sign-in before it shows a route. */
const withSignIn = async (page: Page): Promise<void> => {
  await page.addInitScript((json) => localStorage.setItem('dfw.auth', json), USERS_JSON);
};

/** A signed-in person whose account has a flag (the change-password screen, the locked screen). */
const withAccountFlag = (flag: 'mustChangePassword' | 'locked') => async (page: Page): Promise<void> => {
  const snapshot = seedSnapshot();
  snapshot.users.find((u) => u.id === 'user-harold')![flag] = true;
  await page.addInitScript(([auth, seed]) => {
    localStorage.setItem('dfw.auth', auth!);
    localStorage.setItem('dfw.seed', seed!);
  }, [USERS_JSON, JSON.stringify(snapshot)] as const);
};
const signInAs = async (page: Page): Promise<void> => {
  await page.getByLabel(/Email/).fill('harold@example.com');
  await page.getByLabel(/^\W*Password\W*$/).fill('correct horse battery');
  await page.getByRole('button', { name: /^\W*Sign in\W*$/ }).click();
};


/** The dialog "Import a flow" with a file chosen (SPEC 20.4): `waitFor` is what the state shows. */
const importDialog = (file: { name: string; text: string } | null, waitFor: (dialog: ReturnType<Page['locator']>) => Promise<unknown>, after?: (dialog: ReturnType<Page['locator']>) => Promise<unknown>) => async (page: Page): Promise<void> => {
  await page.locator('tbody tr').first().waitFor();
  await page.getByRole('button', { name: /Import flow/ }).first().click();
  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  await dialog.waitFor();
  if (file) await dialog.locator('input[type=file]').setInputFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) });
  await waitFor(dialog);
  await after?.(dialog);
};
const FLOW_NODES_OK = [{ id: 'in', type: 'input_file', label: 'People', settings: { key: 'people' }, position: { x: 0, y: 0 } }];
const importFlowRoutes = (): RuleRoute[] => {
  const flowText = (nodes: unknown[], edges: unknown[] = []) => JSON.stringify({ schemaVersion: 7, name: 'Imported flow', nodes, edges });
  const errorsFor = (n: number) => flowText(Array.from({ length: n }, (_, i) => ({ id: `n${i}`, type: 'top_n', label: `Top ${i + 1}`, settings: { n: 'many' } })));
  const state = (name: string, prepare: RuleRoute['prepare']): RuleRoute => ({ path: '/flows', name: `/flows (import dialog: ${name})`, sidebar: true, table: true, prepare });
  return [
    state('no file', importDialog(null, async () => undefined)),
    state('a file with errors', importDialog({ name: 'bad.flow.json', text: errorsFor(3) }, (d) => d.getByRole('alert').waitFor())),
    state('a file with 60 errors', importDialog({ name: 'sixty.flow.json', text: errorsFor(60) }, (d) => d.getByRole('alert').getByRole('listitem').nth(20).waitFor())),
    state('a file with 27 errors', importDialog({ name: 'many.flow.json', text: errorsFor(27) }, (d) => d.getByRole('alert').getByRole('listitem').nth(20).waitFor())),
    state(
      'a valid flow with warnings',
      importDialog(
        {
          name: 'ok.flow.json',
          text: flowText(
            [...FLOW_NODES_OK, { id: 'q', type: 'sql', label: 'My query', settings: { sql: 'SELECT * FROM in1' }, position: { x: 1, y: 0 } }, { id: 'r', type: 'reference_table', label: 'Limits', settings: { table: 'No such table' }, position: { x: 2, y: 0 } }],
            [{ source: 'in', target: 'q' }],
          ),
        },
        (d) => d.getByRole('textbox').first().waitFor(),
      ),
    ),
    state(
      'a name that is too long',
      importDialog({ name: 'ok.flow.json', text: flowText(FLOW_NODES_OK) }, (d) => d.getByRole('textbox').first().waitFor(), async (d) => {
        await d.getByRole('textbox').first().fill('a'.repeat(101));
        await d.getByRole('alert').waitFor();
      }),
    ),
  ];
};


const aiDialog = (setup: (dialog: ReturnType<Page['locator']>, page: Page) => Promise<unknown>): RuleRoute['prepare'] => async (page) => {
  await page.locator('tbody tr').first().waitFor();
  await page.getByRole('button', { name: /Create with AI/ }).first().click();
  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  await dialog.waitFor();
  await setup(dialog, page);
};
const AI_REQUEST = 'In the timesheet, keep the rows where Hours is more than 8 and give me an Excel file with those rows.';
const aiCsv = { name: 'Timesheet.csv', mimeType: 'text/csv', buffer: Buffer.from('Employee,Hours,Day,Department\nAnn,9,D1,Sales\n') };
const wideCsv = (n: number) => ({ name: `Wide ${n}.csv`, mimeType: 'text/csv', buffer: Buffer.from(`${Array.from({ length: 100 }, (_, i) => `Column ${n}-${i + 1}`).join(',')}\n${Array.from({ length: 100 }, () => '1').join(',')}\n`) });
const aiFlow = (condition: string) => JSON.stringify({
  schemaVersion: 7,
  name: 'Long days',
  nodes: [
    { id: 'timesheet', type: 'input_file', label: 'Timesheet', settings: { key: 'Timesheet', headerRow: 1 } },
    { id: 'long_days', type: 'filter', label: 'Hours over 8', settings: { condition } },
    { id: 'result', type: 'output', label: 'Long days', settings: { file: 'Result', format: 'xlsx', sheet: 'Long days' } },
  ],
  edges: [
    { source: 'timesheet', target: 'long_days', targetHandle: 'in' },
    { source: 'long_days', sourceHandle: 'match', target: 'result', targetHandle: 'in1' },
  ],
});
const AI_GOOD_ANSWER = aiFlow('[Hours] > 8');
const AI_BAD_ANSWER = aiFlow('[Hours] >');
const toAnswer = async (d: ReturnType<Page['locator']>): Promise<void> => {
  await d.getByRole('textbox', { name: 'What should the flow do?' }).fill(AI_REQUEST);
  await d.getByRole('button', { name: 'Make the brief' }).click();
  await d.getByRole('button', { name: 'I have the answer' }).click();
  await d.getByRole('textbox', { name: 'The answer of the AI' }).waitFor();
};
const createWithAiRoutes = (): RuleRoute[] => {
  const state = (name: string, prepare: RuleRoute['prepare']): RuleRoute => ({ path: '/flows', name: `/flows (create with AI: ${name})`, sidebar: true, table: true, prepare });
  const typed = async (d: ReturnType<Page['locator']>) => d.getByRole('textbox', { name: 'What should the flow do?' }).fill(AI_REQUEST);
  return [
    state('step 1, empty', aiDialog(async () => undefined)),
    state('step 1, a description, a file and a table', aiDialog(async (d) => {
      await typed(d);
      await d.locator('input[type=file]').setInputFiles(aiCsv);
      await d.getByRole('article').waitFor();
      await d.getByRole('checkbox', { name: /OT limits/ }).click();
    })),
    state('step 1, a description that is too long', aiDialog(async (d) => {
      await d.getByRole('textbox', { name: 'What should the flow do?' }).fill('a'.repeat(4001));
      await d.getByRole('alert').first().waitFor();
    })),
    state('step 1, a header row that is not a number', aiDialog(async (d) => {
      await typed(d);
      await d.locator('input[type=file]').setInputFiles(aiCsv);
      await d.getByRole('article').waitFor();
      await d.getByRole('article').getByRole('textbox', { name: 'Header row' }).fill('0');
      await d.getByRole('alert').first().waitFor();
    })),
    state('step 2, the brief', aiDialog(async (d) => {
      await typed(d);
      await d.locator('input[type=file]').setInputFiles(aiCsv);
      await d.getByRole('article').waitFor();
      await d.getByRole('button', { name: 'Make the brief' }).click();
      await d.getByRole('textbox', { name: 'The brief for the AI' }).waitFor();
    })),
    state('step 2, copied', aiDialog(async (d, page) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await typed(d);
      await d.getByRole('button', { name: 'Make the brief' }).click();
      await d.getByRole('button', { name: /^\W*Copy\W*$/ }).click();
      await d.getByRole('button', { name: /Copied/ }).waitFor();
    })),
    state('step 1, a long description and 5 files of 100 columns', aiDialog(async (d) => {
      await d.getByRole('textbox', { name: 'What should the flow do?' }).fill(`${AI_REQUEST} `.repeat(40).slice(0, 4000));
      for (let i = 1; i <= 5; i++) await d.locator('input[type=file]').setInputFiles(wideCsv(i));
      await d.getByRole('article').nth(4).waitFor();
    })),
    state('step 2, a long brief', aiDialog(async (d) => {
      await d.getByRole('textbox', { name: 'What should the flow do?' }).fill(`${AI_REQUEST} `.repeat(40).slice(0, 4000));
      for (let i = 1; i <= 5; i++) await d.locator('input[type=file]').setInputFiles(wideCsv(i));
      await d.getByRole('article').nth(4).waitFor();
      await d.getByRole('button', { name: 'Make the brief' }).click();
      await d.getByRole('textbox', { name: 'The brief for the AI' }).waitFor();
    })),
    state('step 3, an answer with 60 errors', aiDialog(async (d) => {
      await toAnswer(d);
      await d.getByRole('textbox', { name: 'The answer of the AI' }).fill(JSON.stringify({ schemaVersion: 7, name: 'Many', nodes: Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, type: 'top_n', label: `Top ${i + 1}`, settings: { n: 'many' } })), edges: [] }));
      await d.getByRole('button', { name: 'Check the answer' }).click();
      await d.getByRole('alert').getByRole('listitem').nth(20).waitFor();
    })),
    state('step 3, empty', aiDialog(async (d) => {
      await toAnswer(d);
    })),
    state('step 3, an answer with errors', aiDialog(async (d) => {
      await toAnswer(d);
      await d.getByRole('textbox', { name: 'The answer of the AI' }).fill(AI_BAD_ANSWER);
      await d.getByRole('button', { name: 'Check the answer' }).click();
      await d.getByRole('alert').first().waitFor();
    })),
    state('step 3, the errors copied', aiDialog(async (d, page) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await toAnswer(d);
      await d.getByRole('textbox', { name: 'The answer of the AI' }).fill(AI_BAD_ANSWER);
      await d.getByRole('button', { name: 'Check the answer' }).click();
      await d.getByRole('button', { name: 'Copy the errors for the AI' }).click();
      await d.getByRole('button', { name: /Copied/ }).waitFor();
    })),
    state('step 3, a valid answer', aiDialog(async (d) => {
      await toAnswer(d);
      await d.getByRole('textbox', { name: 'The answer of the AI' }).fill(AI_GOOD_ANSWER);
      await d.getByRole('button', { name: 'Check the answer' }).click();
      await d.getByRole('status').first().waitFor();
    })),
  ];
};

export const ROUTES: RuleRoute[] = [
  // The sign-in screen has no sidebar and no page header. It is shown instead of any route when nobody is signed in.
  { path: '/flows', name: 'sign-in screen', sidebar: false, nav: false, before: withSignIn },
  {
    path: '/flows',
    name: 'sign-in screen with an error',
    sidebar: false,
    nav: false,
    before: withSignIn,
    prepare: async (page) => {
      await page.getByRole('button', { name: /^\W*Sign in\W*$/ }).click();
      await page.getByRole('alert').first().waitFor();
    },
  },
  {
    path: '/flows',
    name: 'change-password screen',
    sidebar: false,
    nav: false,
    before: withAccountFlag('mustChangePassword'),
    prepare: async (page) => {
      await signInAs(page);
      await page.getByRole('button', { name: /Save password/ }).waitFor();
      await page.getByRole('button', { name: /Save password/ }).click(); // the empty form shows its error
      await page.getByRole('alert').first().waitFor();
    },
  },
  {
    path: '/flows',
    name: 'locked-account screen',
    sidebar: false,
    nav: false,
    before: withAccountFlag('locked'),
    prepare: async (page) => {
      await signInAs(page);
      await page.getByRole('alert').first().waitFor();
    },
  },
  {
    path: '/flows',
    name: 'sign-in screen after a session ended',
    sidebar: false,
    nav: false,
    before: async (page) => {
      await withSignIn(page);
      await page.addInitScript(() => localStorage.setItem('dfw.authSession', JSON.stringify({ userId: 'memory-harold@example.com', email: 'harold@example.com' })));
    },
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Sign out' }).waitFor();
      await page.evaluate(() => (window as unknown as { dfwAuth: { expire: () => void } }).dfwAuth.expire());
      await page.getByText('Your session ended.').waitFor();
    },
  },
  {
    path: '/flows',
    name: 'sign-in screen after the inactivity limit',
    sidebar: false,
    nav: false,
    before: async (page) => {
      await withSignIn(page);
      await page.addInitScript(() => {
        localStorage.setItem('dfw.authSession', JSON.stringify({ userId: 'memory-harold@example.com', email: 'harold@example.com' }));
        localStorage.setItem('dfw.idleMs', '60000');
        localStorage.setItem('dfw.lastActivity', String(Date.now() - 3 * 3_600_000));
      });
    },
    // The quiet note (muted text with an info icon) above the form.
    prepare: async (page) => {
      await page.locator('p[role="status"][class*="quiet"]').waitFor();
    },
  },
  {
    path: '/flows',
    name: '/flows (inactivity dialog)',
    sidebar: true,
    table: true,
    before: async (page) => {
      await withSignIn(page);
      await page.addInitScript(() => {
        localStorage.setItem('dfw.authSession', JSON.stringify({ userId: 'memory-harold@example.com', email: 'harold@example.com' }));
        localStorage.setItem('dfw.idleMs', '60000');
      });
      await page.clock.install();
    },
    // 40 s without activity of a 60 s limit: the dialog with the countdown shows (the last 30 s).
    prepare: async (page) => {
      await page.locator('tbody tr').first().waitFor();
      await page.clock.fastForward(40_000);
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  {
    path: '/admin',
    name: '/admin (Texts tab)',
    sidebar: true,
    table: true,
    // The tab with the search field, two dropdowns, a table of 40 texts and the pager.
    prepare: async (page) => {
      await page.getByRole('tab', { name: /Texts/ }).click();
      await page.getByRole('button', { name: /Edit nav\.flows/ }).waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (Settings tab)',
    sidebar: true,
    // The card with the number field, the info button and Save.
    prepare: async (page) => {
      await page.getByRole('tab', { name: /Settings/ }).click();
      await page.locator('input[inputmode="numeric"]').waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (Settings tab, invalid value)',
    sidebar: true,
    // An error under the field, and Save off.
    prepare: async (page) => {
      await page.getByRole('tab', { name: /Settings/ }).click();
      const field = page.locator('input[inputmode="numeric"]');
      await field.fill('73');
      await page.getByRole('alert').first().waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (edit text dialog)',
    sidebar: true,
    prepare: async (page) => {
      await page.getByRole('tab', { name: /Texts/ }).click();
      await page.getByRole('button', { name: /Edit nav\.flows/ }).click();
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  { path: '/flows', sidebar: true, table: true, skeleton: true },
  { path: '/reference-tables', sidebar: true, table: true, skeleton: true },
  { path: '/admin', sidebar: true, table: true, skeleton: true },
  { path: '/flows/flow-timesheet/run', sidebar: true, busy: true },
  { path: '/flows/flow-timesheet/versions', sidebar: true, table: true, skeleton: true },
  // The builder has no sidebar and no page header.
  {
    path: '/flows/flow-timesheet/versions/4',
    sidebar: false,
    // With a step selected the settings panel is full (tabs, name field, dropdowns).
    prepare: async (page) => {
      await page.locator('.react-flow__node').first().click();
      await page.getByRole('complementary', { name: 'Step settings' }).getByRole('heading').waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Auto arrange: toast with Undo)',
    sidebar: false,
    // The canvas controls with the Auto arrange button, and the toast with its compact Undo button.
    prepare: async (page) => {
      // By position, not by name: the pseudo-locale check runs this route with every text changed. The buttons are zoom out, zoom in, Auto arrange, fit.
      await page.getByRole('toolbar').getByRole('button').nth(2).click();
      await page.locator('[role=status] button').nth(1).waitFor();
    },
  },
  {
    path: '/flows/flow-toolbar/versions/1',
    name: '/flows/flow-toolbar/versions/1 (selection toolbar, Snap to grid on)',
    sidebar: false,
    // Three steps in a row, far enough apart that the toolbar over them does not cover the next one to click (the toolbar is a fixed
    // size, so on a zoomed-out canvas it would cover its neighbours).
    before: async (page) => {
      const s = seedSnapshot();
      s.flows.push({
        id: 'flow-toolbar', name: 'Toolbar', ownerId: 'user-harold', scope: 'personal', deletedAt: null, groupIds: [],
        versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'draft', changeNote: '', definition: {
          schemaVersion: 1,
          nodes: [
            { id: 'a', type: 'input_file', label: 'Alpha', position: { x: 0, y: 100 }, settings: { key: 'a', headerRow: 1 } },
            { id: 'b', type: 'input_file', label: 'Bravo', position: { x: 360, y: 220 }, settings: { key: 'b', headerRow: 1 } },
            { id: 'c', type: 'input_file', label: 'Charlie', position: { x: 760, y: 100 }, settings: { key: 'c', headerRow: 1 } },
          ],
          edges: [],
        } }],
      });
      await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
    },
    // Three steps selected: the align and distribute toolbar over their box, and the Snap switch pressed.
    prepare: async (page) => {
      const cards = page.locator('.react-flow__node');
      await cards.nth(0).click();
      await cards.nth(1).click({ modifiers: ['Control'] });
      await cards.nth(2).click({ modifiers: ['Control'] });
      await page.locator('.react-flow__node-toolbar [role=toolbar]').waitFor();
      // By position (the pseudo-locale check changes every name): zoom out, zoom in, Auto arrange, Snap, fit.
      await page.locator('.react-flow__panel [role=toolbar]').getByRole('button').nth(3).click();
    },
  },
  {
    path: '/flows/flow-edge-drop/versions/1',
    sidebar: false,
    before: async (page) => {
      const s = seedSnapshot();
      s.flows.push({
        id: 'flow-edge-drop', name: 'Edge drop', ownerId: 'user-harold', scope: 'personal', deletedAt: null, groupIds: [],
        versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'draft', changeNote: '', definition: {
          schemaVersion: 1,
          nodes: [
            { id: 'a', type: 'input_file', label: 'Alpha', position: { x: 0, y: 100 }, settings: {} },
            { id: 'b', type: 'output', label: 'Omega', position: { x: 700, y: 100 }, settings: {} },
          ],
          edges: [{ source: 'a', target: 'b' }],
        } }],
      });
      await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
    },
    // The pill "Insert here" and the edge in primary, while the pointer holds a Column mapping step over the first edge.
    prepare: async (page) => {
      await page.locator('.react-flow__edge-path').first().waitFor({ state: 'attached' });
      const mid = await page.locator('.react-flow__edge-path').first().evaluate((p) => {
        const path = p as SVGPathElement;
        const pt = path.getPointAtLength(path.getTotalLength() / 2);
        const m = path.getScreenCTM()!;
        return { x: m.a * pt.x + m.e, y: m.d * pt.y + m.f };
      });
      // A drag over the edge, sent as an event: a real held mouse button would press the step button (scale 0.98) and fail its height.
      await page.evaluate(({ x, y }) => {
        const dt = new DataTransfer();
        dt.setData('application/x-dfw-step', 'column_mapping');
        dt.setData('application/x-dfw-step.column_mapping', '1');
        const target = document.elementFromPoint(x, y) ?? document.body;
        target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt }));
      }, mid);
      await page.locator('[class*=insertPill]').waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (step duplicated: toast and Duplicate button)',
    sidebar: false,
    // A step selected with its Duplicate button in the title row, then Ctrl+D: the copy is selected and the toast says it was pasted.
    prepare: async (page) => {
      await page.locator('.react-flow__node').first().click();
      await page.getByRole('complementary', { name: 'Step settings' }).getByRole('heading').waitFor();
      await page.keyboard.press('Control+KeyD');
      await page.locator('[role=status] button').first().waitFor();
    },
  },
  {
    path: REF_FLOW,
    name: `${REF_FLOW} (Reference table cards)`,
    sidebar: false,
    // A card with a table and a card that says to choose one.
    before: (page) =>
      seedReferenceStep(page, {
        nodes: [
          { id: 'limits', type: 'reference_table', label: 'Reference table', position: { x: 0, y: 0 }, settings: { table: 'OT types' } },
          { id: 'empty', type: 'reference_table', label: 'Reference table 2', position: { x: 280, y: 0 }, settings: {} },
        ],
      }),
    prepare: async (page) => {
      await page.locator('.react-flow__node').nth(1).waitFor();
    },
  },
  ...(
    [
      ['no table chosen', {}, undefined],
      ['table chosen: version and columns', {}, 'Closed range'],
      ['no version for the test date', {}, 'Old limits'],
      ['table not in the list', { settings: { table: 'Gone' } }, undefined],
      ['table not readable yet', { user: 'user-lan' as const, nodes: [] }, 'Closed range'],
    ] as const
  ).map(
    ([state, opts, table]): RuleRoute => ({
      path: REF_FLOW,
      name: `${REF_FLOW} (Reference table, Configure: ${state})`,
      sidebar: false,
      before: (page) =>
        seedReferenceStep(page, 'settings' in opts ? { nodes: [{ id: 'ref', type: 'reference_table', label: 'Reference table', position: { x: 0, y: 0 }, settings: opts.settings }] } : opts),
      // Without names that depend on the language, so the pseudo-locale check can run these states too.
      prepare: async (page) => {
        const settings = page.locator('#builder-settings');
        if ('nodes' in opts) await page.locator('#builder-steps [role=group]').first().getByRole('button').nth(1).click();
        else await page.locator('.react-flow__node').first().click();
        await settings.getByRole('tab').nth(1).click();
        const dropdown = settings.getByRole('tabpanel').getByRole('button').first();
        if (table) {
          await dropdown.click();
          await page.getByRole('option', { name: table, exact: true }).click();
        }
        await dropdown.waitFor();
      },
    }),
  ),
  {
    path: REF_FLOW,
    name: `${REF_FLOW} (Reference table, Test tab with rows)`,
    sidebar: false,
    before: (page) => seedReferenceStep(page, { nodes: [{ id: 'ref', type: 'reference_table', label: 'Reference table', position: { x: 0, y: 0 }, settings: { table: 'OT limits' } }] }),
    // The preview of the table: no file is needed, so the rows appear. No language-dependent names.
    prepare: async (page) => {
      const settings = page.locator('#builder-settings');
      await page.locator('.react-flow__node').first().click();
      await settings.getByRole('tab').nth(2).click();
      await settings.getByRole('tabpanel').getByRole('button').filter({ hasNotText: /\d{4}/ }).first().click();
      await settings.getByRole('table').locator('tbody tr').first().waitFor({ timeout: 30_000 });
    },
  },
  {
    path: REF_FLOW,
    name: `${REF_FLOW} (date check, Configure tab)`,
    sidebar: false,
    // A flow version of 2027 and a table whose last version ends in 2026: the warning under the dropdown.
    before: (page) => seedReferenceStep(page, { nodes: [{ id: 'ref', type: 'reference_table', label: 'Reference table', position: { x: 0, y: 0 }, settings: { table: 'Ends 2026' } }], validFrom: '2027-01-01', validTo: '2027-12-31' }),
    prepare: async (page) => {
      const settings = page.locator('#builder-settings');
      await page.locator('.react-flow__node').first().click();
      await settings.getByRole('tab').nth(1).click();
      await settings.getByRole('tabpanel').getByRole('status').first().waitFor();
    },
  },
  {
    path: REF_FLOW,
    name: `${REF_FLOW} (date check, publish dialog)`,
    sidebar: false,
    pseudo: false, // the Publish button is found by its English name
    before: (page) => seedReferenceStep(page, { nodes: [{ id: 'ref', type: 'reference_table', label: 'Reference table', position: { x: 0, y: 0 }, settings: { table: 'Ends 2026' } }], validFrom: '2027-01-01', validTo: '2027-12-31' }),
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Publish', exact: true }).click();
      await page.getByRole('dialog').getByRole('status').waitFor();
    },
  },
  {
    path: '/flows/flow-refstep/run',
    name: '/flows/flow-refstep/run (date check warning)',
    sidebar: true,
    busy: true,
    // A published flow that reads a table which ends in 2026: the warning above the list of versions.
    before: (page) => seedReferenceStep(page, { status: 'published', nodes: [{ id: 'ref', type: 'reference_table', label: 'Reference table', position: { x: 0, y: 0 }, settings: { table: 'Ends 2026' } }] }),
    prepare: async (page) => {
      await page.getByRole('status').first().waitFor();
    },
  },
  ...(
    [
      ['Configure: a bound field', 1, [{ key: 'sheet', label: 'Sheet to read', type: 'text', required: true, default: 'July' }], { key: 'people', sheet: { $param: 'sheet' }, headerRow: 1 }],
      ['Configure: a deleted parameter', 1, [{ key: 'other', label: 'Other', type: 'text', required: false }], { key: 'people', sheet: { $param: 'gone' }, headerRow: 1 }],
      ['Test: the value now', 2, [{ key: 'sheet', label: 'Sheet to read', type: 'text', required: true, default: 'July' }], { key: 'people', sheet: { $param: 'sheet' }, headerRow: 1 }],
      ['Test: a value that cannot be used', 2, [{ key: 'row', label: 'Header row number', type: 'number', required: true, default: 0 }], { key: 'people', headerRow: { $param: 'row' } }],
    ] as const
  ).map(
    ([state, tab, parameters, inputSettings]): RuleRoute => ({
      path: REF_FLOW,
      name: `${REF_FLOW} (parameter control, ${state})`,
      sidebar: false,
      before: (page) => seedReferenceStep(page, { parameters: [...parameters], nodes: [{ id: 'in', type: 'input_file', label: 'People', position: { x: 0, y: 0 }, settings: { ...inputSettings } }] }),
      // Without names that depend on the language, so the pseudo-locale check runs on these states too.
      prepare: async (page) => {
        await page.locator('.react-flow__node').first().click();
        const settings = page.locator('#builder-settings');
        await settings.getByRole('tab').nth(tab).click();
        await settings.getByRole('tabpanel').getByText(/\S/).first().waitFor();
      },
    }),
  ),
  ...(
    [
      ['with the group and a value', { key: 'sheet', label: 'Sheet to read', type: 'text', required: true, default: 'July' }],
      ['with the group and an error', { key: 'sheet', label: 'Sheet to read', type: 'text', required: true }],
    ] as const
  ).map(
    ([state, parameter]): RuleRoute => ({
      path: '/flows/flow-refstep/run',
      name: `/flows/flow-refstep/run (settings that use a parameter, ${state})`,
      sidebar: true,
      busy: true,
      before: (page) =>
        seedReferenceStep(page, {
          status: 'published',
          parameters: [{ ...parameter }],
          nodes: [
            { id: 'in', type: 'input_file', label: 'People', position: { x: 0, y: 0 }, settings: { key: 'people', sheet: { $param: 'sheet' }, headerRow: 1 } },
            { id: 'ref', type: 'reference_table', label: 'Limits table', position: { x: 0, y: 120 }, settings: { table: 'Closed range' } },
          ],
        }),
      // Three groups: the versions, the settings that use a parameter, and the files. No language-dependent names.
      prepare: async (page) => {
        await page.locator('[role=group]').nth(2).waitFor();
      },
    }),
  ),
  ...(
    [
      ['defaults', { key: 'people', headerRow: 1 }, 'draft', undefined],
      ['a marker row, a row to ignore, required columns', { key: 'people', headerRow: 2, firstColumn: 'C', lastColumn: 'H', stopAt: { kind: 'marker', text: 'Prepared by', match: 'starts_with', column: 'Label' }, ignoreRows: [{ column: 'Label', text: 'Subtotal' }], expect: ['Code', 'Amount'] }, 'draft', undefined],
      ['an empty-rows stop and a fixed row', { key: 'people', headerRow: 1, stopAt: { kind: 'blank_rows', count: 2 } }, 'draft', undefined],
      ['errors', { key: 'people', headerRow: 1 }, 'draft', 'A1'],
      ['read-only', { key: 'people', headerRow: 1, firstColumn: 'B', stopAt: { kind: 'row', row: 9 } }, 'published', undefined],
      // Phase 12 (SPEC 19.2): the three modes of the columns, with a long list of names (Vietnamese and long ones wrap in the 380 px panel).
      ['columns: chosen, a long list', { key: 'people', headerRow: 1, expect: ['Mã nhân viên', 'Họ và tên', 'Số giờ làm thêm trong tháng', 'Department', 'Overtime hours', 'Ghi chú', 'Employee ID', 'Date of joining', 'Line manager', 'Cost centre', 'Shift', 'Grade'] }, 'draft', undefined],
      ['columns: all except, a long list', { key: 'people', headerRow: 1, exclude: ['Mã nhân viên', 'Họ và tên', 'Số giờ làm thêm trong tháng', 'Department', 'Overtime hours', 'Ghi chú', 'Employee ID', 'Date of joining', 'Line manager', 'Cost centre', 'Shift', 'Grade'] }, 'draft', undefined],
      ['columns: all except, read-only', { key: 'people', headerRow: 1, exclude: ['Note'] }, 'published', undefined],
      ['columns: chosen, read-only', { key: 'people', headerRow: 1, expect: ['Code', 'Amount'] }, 'published', undefined],
    ] as const
  ).map(
    ([state, inputSettings, status, typed]): RuleRoute => ({
      path: REF_FLOW,
      name: `${REF_FLOW} (region settings, ${state})`,
      sidebar: false,
      before: (page) => seedReferenceStep(page, { status, ...('exclude' in inputSettings ? { schemaVersion: 7 } : {}), nodes: [{ id: 'in', type: 'input_file', label: 'People', position: { x: 0, y: 0 }, settings: { ...inputSettings } }] }),
      // Without names that depend on the language, so the pseudo-locale check runs on these states too.
      prepare: async (page) => {
        await page.locator('.react-flow__node').first().click();
        const settings = page.locator('#builder-settings');
        await settings.getByRole('tab').nth(1).click();
        const boxes = settings.getByRole('tabpanel').getByRole('textbox');
        // The boxes in order: name, sheet, header row, rows to skip, first column, last column.
        if (typed) await boxes.nth(4).fill(typed);
        await boxes.nth(4).waitFor();
      },
    }),
  ),
  ...(
    [
      ['no file', undefined, false],
      ['reading', 'title-and-footer (xlsx)', true],
      ['a clear result', 'title-and-footer (xlsx)', false],
      ['an ambiguous result', 'two-tables (xlsx)', false],
      ['no table found', 'text-only (csv)', false],
      ['an error', 'broken', false],
    ] as const
  ).map(
    ([state, layoutName, slow]): RuleRoute => ({
      path: REF_FLOW,
      name: `${REF_FLOW} (analyze file, ${state})`,
      sidebar: false,
      before: async (page) => {
        await seedReferenceStep(page, { nodes: [{ id: 'in', type: 'input_file', label: 'People', position: { x: 0, y: 0 }, settings: { key: 'people', headerRow: 1 } }] });
        if (slow) await page.addInitScript(() => localStorage.setItem('dfw.analyzeDelayMs', '600000'));
      },
      // Without names that depend on the language, so the pseudo-locale check runs on these states too.
      prepare: async (page) => {
        await page.locator('.react-flow__node').first().click();
        const settings = page.locator('#builder-settings');
        await settings.getByRole('tab').nth(2).click();
        if (layoutName === undefined) {
          await page.locator('[data-analyze=run]').waitFor();
          return;
        }
        const layout = [...clearLayouts(), ...ambiguousLayouts()].find((l) => l.name === layoutName);
        const file = layout
          ? { name: layout.file.name, mimeType: layout.format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(layout.file.bytes) }
          : { name: 'broken.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('not a table') };
        await settings.locator('input[type=file]').setInputFiles(file);
        await page.locator('[data-analyze=run]').click();
        if (slow) await settings.getByRole('progressbar').waitFor();
        else await settings.locator('[role=group] , [role=alert], [role=status]').first().waitFor();
        await page.waitForTimeout(300);
      },
    }),
  ),
  ...(
    [
      ['Test tab, a stop text that was not found', 'test'],
      ['Run screen, a stop text that was not found', 'run'],
    ] as const
  ).map(
    ([state, where]): RuleRoute => ({
      path: where === 'run' ? '/flows/flow-refstep/run' : REF_FLOW,
      name: `${where === 'run' ? '/flows/flow-refstep/run' : REF_FLOW} (${state})`,
      sidebar: where === 'run',
      busy: where === 'run' ? true : undefined,
      before: (page) =>
        seedReferenceStep(page, {
          status: where === 'run' ? 'published' : 'draft',
          nodes: [
            { id: 'in', type: 'input_file', label: 'People', position: { x: 0, y: 0 }, settings: { key: 'people', headerRow: 1, stopAt: { kind: 'marker', text: 'No such footer', match: 'contains' } } },
            { id: 'out', type: 'output', label: 'Result', position: { x: 0, y: 160 }, settings: { file: 'Result', format: 'xlsx', sheet: 'Rows' } },
          ],
          edges: [{ source: 'in', target: 'out' }],
        }),
      // The file is a small csv; the page waits for the result. No language-dependent names.
      prepare: async (page) => {
        const file = { name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from('Code,Amount\nK1,5\nK2,6\nK3,7\n') };
        if (where === 'run') {
          await page.locator('input[type=file]').setInputFiles(file);
          // The Run button is the first button after the group of files.
          await page.locator('[role=group]').last().locator('xpath=following::button[1]').click();
          await page.getByRole('status').filter({ has: page.locator('li') }).first().waitFor({ timeout: 60_000 });
        } else {
          await page.locator('.react-flow__node').first().click();
          const settings = page.locator('#builder-settings');
          await settings.getByRole('tab').nth(2).click();
          await settings.locator('input[type=file]').setInputFiles(file);
          await settings.getByRole('tabpanel').getByRole('button').last().click();
          await settings.getByRole('status').first().waitFor({ timeout: 30_000 });
        }
        await page.waitForTimeout(500);
      },
    }),
  ),
  {
    path: '/reference-tables',
    name: '/reference-tables (import dialog)',
    sidebar: true,
    table: true,
    // The empty dialog: the file button, the target chips, the reason that Import is off.
    prepare: async (page) => {
      await page.getByRole('button', { name: /Import file|^\W*Nhập tệp/ }).click();
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  {
    path: '/reference-tables',
    name: '/reference-tables (import dialog with a file)',
    sidebar: true,
    table: true,
    // A file with the preview, the columns with their types, and a new table target.
    prepare: async (page) => {
      await page.getByRole('button', { name: /Import file|^\W*Nhập tệp/ }).click();
      const text = ['Code,Limit,Valid from,Active', ...Array.from({ length: 30 }, (_, i) => `A${i},${i + 0.5},2026-09-30,true`)].join('\n');
      await page.locator('input[type=file]').setInputFiles({ name: 'limits.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
      await page.getByRole('table').last().waitFor();
    },
  },
  {
    path: '/reference-tables',
    name: '/reference-tables (import dialog with problems)',
    sidebar: true,
    table: true,
    // Cell problems under the columns: five of them and "and n more".
    pseudo: false,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Import file' }).click();
      const text = ['n,d', '1,2026-09-30', '2,2026-09-30', '3,2026-09-30', ...Array.from({ length: 9 }, (_, i) => `bad${i},not a date`)].join('\n');
      await page.locator('input[type=file]').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
      await page.getByRole('button', { name: /^Type of column 1/ }).click();
      await page.getByRole('option', { name: 'Number' }).click();
      await page.getByRole('alert').filter({ hasText: 'Row ' }).waitFor();
    },
  },
  ...exportMenuRoutes(),
  ...importTableRoutes(),
  { path: '/dev/components', sidebar: true, nav: false },
  {
    path: '/dev/components',
    name: '/dev/components (wide dialog with the preview table)',
    sidebar: true,
    nav: false,
    // The button after the danger button of the Confirm card opens the wide dialog (by position: the pseudo-locale check changes every name).
    prepare: async (page) => {
      await page.locator('main [data-variant=danger]').last().locator('xpath=following-sibling::button').click();
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  { path: '/reference-tables', name: '/reference-tables (list collapsed)', sidebar: true, table: true, before: collapsePanels('refList') },
  // The builder with each panel collapsed (SPEC 12.4, T5.4); T5.6 adds the width rule for them.
  ...([['steps'], ['settings'], ['steps', 'settings']] as const).map(
    (ids): RuleRoute => ({ path: '/flows/flow-timesheet/versions/4', name: `/flows/flow-timesheet/versions/4 (${ids.join(' and ')} collapsed)`, sidebar: false, before: collapsePanels(...ids) }),
  ),
  ...(['/flows', '/admin', '/flows/flow-timesheet/run'] as const).map(
    (path): RuleRoute => ({ path, name: `${path} (sidebar rail)`, sidebar: true, railSidebar: true, before: collapsePanels('sidebar') }),
  ),
  // The card and the Configure form (or the Test tab) of the new steps of Phase 8, each in its states (SPEC 15.4).
  stepRoute('Sort: no key', 'sort', {}, 'configure'),
  stepRoute('Sort: two keys', 'sort', { keys: [{ column: 'hours', direction: 'desc' }, { expression: '[hours] + 1' }] }, 'configure'),
  stepRoute('Remove duplicates: all columns', 'dedupe', {}, 'configure'),
  stepRoute('Remove duplicates: two columns, keep the last', 'dedupe', { columns: ['name', 'hours'], keep: 'last' }, 'configure'),
  stepRoute('Remove duplicates: Test tab with two outputs', 'dedupe', {}, 'test'),
  stepRoute('Split column: new step', 'split_column', { column: '', cut: 'space', names: [], rest: 'last', trim: true, keepOriginal: false }, 'configure'),
  stepRoute('Split column: Vietnamese name at the last space', 'split_column', { column: 'Name', cut: 'last_space', names: ['Family and middle', 'Given'], rest: 'last', trim: true, keepOriginal: false }, 'configure'),
  stepRoute('Split column: given text, rest dropped, original kept', 'split_column', { column: 'Codes', cut: 'text', separator: ' - ', names: ['A', 'B', 'C'], rest: 'drop', trim: false, keepOriginal: true }, 'configure'),
  stepRoute('Clean text: new step', 'clean_text', { columns: [], trim: true, collapse: true, nonPrinting: false, caseMode: 'keep', removeMarks: false, target: 'replace' }, 'configure'),
  stepRoute('Clean text: marks and Proper Case, two columns', 'clean_text', { columns: ['name', 'note'], trim: true, collapse: true, nonPrinting: true, caseMode: 'proper', removeMarks: true, target: 'replace' }, 'configure'),
  stepRoute('Clean text: new columns with a suffix', 'clean_text', { columns: ['name'], trim: true, collapse: false, nonPrinting: false, caseMode: 'upper', removeMarks: false, target: 'suffix', suffix: '_clean' }, 'configure'),
  stepRoute('Check: new step', 'check', { rules: [], stop: false }, 'configure'),
  stepRoute('Check: two rules, stop the run', 'check', { rules: [{ name: 'Hours range', condition: 'AND([hours] >= 0, [hours] <= 24)', message: 'Hours must be from 0 to 24.' }, { name: 'Department', condition: 'NOT(ISBLANK([dept]))', message: 'A department is required.' }], stop: true }, 'configure'),
  stepRoute('Check: an unfinished rule', 'check', { rules: [{ name: '', condition: '[hours] >', message: '' }], stop: false }, 'configure'),
  stepRoute('Check: Test tab with two outputs', 'check', { rules: [{ name: 'Hours range', condition: '[hours] <= 24', message: 'Too many hours.' }], stop: false }, 'test'),
  stepRoute('Compare: new step', 'compare', { keys: [], compare: [] }, 'configure'),
  stepRoute('Compare: two keys, listed columns', 'compare', { keys: [{ new: 'Id', old: 'Code' }, { new: 'Dept', old: 'Dept' }], compare: ['Hours', 'Name'] }, 'configure'),
  stepRoute('Compare: Test tab with three outputs', 'compare', { keys: [{ new: 'Id', old: 'Id' }], compare: [] }, 'test'),
  stepRoute('List columns: the Configure tab', 'column_list', {}, 'configure'),
  stepRoute('List columns: the Test tab', 'column_list', {}, 'test'),
  stepRoute('Top N: defaults', 'top_n', { n: 10, order: 'largest', groupBy: [] }, 'configure'),
  stepRoute('Top N: smallest by a formula, grouped', 'top_n', { n: 3, order: 'smallest', by: { expression: '[hours] * 2' }, groupBy: ['dept'] }, 'configure'),
  stepRoute('Top N: first rows', 'top_n', { n: 5, order: 'first', groupBy: [] }, 'configure'),
  stepRoute('Top N: N from a parameter', 'top_n', { n: { $param: 'n' }, order: 'first', groupBy: [] }, 'configure', [{ key: 'n', label: 'How many', type: 'number', required: true }]),
  // The group "Print layout" of an Output step (SPEC 16.1) in its states: off, on with the defaults, filled, with errors, at the limits.
  stepRoute('Output: print layout off', 'output', { file: 'Result', format: 'xlsx', sheet: 'Rows' }, 'configure'),
  stepRoute('Output: print layout on, the defaults', 'output', { file: 'Result', format: 'xlsx', sheet: 'Rows', print: { enabled: true } }, 'configure'),
  stepRoute('Output: print layout filled', 'output', {
    file: 'Result', format: 'xlsx', sheet: 'Rows',
    print: {
      enabled: true, paper: 'A3', orientation: 'landscape', margins: 'narrow', fitWidth: true, repeatHeader: true, pageNumbers: false,
      header: [{ text: 'BÁO CÁO CHẤM CÔNG THÁNG {month_year}', align: 'center', bold: true, size: 'large' }, { text: 'Đơn vị: {param:unit}', align: 'left', bold: false, size: 'normal' }],
      dateLine: 'Hà Nội, ngày {day} tháng {month} năm {year}',
      signers: [{ title: 'Người lập biểu', line: '(Ký, ghi rõ họ tên)', name: 'Nguyễn Văn An' }, { title: 'Giám đốc', line: '(Ký, ghi rõ họ tên)', name: '' }],
    },
  }, 'configure', [{ key: 'unit', label: 'Unit', type: 'text', required: false }]),
  // The fields of the print layout that take a parameter (SPEC 13.3): bound fields on the Configure tab, and what a run uses on the Test tab.
  stepRoute('Output: print layout with fields bound to parameters', 'output', {
    file: 'Result', format: 'xlsx', sheet: 'Rows',
    print: {
      enabled: true, paper: 'A3', orientation: 'landscape', margins: 'normal', fitWidth: true, repeatHeader: true, pageNumbers: true,
      header: [{ text: { $param: 'title' }, align: 'center', bold: true, size: 'large' }, { text: 'A fixed line', align: 'left', bold: false, size: 'normal' }],
      dateLine: { $param: 'title' },
      signers: [{ title: { $param: 'title' }, line: '(Ký, ghi rõ họ tên)', name: { $param: 'title' } }],
    },
  }, 'configure', [{ key: 'title', label: 'Title', type: 'text', required: false, default: 'BÁO CÁO' }]),
  stepRoute('Output: print layout with fields bound to parameters, Test tab', 'output', {
    file: 'Result', format: 'xlsx', sheet: 'Rows',
    print: { enabled: true, header: [{ text: { $param: 'title' }, align: 'center', bold: true, size: 'large' }], signers: [] },
  }, 'test', [{ key: 'title', label: 'Title', type: 'text', required: false, default: 'BÁO CÁO' }]),
  stepRoute('Output: print layout with errors', 'output', {
    file: 'Result', format: 'xlsx', sheet: 'Rows',
    print: { enabled: true, header: [{ text: 'Report {nope}', align: 'center', bold: true, size: 'large' }, { text: '{param:missing}', align: 'left', bold: false, size: 'normal' }, { text: 'x'.repeat(201), align: 'left', bold: false, size: 'normal' }], dateLine: 'Ngày {day}', signers: [] },
  }, 'configure', undefined, false),
  stepRoute('Output: print layout at the limits', 'output', {
    file: 'Result', format: 'xlsx', sheet: 'Rows',
    print: {
      enabled: true,
      header: Array.from({ length: 6 }, (_, i) => ({ text: `Line ${i + 1}`, align: 'left', bold: false, size: 'normal' })),
      dateLine: '',
      signers: Array.from({ length: 5 }, (_, i) => ({ title: `Signer ${i + 1}`, line: '(Ký, ghi rõ họ tên)', name: '' })),
    },
  }, 'configure'),
  // The group "Sheets" of an Output step (SPEC 17.2) in each state: one sheet added, three sheets, no source, a clash of names, the limit, a name from a parameter, csv.
  sheetsRoute('Sheets: two sheets', [{ source: 'f:match', name: 'Over 8' }, { source: 'f:nomatch', name: 'Rest' }]),
  sheetsRoute('Sheets: three sheets, one with a layout and a sort, one with columns', [
    { source: 'f:match', name: 'Over 8', sort: [{ column: 'hours', direction: 'desc' }], print: PREVIEW_PRINT },
    { source: 'f:nomatch', name: 'Rest', columns: ['name', 'hours'], numberLikeText: ['code'] },
    { source: 'a:out', name: 'All' },
  ]),
  sheetsRoute('Sheets: a sheet with no source', [{ source: 'f:match', name: 'Over 8' }, { source: '', name: 'Rest' }], { edges: [{ source: 'f', sourceHandle: 'match' }] }),
  // The sentence about two sheets with one name comes from the engine and is English only, as the sentences about a layout edited by hand.
  sheetsRoute('Sheets: two sheets with one name', [{ source: 'f:match', name: 'Same' }, { source: 'f:nomatch', name: 'same' }], { pseudo: false }),
  sheetsRoute('Sheets: a connection with no sheet', [{ source: 'f:match', name: 'Over 8' }], { edges: [{ source: 'f', sourceHandle: 'match' }, { source: 'f', sourceHandle: 'nomatch' }] }),
  sheetsRoute('Sheets: a sheet whose source is not its connection', [{ source: 'f:nomatch', name: 'Over 8' }, { source: 'f:match', name: 'Rest' }], { edges: [{ source: 'f', sourceHandle: 'match' }, { source: 'f', sourceHandle: 'nomatch' }] }),
  sheetsRoute('Sheets: twenty sheets, Add sheet is off', Array.from({ length: 20 }, (_, i) => ({ source: 'a:out', name: `Sheet ${i + 1}` }))),
  sheetsRoute('Sheets: the name and the layout of a sheet take parameters', [
    { source: 'f:match', name: { $param: 'title' }, print: { enabled: true, header: [{ text: { $param: 'title' }, align: 'center', bold: true, size: 'large' }], signers: [] } },
    { source: 'f:nomatch', name: 'Rest' },
  ], { parameters: [{ key: 'title', label: 'Title', type: 'text', required: false, help: 'A title.' }] }),
  sheetsRoute('Sheets: the format csv with two sheets', [{ source: 'f:match', name: 'Over 8' }, { source: 'f:nomatch', name: 'Rest' }], { format: 'csv' }),
  // The sheet tabs of the Test tab (SPEC 17.2 item 8): before a preview, and after one on the second sheet, which has no layout.
  sheetsRoute('Sheets: the tabs of the Test tab', [{ source: 'f:match', name: 'Over 8', print: PREVIEW_PRINT }, { source: 'f:nomatch', name: 'Rest' }], { tab: 'test' }),
  (() => {
    const base = sheetsRoute('Sheets: the tabs of the Test tab after a preview', [{ source: 'f:match', name: 'Over 8', print: PREVIEW_PRINT }, { source: 'f:nomatch', name: 'Rest' }], { tab: 'test' });
    return {
      ...base,
      prepare: async (page: Page) => {
        await base.prepare?.(page);
        const panel = page.getByRole('complementary', { name: 'Step settings' });
        await panel.locator('input[type=file]').setInputFiles({ name: 'rows.csv', mimeType: 'text/csv', buffer: Buffer.from('hours\n5\n9\n12\n') });
        await panel.locator('div[style*="flex-wrap"] > button').first().click();
        await panel.locator('[class*=pages] [role=img]').first().waitFor({ timeout: 60_000 });
      },
    };
  })(),
  // The print preview of the Test tab (SPEC 16.1 item 8): no rows yet, one page, first and last page, the large dialog, a table with no rows.
  { ...stepRoute('Output: print preview, no rows yet', 'output', { file: 'Result', format: 'xlsx', sheet: 'Rows', print: PREVIEW_PRINT }, 'test') },
  printPreviewRoute('Output: print preview, one page', 20, false),
  printPreviewRoute('Output: print preview, first and last page', 300, false),
  printPreviewRoute('Output: print preview, the large dialog', 300, true),
  printPreviewRoute('Output: print preview, no rows', 0, false),
  // The zoom bar of the large dialog (SPEC 17.1) in each state: Fit width, 100 %, a large level that pans, the two limits, the first and the last page.
  zoomRoute('Print zoom: Fit width, first page', null),
  zoomRoute('Print zoom: 100 %', 100),
  zoomRoute('Print zoom: 300 %, the page pans', 300),
  zoomRoute('Print zoom: 400 %, zoom in disabled', 400),
  zoomRoute('Print zoom: 25 %, zoom out disabled', 25),
  zoomRoute('Print zoom: the last page, next disabled', 100, true),
  zoomRoute('Print zoom: one page only', null, false, 20),
  // The canvas with the cards of all seven new steps (the icons, the names of the handles), and the step list with its seven groups.
  { path: '/flows/flow-all-steps/versions/1', name: '/flows/flow-all-steps/versions/1 (the cards of the new steps)', sidebar: false, before: seedAllSteps, prepare: async (page) => { await page.locator('.react-flow__node').nth(8).waitFor(); } },
  { path: '/flows/flow-all-steps/run', name: '/flows/flow-all-steps/run (a flow of the new steps)', sidebar: true, busy: true, before: seedAllSteps },
  // The preview popup (SPEC 15.3) in its states. Selectors are structural: the pseudo-locale check changes every name.
  ...(
    [
      ['rows', bigCsv(250), undefined],
      ['Find with matches and their count', bigCsv(250), 'row9'],
      ['Find with no match', bigCsv(250), 'no such text'],
      ['no rows', 'k,v\n', undefined],
    ] as const
  ).map(
    ([state, text, find]): RuleRoute => ({
      path: '/flows/flow-popup/versions/1',
      name: `/flows/flow-popup/versions/1 (preview popup: ${state})`,
      sidebar: false,
      before: async (page) => {
        const s = seedSnapshot();
        s.flows.push({
          id: 'flow-popup', name: 'Popup', ownerId: 'user-harold', scope: 'personal', deletedAt: null, groupIds: [],
          versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'draft', changeNote: '', definition: {
            schemaVersion: 1,
            nodes: [
              { id: 'a', type: 'input_file', label: 'Alpha', position: { x: 0, y: 100 }, settings: { key: 'a', headerRow: 1 } },
              { id: 'b', type: 'column_mapping', label: 'Beta', position: { x: 400, y: 100 }, settings: { columns: [] } },
            ],
            edges: [{ source: 'a', target: 'b' }],
          } }],
        });
        await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
      },
      prepare: async (page) => {
        await page.locator('.react-flow__node').nth(1).click();
        const panel = page.getByRole('complementary', { name: 'Step settings' });
        await panel.getByRole('tab').nth(2).click();
        await panel.locator('input[type=file]').setInputFiles({ name: 'popup.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
        await panel.locator('div[style*="flex-wrap"] > button').first().click();
        const expand = panel.locator('[class*=countRow] button');
        await expand.waitFor({ timeout: 30_000 });
        await expand.click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        if (find) await dialog.locator('input[type=text]').fill(find);
      },
    }),
  ),
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Test tab)',
    sidebar: false,
    // The Test tab holds the date picker, the file rows, the output chips and the preview button.
    prepare: async (page) => {
      await page.locator('.react-flow__node').first().click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Test' }).click();
      await panel.getByRole('button', { name: 'Preview first rows' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Configure tab)',
    sidebar: false,
    // The Configure tab of an Input file step: text fields, a checkbox and hints.
    prepare: async (page) => {
      await page.locator('.react-flow__node').first().click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('textbox', { name: 'Header row' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Column mapping grid)',
    sidebar: false,
    // A Column mapping step with one row: checkbox, two text fields, a type dropdown and a remove button.
    prepare: async (page) => {
      await page.locator('.react-flow__node').filter({ hasText: 'Column mapping' }).first().click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('button', { name: 'Add column' }).click();
      await panel.getByRole('list', { name: 'Column mapping rows' }).getByRole('listitem').waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Formula editor)',
    sidebar: false,
    // A new Formula column step: name field, formula text, message, function buttons, load columns.
    prepare: async (page) => {
      await page.getByRole('button', { name: /Add step\W*Formula column/ }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('textbox', { name: 'Formula' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (function list open)',
    sidebar: false,
    // The dialog with the searchable list of all functions.
    prepare: async (page) => {
      await page.getByRole('button', { name: /Add step\W*Formula column/ }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('button', { name: 'All functions' }).click();
      await page.getByRole('dialog', { name: 'All functions' }).getByRole('button', { name: /Insert IF\W*$/ }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Lookup form)',
    sidebar: false,
    // A Lookup / Join step with a key pair and a brought column: dropdowns, text fields and remove buttons.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step Lookup / Join' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('button', { name: 'Add key pair' }).click();
      await panel.getByRole('button', { name: 'Add column to bring' }).click();
      await panel.getByRole('button', { name: 'Remove brought column 1' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Group by form)',
    sidebar: false,
    // A Group by step with an aggregation row and a group column chip.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step Group by' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('textbox', { name: 'Column name' }).fill('dept');
      await panel.getByRole('button', { name: /^\W*Add\W*$/ }).click();
      await panel.getByRole('button', { name: 'Add aggregation' }).click();
      await panel.getByRole('button', { name: 'Remove aggregation 1' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Unpivot form)',
    sidebar: false,
    // An Unpivot step with a column in each list: chips, text fields, a checkbox.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step Unpivot' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      const keep = panel.getByRole('group', { name: 'Columns to keep' });
      await keep.getByRole('textbox', { name: 'Column name' }).fill('id');
      await keep.getByRole('button', { name: /^\W*Add\W*$/ }).click();
      await keep.getByRole('button', { name: 'Remove id from Columns to keep' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Pivot form, reference table)',
    sidebar: false,
    // A Pivot step whose new columns come from a reference table: three dropdowns and text fields.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step Pivot' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('button', { name: /^\W*The new columns come from/ }).click();
      await page.getByRole('option', { name: /^\W*A reference table/ }).click();
      await panel.getByRole('button', { name: /^\W*Reference table/ }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Output form)',
    sidebar: false,
    // An Output step with a column sort key and the column list switched on.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step Output' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('button', { name: 'Add sort key' }).click();
      await panel.getByRole('checkbox', { name: 'Write all columns' }).click();
      await panel.getByRole('button', { name: 'Remove sort key 1' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (Append form)',
    sidebar: false,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step Append' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('button', { name: /^\W*Match columns/ }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (SQL form)',
    sidebar: false,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Add step SQL' }).click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: 'Configure' }).click();
      await panel.getByRole('textbox', { name: 'SQL query' }).fill('SELECT * FROM in1');
    },
  },
  {
    path: '/flows/flow-timesheet/versions/3',
    name: '/flows/flow-timesheet/versions/3 (published, read-only notice)',
    sidebar: false,
    // A published version: the version dropdown, the notice with its button, no Save draft or Publish.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'New version from this' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (publish dialog)',
    sidebar: false,
    // The confirm dialog that says which version the publish ends.
    prepare: async (page) => {
      await page.getByRole('banner').getByRole('button', { name: 'Publish' }).click();
      await page.getByRole('dialog', { name: 'Publish v4?' }).waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/3',
    name: '/flows/flow-timesheet/versions/3 (new version dialog)',
    sidebar: false,
    // The dialog with the date picker for the start of the new version.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'New version from this' }).click();
      await page.getByRole('dialog', { name: 'New version from v3' }).waitFor();
    },
  },
  {
    path: '/flows/flow-run/run',
    name: '/flows/flow-run/run (a finished run)',
    sidebar: true,
    table: true,
    before: seedRunnableFlow,
    // The three cards with a file chosen, the progress gone, the result tab and its table.
    prepare: async (page) => {
      await page.locator('input[type=file]').setInputFiles({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from('name,kind\nAnn,WEEK\nBob,MONTH\n') });
      await page.getByRole('button', { name: /^\W*Run flow\W*$/ }).click();
      await page.getByRole('heading', { name: 'Result: run finished' }).waitFor({ timeout: 60_000 });
    },
  },
  {
    path: '/flows/flow-param/run',
    name: '/flows/flow-param/run (Parameters card)',
    sidebar: true,
    before: seedParameterFlow,
    // The Parameters card with one input of each type. The required date is blank: the note says so, and its error shows after the field was touched.
    prepare: async (page) => {
      await page.getByRole('status').filter({ hasText: /Cut-off date/ }).waitFor();
      await page.getByRole('button', { name: /Choose a date/ }).focus();
      await page.getByRole('button', { name: /Choose a date/ }).blur();
      await page.getByRole('alert').first().waitFor();
    },
  },
  {
    path: '/flows/flow-param/versions/2',
    name: '/flows/flow-param/versions/2 (Parameters panel)',
    sidebar: false,
    before: seedParameterFlow,
    // A draft with five parameters and no step selected: the Parameters panel with a control for each type of default.
    prepare: async (page) => {
      await page.getByRole('group', { name: /Parameter 5/ }).waitFor();
    },
  },
  {
    path: '/flows/flow-param/versions/2',
    name: '/flows/flow-param/versions/2 (Test values of the parameters)',
    sidebar: false,
    before: seedParameterFlow,
    // The Test tab of the Filter step, which reads the date parameter: its input, the note, and the error after the field was left.
    prepare: async (page) => {
      await page.locator('.react-flow__node').filter({ hasText: 'Keep' }).first().click();
      const panel = page.getByRole('complementary', { name: 'Step settings' });
      await panel.getByRole('tab', { name: /Test/ }).click();
      await panel.getByRole('status').filter({ hasText: /Cut-off date/ }).waitFor();
      await panel.getByRole('button', { name: /Choose a date/ }).focus();
      await panel.getByRole('button', { name: /Choose a date/ }).blur();
      await panel.getByRole('alert').first().waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions',
    name: '/flows/flow-timesheet/versions (new version dialog with a clash)',
    sidebar: true,
    pseudo: false, // its steps click buttons by their exact English names
    // The dialog with the date picker and the message about a start day inside an existing version.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'New version', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'New version from v4' });
      await dialog.getByRole('button', { name: /^Valid from:/ }).click();
      for (let i = 0; i < 6; i++) await page.keyboard.press('PageUp');
      await page.keyboard.press('Enter');
      await dialog.getByRole('alert').waitFor();
    },
  },
  // The link of a reference table (SPEC 16.2 item 1): the line of a linked table, the dialog in its states, the New table dialog with the switch.
  { path: '/reference-tables?table=ref-linked&v=2', name: '/reference-tables (a linked table: the line and its draft)', sidebar: true, table: true, before: seedLinkTables },
  linkDialogRoute('link dialog: nothing chosen', 'ref-costs'),
  linkDialogRoute('link dialog: a table and a column, the count of rows', 'ref-costs', 'Departments'),
  linkDialogRoute('link dialog: a table that would make a cycle is left out', 'ref-dept'),
  linkDialogRoute('link dialog: a table with no column', 'ref-costs', 'No columns'),
  {
    path: '/reference-tables',
    name: '/reference-tables (New table dialog: the values from another table)',
    sidebar: true,
    before: seedLinkTables,
    prepare: async (page) => {
      await page.getByRole('button', { name: /New table/ }).first().click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      await dialog.getByRole('switch').click();
      await dialog.getByRole('button', { name: /Take the values from the table/ }).click();
      await page.getByRole('option', { name: 'Departments' }).click();
    },
  },
  // The notice of a linked table (SPEC 16.2 item 4): on the published version (with "Open the draft"), on the draft (New and "Not in A any more"), the publish dialog with its warning, the dot in the rail.
  { path: '/reference-tables?table=ref-linked&v=1', name: '/reference-tables (notice of a linked table, with Open the draft)', sidebar: true, table: true, before: seedNotice },
  { path: '/reference-tables?table=ref-linked&v=2', name: '/reference-tables (linked draft with New and Not in A any more rows)', sidebar: true, table: true, before: seedNotice },
  {
    path: '/reference-tables?table=ref-linked&v=2',
    name: '/reference-tables (publish dialog with the empty columns warning)',
    sidebar: true,
    before: seedNotice,
    prepare: async (page) => {
      await page.getByRole('button', { name: /Publish/ }).first().click();
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  { path: '/reference-tables?table=ref-linked&v=1', name: '/reference-tables (notice of a linked table, sidebar rail)', sidebar: true, railSidebar: true, table: true, before: async (page) => { await seedNotice(page); await collapsePanels('sidebar')(page); } },
  {
    path: '/reference-tables?table=ref-big&v=1',
    name: '/reference-tables (an editable draft with a pager)',
    sidebar: true,
    table: true,
    before: seedBigDraft,
    // Input cells in 57 px rows, the remove buttons, the pager and the toolbar of a draft.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Next rows' }).waitFor();
    },
  },
  {
    path: '/reference-tables?table=ref-big&v=1',
    name: '/reference-tables (paste dialog)',
    sidebar: true,
    before: seedBigDraft,
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for this table/ }).click();
      await page.getByRole('option', { name: /Paste from Excel/ }).click();
      await page.getByRole('dialog', { name: 'Paste from Excel' }).waitFor();
    },
  },
  {
    path: '/reference-tables?table=ref-big&v=1',
    name: '/reference-tables (columns dialog with a problem)',
    sidebar: true,
    pseudo: false, // its steps need the English texts
    before: seedBigDraft,
    // One row per column: name, type, remove; Add column; the message that keeps Apply off.
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for this table/ }).click();
      await page.getByRole('option', { name: 'Columns', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Columns of the draft' });
      await dialog.getByRole('textbox', { name: 'Name of column 2' }).fill('ID');
      await dialog.getByRole('alert').waitFor();
    },
  },
  {
    path: '/reference-tables?table=ref-big&v=1',
    name: '/reference-tables (description dialog)',
    sidebar: true,
    before: seedBigDraft,
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for this table/ }).click();
      await page.getByRole('option', { name: /Edit description/ }).click();
      await page.getByRole('dialog', { name: 'Description of the table' }).waitFor();
    },
  },
  {
    path: '/reference-tables',
    name: '/reference-tables (as a user, tables of own flows)',
    sidebar: true,
    table: true,
    // A user: no admin buttons, the list with a Used by line in each item, and the Used by line above the grid.
    before: seedUserTables,
  },
  {
    path: '/reference-tables',
    name: '/reference-tables (as a user, no table is read)',
    sidebar: true,
    // The empty state of a user whose flows read no table.
    before: async (page) => {
      const s = seedSnapshot();
      s.currentUserId = 'user-minh';
      await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
    },
  },
  {
    path: '/reference-tables',
    name: '/reference-tables (new table dialog)',
    sidebar: true,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'New table' }).first().click();
      await page.getByRole('dialog', { name: 'New reference table' }).waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (add user dialog)',
    sidebar: true,
    // The Create account dialog: three fields, the role dropdown, the password row with Generate and Copy, a checkbox.
    prepare: async (page) => {
      await page.getByRole('button', { name: /^\W*Add user\W*$/ }).first().click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: /Generate/ }).click();
      await dialog.getByRole('button', { name: /Copy/ }).waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (user menu open)',
    sidebar: true,
    // The "More" menu of a row with its two actions.
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for\W*Lan/ }).click();
      await page.getByRole('option').first().waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (lock dialog)',
    sidebar: true,
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for\W*Lan/ }).click();
      await page.getByRole('option').nth(1).click();
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  {
    path: '/admin',
    name: '/admin (reset password dialog)',
    sidebar: true,
    prepare: async (page) => {
      await page.getByRole('button', { name: /More actions for\W*Lan/ }).click();
      await page.getByRole('option').first().click();
      await page.locator('[role="dialog"][aria-modal="true"]').waitFor(); // a modal one: the open date picker of /dev/components is a dialog too
    },
  },
  {
    path: '/admin',
    name: '/admin (edit user dialog)',
    sidebar: true,
    // The dialog with text fields, the role dropdown and one checkbox for each group.
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Edit Lan' }).click();
      await page.getByRole('dialog', { name: 'Edit Lan' }).getByRole('checkbox', { name: 'HR Analytics' }).waitFor();
    },
  },
  {
    path: '/admin',
    name: '/admin (delete group dialog)',
    sidebar: true,
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Delete HR Analytics' }).click();
      await page.getByRole('dialog', { name: 'Delete HR Analytics?' }).waitFor();
    },
  },
  // Phase 13 (T13.16): the entry points. The Flows screen in its empty state (the two buttons with no flows), and the builder with the menu "More" open (Export version).
  {
    path: '/flows',
    name: '/flows (empty state, with Import flow and Create with AI)',
    sidebar: true,
    before: async (page) => {
      const s = seedSnapshot();
      s.flows = [];
      await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
    },
    prepare: async (page) => {
      await page.locator('[class*="_empty_"]').first().waitFor();
    },
  },
  {
    path: '/flows/flow-timesheet/versions/4',
    name: '/flows/flow-timesheet/versions/4 (header menu open)',
    sidebar: false,
    prepare: async (page) => {
      await page.getByRole('banner').getByRole('button', { name: /^\W*More\W*$/ }).click();
      await page.getByRole('option').first().waitFor();
    },
  },
  // Phase 13 (T13.7): the dialog "Import a flow" in each of its states. The steps match the names by a pattern, so the pseudo-locale check also runs.
  ...importFlowRoutes(),
  ...createWithAiRoutes(),
  // Phase 15 (T15.21): the print layout editor.
  ...printEditorRoutes(),
];
