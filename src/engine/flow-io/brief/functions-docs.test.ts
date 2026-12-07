import { describe, expect, it } from 'vitest';
import { compileFormula } from '../../formula/compile';
import { defaultFunctions } from '../../formula/tier1';
import { ARGUMENT_NAMES, EXAMPLE_COLUMNS, FORMULA_SYNTAX, FUNCTION_EXAMPLES, buildFunctionDocs, signatureOf } from './functions-docs';

const describeName = (name: string): string => `Description of ${name}`;

describe('the registry of the functions (SPEC 20.6 point 2)', () => {
  const docs = buildFunctionDocs(describeName);

  it('lists every function of the engine registry, each once, and PARAM; a missing one fails', () => {
    expect(docs.map((d) => d.name).sort()).toEqual([...Object.keys(defaultFunctions), 'PARAM'].sort());
    expect(new Set(docs.map((d) => d.name)).size).toBe(docs.length);
  });

  it('takes the number of arguments from the registry', () => {
    for (const d of docs) {
      if (d.name === 'PARAM') continue;
      const spec = defaultFunctions[d.name]!;
      expect([d.minArgs, d.maxArgs], d.name).toEqual([spec.min, spec.max]);
    }
  });

  it('has a name for each argument: as many names as the most arguments, or as the fewest when any number is taken', () => {
    expect(Object.keys(ARGUMENT_NAMES).sort()).toEqual(Object.keys(defaultFunctions).sort());
    for (const [name, spec] of Object.entries(defaultFunctions)) {
      const names = ARGUMENT_NAMES[name]!;
      // A function that takes any number lists its first `min` names and the signature ends with "..."; the others list every argument.
      expect(names.length, name).toBe(spec.max === Infinity ? spec.min : spec.max);
    }
  });

  it('writes the optional arguments in square brackets and the open end as "..."', () => {
    expect(signatureOf('IF', 2, 3)).toBe('IF(condition, value_if_true, [value_if_false])');
    expect(signatureOf('MAX', 1, Infinity)).toBe('MAX(a, ...)');
    expect(signatureOf('EFFECTIVE_DATE', 0, 0)).toBe('EFFECTIVE_DATE()');
    for (const d of docs) expect(d.signature.startsWith(`${d.name}(`), d.name).toBe(true);
  });

  it('gets each description from the function that is passed in, not from a copy', () => {
    const other = buildFunctionDocs((name) => `Other ${name}`);
    for (const d of docs) expect(d.description).toBe(`Description of ${d.name}`);
    for (const d of other) expect(d.description).toBe(`Other ${d.name}`);
  });

  it('has an example for every function, and the real compiler accepts each one', () => {
    expect(Object.keys(FUNCTION_EXAMPLES).sort()).toEqual(Object.keys(defaultFunctions).sort());
    const columns = EXAMPLE_COLUMNS.map((c) => ({ ...c }));
    for (const d of docs) {
      expect(d.example, d.name).not.toBe('');
      expect(d.example.includes(`${d.name}(`), d.name).toBe(true);
      const compiled = compileFormula(d.example, { columns, effectiveDate: '2026-09-30', parameters: { period_end: { type: 'date', value: null } } });
      expect(compiled.sql.length, d.name).toBeGreaterThan(0);
    }
  });

  it('has the syntax as text, and it names the rules a model gets wrong', () => {
    const text = FORMULA_SYNTAX.join('\n');
    for (const word of ['square brackets', 'double quotes', 'EFFECTIVE_DATE', 'PARAM', 'VLOOKUP']) expect(text).toContain(word);
  });
});
