import { describe, expect, it } from 'vitest';
import { nextMorph } from './button-morph';

// Lucian #438 as a state machine: idle, then busy (a circle with a spinner), then ok (a check in a mint circle), then idle again.
describe('button morph', () => {
  it('a long action: idle, busy, ok, and back to idle', () => {
    expect(nextMorph('idle', { busy: true })).toBe('busy');
    expect(nextMorph('busy', { busy: false })).toBe('ok');
    expect(nextMorph('ok', { settled: true })).toBe('idle');
  });

  it('an action that failed, or reduced motion, goes from busy straight to idle: there is no check for a failure', () => {
    expect(nextMorph('busy', { busy: false, failed: true })).toBe('idle');
    expect(nextMorph('busy', { busy: false, reducedMotion: true })).toBe('idle');
    expect(nextMorph('idle', { busy: true, reducedMotion: true })).toBe('busy');
  });

  it('a new action during the check starts the busy state again', () => {
    expect(nextMorph('ok', { busy: true })).toBe('busy');
  });

  it('nothing changes when the event does not apply', () => {
    expect(nextMorph('idle', { busy: false })).toBe('idle');
    expect(nextMorph('idle', { settled: true })).toBe('idle');
    expect(nextMorph('busy', { busy: true })).toBe('busy');
    expect(nextMorph('busy', { settled: true })).toBe('busy');
  });
});
