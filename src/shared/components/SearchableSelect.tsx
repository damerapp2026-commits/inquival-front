import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { dropdownContainer, scrollDropdownOption, useDropdownPosition } from '../hooks/useDropdownPosition';

export interface SearchOption {
  value: string;
  label: string;
  sublabel?: ReactNode;
  searchText?: string;
  disabled?: boolean;
}

interface Props {
  options: SearchOption[];
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  minChars?: number;
  maxResults?: number;
  allowCustom?: boolean;
  clearable?: boolean;
  emptyText?: string;
  selectedLabel?: string;
  loading?: boolean;
  loadingText?: string;
  feedback?: ReactNode;
  panelLabel?: string;
  countLabel?: (count: number) => string;
  onSearchChange?: (value: string) => void;
  onAddNew?: (value: string) => void;
  addNewLabel?: string;
  searchIcon?: boolean;
}

function normalize(value: string) {
  return value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
}

export function SearchableSelect({
  options, value, onChange, onClear, id, ariaLabel, placeholder = 'Buscar...', required, disabled, autoFocus,
  className = '', minChars = 2, maxResults = 50, allowCustom = false, clearable = true, emptyText = 'Sin resultados',
  selectedLabel, loading, loadingText = 'Buscando…', feedback, panelLabel, countLabel,
  onSearchChange, onAddNew, addNewLabel = 'Añadir nuevo', searchIcon,
}: Props) {
  const [requestedOpen, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(-1);
  const [invalidAttempt, setInvalidAttempt] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const listId = useId();
  const open = requestedOpen && !disabled;
  const position = useDropdownPosition(input, open);
  const display = selectedLabel ?? options.find(option => option.value === value)?.label ?? (allowCustom ? value : '');
  const query = normalize(search);
  const filtered = open && query.length >= minChars && !loading
    ? onSearchChange ? options : options.filter(option =>
      [option.label, option.searchText, typeof option.sublabel === 'string' ? option.sublabel : '']
        .some(part => Boolean(part && normalize(part).includes(query))))
    : [];
  const results = filtered.slice(0, maxResults);
  const remaining = filtered.length - results.length;
  const addIndex = !loading && onAddNew && query ? results.length : -1;
  const enabled = results.flatMap((option, index) => option.disabled ? [] : [index]);
  if (addIndex >= 0) enabled.push(addIndex);
  const activeIndex = enabled.includes(active) ? active : -1;
  const needsValue = Boolean(required && !value?.trim());

  useLayoutEffect(() => {
    input.current?.setCustomValidity(needsValue ? 'Selecciona una opción para continuar.' : '');
  }, [needsValue]);

  useEffect(() => {
    if (!open || !root.current) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (position) scrollDropdownOption(panel.current, panel.current?.querySelector('[data-active="true"]') ?? null);
  }, [activeIndex, !!position]);

  const show = () => {
    setSearch(allowCustom ? display : '');
    setActive(-1);
    setOpen(true);
  };
  const choose = (index: number) => {
    if (input.current?.matches(':disabled')) return;
    if (index === addIndex && addIndex >= 0) onAddNew?.(search.trim());
    else {
      const option = results[index];
      if (!option || option.disabled) return;
      onChange(option.value);
    }
    setOpen(false);
    setInvalidAttempt(false);
  };
  const clear = () => {
    if (onClear) onClear();
    else onChange('');
    onSearchChange?.('');
    input.current?.focus();
    setSearch('');
    setActive(-1);
    setOpen(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) show();
      else if (enabled.length) {
        const current = enabled.indexOf(activeIndex);
        const next = event.key === 'ArrowDown' ? (current + 1) % enabled.length
          : current <= 0 ? enabled.length - 1 : current - 1;
        setActive(enabled[next]);
      }
    } else if (event.key === 'Enter' && open && enabled.length && (activeIndex >= 0 || !allowCustom)) {
      event.preventDefault();
      choose(activeIndex >= 0 ? activeIndex : enabled[0]);
    }
  };

  return <div ref={root} className="relative" onBlur={event => {
    const next = event.relatedTarget as Node | null;
    if (!event.currentTarget.contains(next) && !panel.current?.contains(next)) setOpen(false);
  }}>
    {searchIcon && <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />}
    <input ref={input} id={id} type="text" role="combobox" value={open ? search : display}
      aria-label={ariaLabel ?? (id ? undefined : placeholder)} aria-autocomplete="list"
      aria-expanded={open} aria-controls={position ? listId : undefined}
      aria-activedescendant={position && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
      aria-required={required || undefined} aria-invalid={invalidAttempt && needsValue || undefined}
      placeholder={placeholder} autoComplete="off" required={needsValue} disabled={disabled} autoFocus={autoFocus}
      onInvalid={() => setInvalidAttempt(true)} onFocus={show} onClick={() => { if (!open) show(); }} onKeyDown={onKeyDown}
      onChange={event => {
        const next = event.target.value;
        setSearch(next);
        setOpen(true);
        setActive(-1);
        onSearchChange?.(next);
        if (allowCustom || !next) onChange(next);
      }}
      className={`dropdown-trigger w-full pr-9 ${searchIcon ? 'pl-9' : ''} ${className}`}
    />
    {value && clearable ? <button type="button" disabled={disabled} onClick={clear} aria-label="Quitar selección" title="Quitar selección"
      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-500 hover:bg-primary-50 hover:text-primary-700">
      <X size={15} aria-hidden="true" />
    </button> : <ChevronDown size={15} aria-hidden="true"
      className={`dropdown-chevron pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${open ? 'rotate-180' : ''}`} />}
    {position && createPortal(
      <div ref={panel} role={panelLabel ? 'region' : undefined} aria-label={panelLabel} className="dropdown-panel" style={position}>
        {countLabel && !!results.length && <p role="status" className="border-b border-gray-100 px-3 py-2 text-xs text-gray-500">{countLabel(filtered.length)}</p>}
        <div id={listId} role="listbox" aria-label={ariaLabel || placeholder}>
          {results.map((option, index) => <div key={option.value} id={`${listId}-${index}`} role="option"
            aria-selected={option.value === value} aria-disabled={option.disabled || undefined}
            data-active={index === activeIndex || undefined}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(index)} className="dropdown-option">
            <span className="min-w-0 break-words">
              <span className="block">{option.label}</span>
              {option.sublabel && <span className="block text-xs text-gray-500">{option.sublabel}</span>}
            </span>
            {option.value === value && <Check size={15} aria-hidden="true" className="shrink-0 text-primary-700" />}
          </div>)}
          {addIndex >= 0 && <div id={`${listId}-${addIndex}`} role="option" aria-selected={false} data-active={addIndex === activeIndex || undefined}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(addIndex)} className="dropdown-option justify-start font-medium text-primary-700">
            <Plus size={15} aria-hidden="true" className="shrink-0" />
            <span className="min-w-0 truncate">{addNewLabel} “{search.trim()}”</span>
          </div>}
        </div>
        {!results.length && query.length >= minChars && !loading && feedback ? feedback
          : !results.length && <p role="status" className="px-3 py-2 text-xs text-gray-500">
          {query.length < minChars ? `Escribe al menos ${minChars} ${minChars === 1 ? 'carácter' : 'caracteres'}…`
            : loading ? loadingText : allowCustom ? 'Puedes usar el texto ingresado.' : emptyText}
        </p>}
        {remaining > 0 && <p className="border-t border-gray-100 px-3 py-2 text-center text-xs text-gray-500">
          +{remaining} {remaining === 1 ? 'resultado' : 'resultados'}. Escribe más para filtrar.
        </p>}
      </div>, dropdownContainer(input.current),
    )}
  </div>;
}
