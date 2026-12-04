// Lucian UX/UI Prompt #438 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#438
import { useRef, useState } from 'react';
import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react';
import { Icon } from './icons';
import { useButtonMorph } from './button-morph';
import { tooltipDelay } from './tooltip-timing';
import tooltip from './tooltip.module.css';
import styles from './button.module.css';

// When the last tooltip went away: the next one, within a moment, shows at once (Lucian element 437).
let lastTipHiddenAt: number | null = null;

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm' | 'lg';

interface BaseProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> {
  variant?: ButtonVariant;
  /** md is 40 px and sm is 32 px; lg is 48 px and is only for the buttons of the sign-in and change-password screens. */
  size?: ButtonSize;
  /** Shows a spinner over the label and sets aria-busy. The width does not change, and the button does not react to clicks while busy. */
  busy?: boolean;
  /**
   * For a long action (Run, Publish, Download, Save draft): while `busy` the button becomes a circle with a spinner, and when `busy`
   * ends it shows a check in a mint circle and grows back (Lucian element 438). It draws what `busy` says; it changes no behaviour.
   */
  morph?: boolean;
  /** With `morph`: the action failed, so there is no check. */
  failed?: boolean;
  /** Full width of its container, label at the start (the step list). */
  block?: boolean;
  /** React 19 passes `ref` as a prop. */
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

/** A button that holds only an icon is as wide as it is high and always has a label, which is also its tooltip. */
export type ButtonProps = BaseProps & ({ icon: true; 'aria-label': string } | { icon?: false });

export function Button({ variant = 'secondary', size = 'md', busy = false, morph = false, failed = false, block = false, icon = false, children, onClick, type = 'button', ref: outerRef, ...props }: ButtonProps) {
  const innerRef = useRef<HTMLButtonElement | null>(null);
  const m = useButtonMorph(innerRef, morph && !icon, busy, failed);
  // The tooltip of an icon button is drawn by the button itself (after 400 ms), so a native title would show a second one.
  const { title: _title, ...rest } = props;
  void _title;
  const small = size === 'sm';
  const morphing = morph && !icon;
  const classes = [styles.button, styles[variant], small ? styles.sm : '', size === 'lg' ? styles.lg : '', block ? styles.block : '', icon ? `${styles.icon} ${tooltip.tip}` : '', morphing ? styles.morph : '', morphing && m.grow ? styles.grow : ''].filter(Boolean).join(' ');
  const label = props['aria-label'];
  // Escape hides the tooltip of an icon button while it shows (Harold: "Escape hides it"); the key is then used up.
  const [tipOff, setTipOff] = useState(false);
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>): void => {
    props.onKeyDown?.(e);
    if (!icon || e.key !== 'Escape' || e.defaultPrevented) return;
    // A button that has opened a menu or a popover shows no tooltip, so Escape belongs to that layer, not to the tooltip.
    if (e.currentTarget.getAttribute('aria-expanded') === 'true') return;
    if (Number(getComputedStyle(e.currentTarget, '::after').opacity) > 0) {
      e.preventDefault();
      setTipOff(true);
    }
  };
  return (
    <button
      {...(icon ? rest : props)}
      ref={(node) => {
        innerRef.current = node;
        if (typeof outerRef === 'function') outerRef(node);
        else if (outerRef) (outerRef as { current: HTMLButtonElement | null }).current = node;
      }}
      data-s={morphing ? (m.state === 'idle' ? 'idle' : m.state) : undefined}
      style={morphing && m.width !== null ? ({ '--w': m.state === 'idle' ? `${m.width}px` : 'var(--morph-size)' } as React.CSSProperties) : undefined}
      type={type}
      className={classes}
      data-variant={variant}
      data-size={size}
      data-block={block ? '' : undefined}
      data-icon={icon ? '' : undefined}
      data-tooltip={icon ? label : undefined}
      data-tooltip-off={icon && tipOff ? '' : undefined}
      onKeyDown={onKeyDown}
      onMouseEnter={(e) => {
        props.onMouseEnter?.(e);
        if (icon) e.currentTarget.toggleAttribute('data-tip-near', tooltipDelay(Date.now(), lastTipHiddenAt) === 0);
      }}
      onMouseLeave={(e) => {
        props.onMouseLeave?.(e);
        if (icon) lastTipHiddenAt = Date.now();
        setTipOff(false);
      }}
      onBlur={(e) => {
        props.onBlur?.(e);
        setTipOff(false);
      }}
      aria-busy={busy ? 'true' : undefined}
      onClick={busy ? undefined : onClick}
    >
      {morphing ? (
        <>
          <span className={styles.sp} aria-hidden="true" />
          <svg className={styles.ck} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          <span className={styles.ring} aria-hidden="true" />
        </>
      ) : null}
      {busy && !morphing ? (
        <span className={styles.spinner}>
          <span className={styles.spin}>
            <Icon name="loader-circle" />
          </span>
        </span>
      ) : null}
      <span className={styles.label}>{children}</span>
    </button>
  );
}
