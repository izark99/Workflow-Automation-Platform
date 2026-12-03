// Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { useT } from '../i18n';
import { TOAST_EXIT_MS, toastReducer } from './toast-state';
import { fanOffsets, swipeDismisses } from './toast-motion';
import type { ToastActionSpec } from './toast-state';
import { Button } from './button';
import styles from './toast.module.css';

export interface ToastOptions {
  action?: ToastActionSpec;
  /** How long the toast stays. The default of the provider otherwise. */
  durationMs?: number;
}

type Show = (message: string, options?: ToastOptions) => number;
interface ToastApi {
  show: Show;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => 0, dismiss: () => undefined });

/** A toast confirms something that succeeded. An error never lives only in a toast; it is shown where it happened. */
export const useToast = (): Show => useContext(ToastContext).show;

/** Closes a toast by the id that `useToast` returned, for a toast that goes away with the next change. */
export const useDismissToast = (): ((id: number) => void) => useContext(ToastContext).dismiss;

export function ToastProvider({ children, durationMs = 5000 }: { children: ReactNode; durationMs?: number }) {
  const tr = useT();
  const [items, dispatch] = useReducer(toastReducer, []);
  const next = useRef(1);
  // A toast leaves in two steps: it is marked as closing (the exit animation), then removed.
  const leave = useCallback((id: number) => {
    dispatch({ type: 'closing', id });
    window.setTimeout(() => dispatch({ type: 'remove', id }), TOAST_EXIT_MS);
  }, []);
  const show = useCallback<Show>(
    (message, options) => {
      const id = next.current++;
      dispatch({ type: 'add', id, message, ...(options?.action ? { action: options.action } : {}) });
      window.setTimeout(() => leave(id), options?.durationMs ?? durationMs);
      return id;
    },
    [durationMs, leave],
  );
  const api = useMemo(() => ({ show, dismiss: leave }), [show, leave]);
  const regionRef = useRef<HTMLDivElement>(null);
  // The fan: each toast knows how far above the bottom it sits when the stack opens (the heights are only known in the page).
  useLayoutEffect(() => {
    const nodes = Array.from(regionRef.current?.querySelectorAll<HTMLElement>('[data-toast]') ?? []);
    const offsets = fanOffsets(nodes.map((n) => n.offsetHeight), 8);
    nodes.forEach((n, i) => n.style.setProperty('--fan', `${offsets[i]}px`));
  }, [items]);
  // A toast is dragged with the pointer: it follows it, and it is dismissed when it was dragged far enough to either side.
  const drag = useRef<{ id: number; x: number; el: HTMLElement } | null>(null);
  const onDown = (e: React.PointerEvent<HTMLElement>, id: number): void => {
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = { id, x: e.clientX, el: e.currentTarget };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.setAttribute('data-drag', 'true');
  };
  const onMove = (e: React.PointerEvent<HTMLElement>): void => {
    const d = drag.current;
    if (d) d.el.style.setProperty('--dx', `${e.clientX - d.x}px`);
  };
  const onUp = (e: React.PointerEvent<HTMLElement>): void => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const dx = e.clientX - d.x;
    d.el.removeAttribute('data-drag');
    if (swipeDismisses(dx)) {
      d.el.style.setProperty('--dx', `${(dx < 0 ? -1 : 1) * 360}px`);
      leave(d.id);
    } else d.el.style.setProperty('--dx', '0px');
  };
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div ref={regionRef} className={styles.region} role="status" aria-live="polite">
        {items.map((t, i) => (
          <div
            key={t.id}
            className={styles.toast}
            data-toast=""
            data-closing={t.closing ? 'true' : undefined}
            style={{ '--n': items.length - 1 - i } as React.CSSProperties}
            onPointerDown={(e) => onDown(e, t.id)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <span className={styles.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span className={styles.message}>{t.message}</span>
            {t.action ? (
              <Button
                size="sm"
                onClick={() => {
                  t.action?.onAct();
                  leave(t.id);
                }}
              >
                {t.action.label}
              </Button>
            ) : null}
            <button type="button" className={styles.dismiss} aria-label={tr('common.toast.dismiss')} onClick={() => leave(t.id)}>
              <Icon name="x" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
