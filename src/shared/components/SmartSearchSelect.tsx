import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { SearchableSelect } from './SearchableSelect';

interface Props<T> {
  items: T[];
  value: string;
  onChange: (id: string) => void;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  getSubLabel?: (item: T) => ReactNode;
  searchFields: (item: T) => Array<string | undefined | null>;
  placeholder?: string;
  emptyText?: string;
  maxResults?: number;
  onAddNew?: (searchText: string) => void;
  addNewLabel?: string;
  accent?: 'primary' | 'gray';
  className?: string;
}

export function SmartSearchSelect<T>({
  items, value, onChange, getId, getLabel, getSubLabel, searchFields,
  placeholder = 'Buscar…', emptyText, maxResults = 30, onAddNew, addNewLabel,
  accent = 'primary', className = '',
}: Props<T>) {
  const selected = items.find(item => getId(item) === value);
  const clearButton = useRef<HTMLButtonElement>(null);
  const focusSelection = useRef(false);
  const [focusSearch, setFocusSearch] = useState(false);

  useLayoutEffect(() => {
    if (!selected || !focusSelection.current) return;
    clearButton.current?.focus({ preventScroll: true });
    focusSelection.current = false;
  }, [selected]);

  if (selected) {
    const chip = accent === 'primary' ? 'border-primary-200 bg-primary-50 text-primary-800' : 'border-gray-200 bg-gray-50';
    return <div className={`dropdown-trigger flex ${chip} ${className}`}>
      <Check size={15} aria-hidden="true" className="shrink-0 text-primary-700" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{getLabel(selected)}</div>
        {getSubLabel && <div className="truncate text-xs text-gray-600">{getSubLabel(selected)}</div>}
      </div>
      <button ref={clearButton} type="button" onClick={() => { setFocusSearch(true); onChange(''); }}
        className="shrink-0 rounded p-1 text-gray-500 hover:bg-primary-100 hover:text-primary-700" title="Quitar" aria-label="Quitar">
        <X size={14} aria-hidden="true" />
      </button>
    </div>;
  }

  return <div className={className}>
    <SearchableSelect searchIcon autoFocus={focusSearch} minChars={1} maxResults={maxResults} value=""
      placeholder={placeholder} emptyText={emptyText} onAddNew={onAddNew} addNewLabel={addNewLabel}
      onChange={id => { focusSelection.current = !!id; setFocusSearch(false); onChange(id); }}
      options={items.map(item => ({
        value: getId(item), label: getLabel(item), sublabel: getSubLabel?.(item),
        searchText: searchFields(item).filter(Boolean).join(' '),
      }))}
    />
  </div>;
}
