import { describe, expect, it } from 'vitest';
import { defaultPrintSettings } from '../../../engine/output/print/settings';
import { outputFromSettings, outputToSettings } from './output-logic';
import { addHeaderLine, addSigner, applyCanvas, hasCanvas, resetCanvas, displayPrint, hasPrintErrors, MAX_HEADER_LINES, MAX_SIGNERS, patchLine, printErrors, printFromSettings, removeLine, removeSigner, setField, switchPrint, textError } from './print-logic';
import type { RawPrint } from './print-logic';

const defaults = (): RawPrint => ({ ...defaultPrintSettings() });
const lines = (p: RawPrint) => p.header as Record<string, unknown>[];
const signers = (p: RawPrint) => p.signers as Record<string, unknown>[];

describe('the switch', () => {
  it('turns on with the defaults, and keeps the settings when it is turned off and on again', () => {
    const on = switchPrint(null, true)!;
    expect(on).toEqual(defaultPrintSettings());
    const changed = setField(on, 'paper', 'A3');
    const off = switchPrint(changed, false)!;
    expect(off.enabled).toBe(false);
    expect(off.paper).toBe('A3');
    expect(switchPrint(off, true)).toEqual(changed);
    expect(switchPrint(null, false)).toBeNull();
  });
});

describe('the lines and the signers', () => {
  it('the first line is centred, bold and large; the next ones are plain; at most 6 lines and 5 signers', () => {
    let p = defaults();
    p = addHeaderLine(p);
    expect(lines(p)[0]).toEqual({ text: '', align: 'center', bold: true, size: 'large' });
    p = addHeaderLine(p);
    expect(lines(p)[1]).toEqual({ text: '', align: 'left', bold: false, size: 'normal' });
    for (let i = 0; i < 10; i++) p = addHeaderLine(p);
    expect(lines(p)).toHaveLength(MAX_HEADER_LINES);
    for (let i = 0; i < 10; i++) p = addSigner(p);
    expect(signers(p)).toHaveLength(MAX_SIGNERS);
    expect(signers(p)[0]!.line).toBe('(Ký, ghi rõ họ tên)');
    expect(lines(patchLine(p, 1, { bold: true }))[1]!.bold).toBe(true);
  });
  it('a binding stays with its line when another line is removed: the edits are made on the stored layout', () => {
    let p = addHeaderLine(addHeaderLine(defaults()));
    p = { ...p, header: [{ ...lines(p)[0] }, { ...lines(p)[1], text: { $param: 'title' } }] };
    p = removeLine(p, 0);
    expect(lines(p)).toHaveLength(1);
    expect(lines(p)[0]!.text).toEqual({ $param: 'title' });
    let q = addSigner(addSigner(defaults()));
    q = { ...q, signers: [{ ...signers(q)[0] }, { ...signers(q)[1], name: { $param: 'who' } }] };
    expect(signers(removeSigner(q, 0))[0]!.name).toEqual({ $param: 'who' });
  });
});

describe('the layout as the group shows it', () => {
  it('shows a bound field as the placeholder of the field, and reads the rest as it is', () => {
    const p = displayPrint({ ...defaults(), orientation: 'landscape', dateLine: { $param: 'd' }, header: [{ text: { $param: 't' }, align: 'right', bold: true, size: 'large' }], signers: [{ title: { $param: 'w' }, line: { $param: 'l' }, name: '' }] })!;
    expect(p).toMatchObject({ enabled: true, paper: 'A4', orientation: 'landscape', dateLine: '' });
    expect(p.header[0]).toEqual({ text: '', align: 'right', bold: true, size: 'large' });
    expect(p.signers[0]).toMatchObject({ title: '', line: '(Ký, ghi rõ họ tên)' });
  });
  it('is null for no layout, and reads a stored layout leniently, with the default for a value that does not read', () => {
    expect(displayPrint(null)).toBeNull();
    expect(displayPrint({ paper: 'B5', header: 'x' })).toMatchObject({ paper: 'A4', header: [] });
  });
  it('does not hide for a text that is too long, or a date line without a signer: the error is shown under the field', () => {
    const long = displayPrint({ ...defaults(), header: [{ text: 'x'.repeat(300), align: 'left', bold: false, size: 'normal' }], dateLine: 'Ngày' })!;
    expect(long.header[0]!.text).toHaveLength(300);
    expect(long.dateLine).toBe('Ngày');
  });
});

describe('the errors', () => {
  it('names a token that does not exist, a parameter that the flow lacks, and a text that is too long', () => {
    expect(textError('Month {month_year}', [])).toBeUndefined();
    expect(textError('{param:period}', ['period'])).toBeUndefined();
    expect(textError('{nope}', [])).toContain('{nope} is not a token');
    expect(textError('{param:x}', ['period'])).toContain('"x"');
    expect(textError('a'.repeat(201), [])).toContain('201 characters');
  });
  it('a date line without a signer is an error under the date line', () => {
    const p = { ...defaults(), dateLine: 'Ngày {day}' };
    const e = printErrors(displayPrint(p)!, []);
    expect(e.dateLine).toContain('needs a signer');
    expect(hasPrintErrors(e)).toBe(true);
    expect(hasPrintErrors(printErrors(displayPrint(addSigner(p))!, []))).toBe(false);
  });
  it('does not check a bound text: the value comes with a run', () => {
    const p = { ...defaults(), header: [{ text: { $param: 'title' }, align: 'left', bold: false, size: 'normal' }] };
    expect(hasPrintErrors(printErrors(displayPrint(p)!, []))).toBe(false);
  });
});

describe('the settings of the Output step', () => {
  it('a step without a layout has none; a layout is stored in the step and read back; one that is off is kept', () => {
    expect(outputFromSettings({ file: 'R', format: 'xlsx', sheet: 'S' }).print).toBeNull();
    const v = outputFromSettings({ file: 'R', format: 'xlsx', sheet: 'S' });
    const stored = outputToSettings({ ...v, print: switchPrint(null, true) }, {}).settings!;
    expect((stored.print as { enabled: boolean }).enabled).toBe(true);
    const back = outputFromSettings(stored);
    expect(back.print).toEqual(defaultPrintSettings());
    const off = outputToSettings({ ...back, print: switchPrint(back.print, false) }, stored).settings!;
    expect((off.print as { enabled: boolean }).enabled).toBe(false);
    expect(outputToSettings({ ...back, print: null }, stored).settings!.print).toBeUndefined();
  });
  it('keeps the bindings of the layout when the form stores it', () => {
    const raw = { ...defaults(), dateLine: { $param: 'p' } };
    const v = outputFromSettings({ file: 'R', format: 'xlsx', sheet: 'S', print: raw });
    expect((outputToSettings(v, {}).settings!.print as RawPrint).dateLine).toEqual({ $param: 'p' });
  });
  it('reads a stored layout as an object, also one that does not read (the engine names the fault on a run)', () => {
    expect(printFromSettings({ paper: 'B5' })).toEqual({ paper: 'B5' });
    expect(printFromSettings(undefined)).toBeNull();
  });
});

describe('the layout of the editor in the group', () => {
  const canvas = { objects: [{ id: 'table', kind: 'table', col: 1, row: 1, repeatHeader: true }] };
  it('apply sets the canvas, empties the fields that the objects replace and keeps the page setup', () => {
    const old: RawPrint = { ...defaults(), paper: 'A3', header: [{ text: 'T', align: 'left', bold: false, size: 'normal' }], dateLine: 'D', signers: [{ title: 'A', line: 'l', name: '' }] };
    expect(hasCanvas(old)).toBe(false);
    const next = applyCanvas(old, canvas);
    expect(hasCanvas(next)).toBe(true);
    expect(next).toMatchObject({ canvas, paper: 'A3', header: [], dateLine: '', signers: [] });
    expect(hasCanvas(null)).toBe(false);
  });
  it('reset removes the canvas and gives the Phase 9 defaults back, keeping the page setup', () => {
    const next = resetCanvas({ ...applyCanvas({ ...defaults(), paper: 'Letter', pageNumbers: false }, canvas) });
    expect('canvas' in next).toBe(false);
    expect(next).toMatchObject({ paper: 'Letter', header: [], signers: [], pageNumbers: true, repeatHeader: true });
    expect(displayPrint(next)?.enabled).toBe(true);
  });
});
