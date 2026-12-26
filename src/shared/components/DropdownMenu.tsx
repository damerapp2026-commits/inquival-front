import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useDropdownPosition } from '../hooks/useDropdownPosition';

interface Props {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  className?: string;
  width?: number;
}

export function DropdownMenu({ label, button, children, className = '', width = 260 }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);
  const panelId = useId();
  const position = useDropdownPosition(trigger, open, width);

  const items = () => Array.from(panel.current?.querySelectorAll<HTMLElement>(
    'button:not([disabled]), a[href]',
  ) ?? []);
  const close = () => {
    trigger.current?.focus({ preventScroll: true });
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (!position) return;
    const entries = items();
    entries[focusLast.current ? entries.length - 1 : 0]?.focus({ preventScroll: true });
  }, [!!position]);

  return <div ref={root} className="relative inline-flex max-w-full"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}
    onClick={event => event.stopPropagation()}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
      if (open && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const fromTrigger = event.target === trigger.current;
      if (!fromTrigger && !panel.current?.contains(event.target as Node)) return;
      if (!open && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (!open) {
        focusLast.current = event.key === 'ArrowUp';
        setOpen(true);
        return;
      }
      const entries = items();
      const index = entries.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1
        : event.key === 'ArrowDown' ? (index + 1) % entries.length : index <= 0 ? entries.length - 1 : index - 1;
      entries[next]?.focus();
    }}>
    <button ref={trigger} type="button" aria-label={label} title={label} aria-expanded={open}
      aria-controls={position ? panelId : undefined}
      onClick={() => { focusLast.current = false; setOpen(previous => !previous); }}
      className={`dropdown-trigger ${className}`}>
      {button}
    </button>
    {position && <div ref={panel} id={panelId} role="region" aria-label={label} className="dropdown-panel" style={position}>
      {children(close)}
    </div>}
  </div>;
}
