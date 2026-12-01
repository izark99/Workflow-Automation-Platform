// Lucian UX/UI Prompt #438 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#438
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

/** The states of the button of Lucian element 438: the button, a circle with a spinner, a circle with a check, and the button again. */
export type MorphState = 'idle' | 'busy' | 'ok';

export interface MorphEvent {
  busy?: boolean;
  settled?: boolean;
  /** The action failed: there is no check for it. */
  failed?: boolean;
  reducedMotion?: boolean;
}

export function nextMorph(state: MorphState, e: MorphEvent): MorphState {
  if (e.busy === true) return 'busy';
  if (e.busy === false && state === 'busy') return e.failed || e.reducedMotion ? 'idle' : 'ok';
  if (e.settled && state === 'ok') return 'idle';
  return state;
}

/** How long the check stays before the button grows back (the element's own timing). */
export const CHECK_MS = 1100;

export interface Morph {
  state: MorphState;
  /** The width of the button in its idle state, in px, kept while it is a circle and while it grows back. */
  width: number | null;
  /** True while the button grows back from the circle (the element's `is-grow`). */
  grow: boolean;
}

/** Drives the morph from the `busy` prop of the button. It changes no behaviour of the action: it only draws what `busy` and `failed` say. */
export function useButtonMorph(ref: RefObject<HTMLElement | null>, enabled: boolean, busy: boolean, failed: boolean): Morph {
  const [state, setState] = useState<MorphState>('idle');
  const [width, setWidth] = useState<number | null>(null);
  const [grow, setGrow] = useState(false);
  const previous = useRef(busy);

  useLayoutEffect(() => {
    if (!enabled) return;
    const was = previous.current;
    previous.current = busy;
    if (busy === was) return;
    const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (busy && state === 'idle') setWidth(ref.current?.getBoundingClientRect().width ?? null);
    const next = nextMorph(state, { busy, failed, reducedMotion });
    if (next !== state) setState(next);
    setGrow(false);
  }, [busy, enabled, failed, ref, state]);

  useEffect(() => {
    if (state !== 'ok') return undefined;
    const timer = window.setTimeout(() => {
      setGrow(true);
      setState((s) => nextMorph(s, { settled: true }));
    }, CHECK_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (state !== 'idle' || !grow) return undefined;
    const timer = window.setTimeout(() => {
      setGrow(false);
      setWidth(null);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [state, grow]);

  return { state, width, grow };
}
