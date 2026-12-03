import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { popoverLayer, useFloating } from './floating';
import { Icon } from './icons';
import type { IconName } from './icons';
import { isTypeAheadKey, moveIndex, typeAhead } from './list-keys';
import type { ListKey } from './list-keys';
import { useEscapeLayer } from './layers';
import { useOutsideClose, usePresence } from './popover';
import styles from './dropdown.module.css';

export interface DropdownOption {
  value: string;
  label: string;
  /** Muted text after the label, for example a key. */
  hint?: string;
}

export interface DropdownProps {
  /** Names the control for assistive technology, for example "Version". The selected label is appended. */
  label: string;
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  /** Pixels, or `'100%'` to fill the space that the parent gives (a card whose width changes with a scroll bar). */
  width?: number | '100%';
  disabled?: boolean;
  /** Starts open, for the components page. */
  defaultOpen?: boolean;
  /** A menu: the button always shows this text (the options are actions) and `label` names it for assistive technology. */
  buttonLabel?: string;
  /** A 36 px button, for a table row. */
  compact?: boolean;
  /** The options are the user's own texts (names they typed), which are never translated. */
  userContent?: boolean;
  /** The button holds only this icon (as wide as it is high) and `label` names it; the list opens as usual. */
  iconTrigger?: IconName;
}

/** Button with a chevron and a popover list. Arrow keys, Home, End, Enter, Space, Escape and type-ahead. */
export function Dropdown({ label, options, value, onChange, width = 260, disabled = false, defaultOpen = false, buttonLabel, compact = false, userContent = false, iconTrigger }: DropdownProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [active, setActive] = useState(() => (defaultOpen ? Math.max(0, options.findIndex((o) => o.value === value)) : -1));
  const skipFocus = useRef(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const typed = useRef({ text: '', timer: 0 });
  const listId = useId();
  const selected = options.findIndex((o) => o.value === value);
  const popRef = useRef<HTMLDivElement>(null);
  const { mounted, leaving } = usePresence(open);
  const floating = useFloating(rootRef, popRef, mounted);

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);
  useOutsideClose([rootRef, popRef], open, () => close(false));
  useEscapeLayer(open, () => close(true));

  useEffect(() => {
    if (skipFocus.current) {
      skipFocus.current = false; // an option that starts open must not take focus from the page
      return;
    }
    if (open && active >= 0) optionRefs.current[active]?.focus();
  }, [open, active]);

  const openList = (): void => {
    setActive(selected >= 0 ? selected : 0);
    setOpen(true);
  };
  const choose = (i: number): void => {
    const option = options[i];
    if (option) onChange(option.value);
    close(true);
  };

  const onTriggerKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openList();
    }
  };

  const onListKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Tab') {
      close(true); // focus goes back to the button, so the Tab that follows moves on from it

    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive((a) => moveIndex(a, options.length, e.key as ListKey));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(active);
    } else if (isTypeAheadKey(e)) {
      window.clearTimeout(typed.current.timer);
      typed.current.text += e.key;
      typed.current.timer = window.setTimeout(() => (typed.current.text = ''), 700);
      const hit = typeAhead(options.map((o) => o.label), active, typed.current.text);
      if (hit >= 0) setActive(hit);
    }
  };

  const current = options[selected]?.label ?? '';
  return (
    <div className={styles.anchor} ref={rootRef} style={width === '100%' ? { display: 'block' } : undefined}>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${iconTrigger ? styles.iconTrigger : styles.between} ${buttonLabel !== undefined || iconTrigger ? styles.menuTrigger : ''} ${compact ? styles.compactTrigger : ''}`}
        style={iconTrigger ? undefined : { width }}
        data-user-content={userContent ? '' : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={buttonLabel === undefined && !iconTrigger ? `${label}: ${current}` : label}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onTriggerKey}
      >
        {iconTrigger ? <Icon name={iconTrigger} /> : <><span className={styles.triggerText} title={typeof (buttonLabel ?? current) === 'string' ? (buttonLabel ?? current) : undefined}>{buttonLabel ?? current}</span><Icon name="chevron-down" /></>}
      </button>
      {mounted && popoverLayer()
        ? createPortal(
        <div
          id={listId}
          ref={popRef}
          role="listbox"
          aria-label={label}
          className={styles.popover}
          data-closing={leaving ? 'true' : undefined}
          aria-hidden={leaving ? 'true' : undefined}
          // As wide as the button plus 20 px at least, and wider when an option needs it, but never wider than the window.
          style={{ ...floating.style, minWidth: (floating.anchorWidth || (typeof width === 'number' ? width : 0)) + 20, width: 'max-content', maxWidth: 'calc(100vw - 16px)' }}
          onKeyDown={onListKey}
        >
          <span className={styles.glide} aria-hidden="true" style={{ transform: `translateY(${Math.max(active, 0) * 34}px)`, opacity: active >= 0 ? 1 : 0 }} />
          {options.map((o, i) => (
            <button
              key={o.value}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              type="button"
              role="option"
              aria-selected={i === selected}
              tabIndex={i === active ? 0 : -1}
              className={styles.option}
              data-user-content={userContent ? '' : undefined}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              {o.label}
              {o.hint ? <span className={styles.optionHint}>{o.hint}</span> : null}
              {/* A menu of actions (a button label that stays the same) has no selected item, so it has no check. */}
              {buttonLabel === undefined && i === selected ? <Icon name="check" /> : null}
            </button>
          ))}
        </div>,
        popoverLayer()!,
      )
        : null}
    </div>
  );
}
