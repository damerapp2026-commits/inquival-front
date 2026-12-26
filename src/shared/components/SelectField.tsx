import { Children, isValidElement, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { PickerSelect, type PickerOption } from './PickerSelect';

type Props = Omit<ComponentPropsWithoutRef<'select'>, 'value' | 'defaultValue' | 'multiple' | 'size'> & {
  value?: string | number;
  loading?: boolean;
};

function text(node: ReactNode): string {
  return Children.toArray(node).map(child => isValidElement<{ children?: ReactNode }>(child) ? text(child.props.children) : String(child)).join('');
}

function readOptions(children: ReactNode, disabled = false): PickerOption[] {
  return Children.toArray(children).flatMap(child => {
    if (!isValidElement<ComponentPropsWithoutRef<'option'>>(child)) return [];
    if (child.type !== 'option') return readOptions(child.props.children, disabled || (child.type === 'optgroup' && !!child.props.disabled));
    const label = child.props.label ?? text(child.props.children);
    return [{ label, value: String(child.props.value ?? label), disabled: disabled || child.props.disabled }];
  });
}

/** Keeps native form events, submission and validity behind the shared picker. */
export function SelectField({
  id, value, children, disabled, loading, required, autoFocus, onChange, onInvalid, className, title,
  'aria-label': label, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, 'aria-invalid': invalid,
  ...nativeProps
}: Props) {
  const native = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const messageId = useId();
  const [invalidAttempt, setInvalidAttempt] = useState(false);
  const options = readOptions(children);
  const explicit = options.find(option => option.value === String(value ?? ''));
  const selected = explicit ?? (!required ? options.find(option => !option.disabled) : undefined);
  const selectedValue = selected?.value ?? '';
  const missing = Boolean(required && !selectedValue);
  const showError = invalidAttempt && missing && !disabled && !loading;
  const message = 'Selecciona una opción para continuar.';

  useLayoutEffect(() => {
    native.current?.setCustomValidity(missing ? message : '');
  }, [missing]);

  return <>
    <PickerSelect ref={trigger} id={id} options={options} value={selectedValue}
      disabled={disabled} loading={loading} required={required} autoFocus={autoFocus} title={title} className={className ?? ''}
      label={label} labelledBy={labelledBy}
      describedBy={[describedBy, showError ? messageId : undefined].filter(Boolean).join(' ') || undefined}
      invalid={showError || invalid === true || invalid === 'true'}
      onChange={next => {
        if (!native.current) return;
        native.current.value = next;
        native.current.dispatchEvent(new Event('change', { bubbles: true }));
        setInvalidAttempt(false);
      }}
    />
    <select {...nativeProps} ref={native} value={selectedValue} disabled={disabled || loading} required={required}
      aria-hidden="true" tabIndex={-1} className="sr-only" onChange={onChange}
      onInvalid={event => {
        onInvalid?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        setInvalidAttempt(true);
        const first = Array.from(event.currentTarget.form?.elements ?? [])
          .find(field => field.matches('select:invalid, input:invalid, textarea:invalid'));
        if (!first || first === event.currentTarget) requestAnimationFrame(() => trigger.current?.focus());
      }}>
      {required && !options.some(option => option.value === '') && <option value="" hidden />}
      {children}
    </select>
    {showError && <span id={messageId} className="sr-only" role="alert">{message}</span>}
  </>;
}
