import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import { dropdownContainer, scrollDropdownOption, useDropdownPosition } from '../hooks/useDropdownPosition';

export type PickerOption = { value: string; label: string; disabled?: boolean };

interface PickerSelectProps {
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
  id?: string;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
  invalid?: boolean;
  title?: string;
  autoFocus?: boolean;
  className?: string;
}

export const PickerSelect = forwardRef<HTMLButtonElement, PickerSelectProps>(function PickerSelect({
  options, value, onChange, id, label, labelledBy, describedBy, disabled, loading, required, invalid,
  title, autoFocus, className = 'w-full',
}, ref) {
  const [requestedOpen, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLUListElement>(null);
  const listId = useId();
  const typeahead = useRef({ text: '', at: 0 });
  const selected = options.findIndex(option => option.value === value);
  const enabled = options.flatMap((option, index) => option.disabled ? [] : [index]);
  const activeIndex = enabled.includes(active) ? active : -1;
  const open = requestedOpen && !disabled && !loading;
  const position = useDropdownPosition(trigger, open);
  useImperativeHandle(ref, () => trigger.current!, []);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (position) scrollDropdownOption(panel.current, panel.current?.querySelector('[data-active="true"]') ?? null);
  }, [activeIndex, !!position]);

  const openAt = (last = false) => {
    setActive(enabled.includes(selected) ? selected : enabled[last ? enabled.length - 1 : 0] ?? -1);
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled || trigger.current?.matches(':disabled')) return;
    setOpen(false);
    if (index !== selected) onChange(option.value);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.nativeEvent.isComposing) return;
    const { key } = event;
    if (key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (key === 'Tab') {
      setOpen(false);
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openAt(key === 'ArrowUp');
      else {
        const index = enabled.indexOf(activeIndex);
        const next = key === 'ArrowDown' ? Math.min(index + 1, enabled.length - 1)
          : index < 0 ? enabled.length - 1 : Math.max(0, index - 1);
        setActive(enabled[next] ?? -1);
      }
    } else if (open && (key === 'Home' || key === 'End')) {
      event.preventDefault();
      setActive(enabled[key === 'Home' ? 0 : enabled.length - 1] ?? -1);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(activeIndex);
      else openAt();
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const letter = key.toLocaleLowerCase('es');
      const recent = event.timeStamp - typeahead.current.at < 650 ? typeahead.current.text : '';
      const text = recent === letter ? letter : recent + letter;
      typeahead.current = { text, at: event.timeStamp };
      const offset = enabled.indexOf(open ? activeIndex : selected) + 1;
      const match = [...enabled.slice(offset), ...enabled.slice(0, offset)]
        .find(index => options[index].label.toLocaleLowerCase('es').startsWith(text));
      if (match !== undefined) {
        event.preventDefault();
        setActive(match);
        setOpen(true);
      }
    }
  };

  return <>
    <button ref={trigger} id={id} type="button" role="combobox" value={value} disabled={disabled || loading} autoFocus={autoFocus}
      aria-label={label} aria-labelledby={labelledBy} aria-describedby={describedBy}
      aria-expanded={open} aria-haspopup="listbox" aria-controls={position ? listId : undefined}
      aria-invalid={invalid || undefined} aria-required={required || undefined}
      aria-activedescendant={position && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
      title={title || options[selected]?.label}
      onClick={() => open ? setOpen(false) : openAt()}
      onKeyDown={onKeyDown} onBlur={() => setOpen(false)}
      className={`dropdown-trigger ${className}`}>
      <span className="min-w-0 flex-1 truncate">{options[selected]?.label || 'Seleccionar'}</span>
      {loading ? <Loader2 size={15} aria-hidden="true" className="dropdown-chevron animate-spin" />
        : <ChevronDown size={15} aria-hidden="true" className="dropdown-chevron" />}
    </button>
    {position && createPortal(
      <ul ref={panel} id={listId} role="listbox" aria-label={label || 'Opciones'} className="dropdown-panel" style={position}>
        {!options.length && <li role="presentation" className="px-3 py-2 text-sm text-gray-500">Sin opciones</li>}
        {options.map((option, index) => (
          <li key={`${option.value}-${index}`} id={`${listId}-${index}`} role="option"
            aria-disabled={option.disabled || undefined} aria-selected={index === selected}
            data-value={option.value} data-active={index === activeIndex || undefined}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(index)} className="dropdown-option">
            <span className="min-w-0 break-words">{option.label}</span>
            {index === selected && <Check size={15} aria-hidden="true" className="shrink-0 text-primary-700" />}
          </li>
        ))}
      </ul>, dropdownContainer(trigger.current),
    )}
  </>;
});
