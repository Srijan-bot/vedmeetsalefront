import { HINT, INPUT, LABEL } from '@/features/admin/components/formStyles';
import { cn } from '@/lib/cn';

/** Labelled controls. `id`, `value` and `onChange` come from useForm's field(). */
function Labelled({ id, label, hint, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      {children}
      {hint && <p className={HINT}>{hint}</p>}
    </div>
  );
}

export function InputField({ label, hint, className, inputClassName, ...input }) {
  return (
    <Labelled id={input.id} label={label} hint={hint} className={className}>
      <input type="text" autoComplete="off" {...input} className={cn(INPUT, inputClassName)} />
    </Labelled>
  );
}

export function TextAreaField({ label, hint, className, ...textarea }) {
  return (
    <Labelled id={textarea.id} label={label} hint={hint} className={className}>
      <textarea rows="4" {...textarea} className={cn(INPUT, 'leading-relaxed')} />
    </Labelled>
  );
}

/** Pass the <option> elements as children. */
export function SelectField({ label, hint, className, children, ...select }) {
  return (
    <Labelled id={select.id} label={label} hint={hint} className={className}>
      <select {...select} className={INPUT}>{children}</select>
    </Labelled>
  );
}
