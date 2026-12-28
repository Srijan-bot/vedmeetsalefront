import { useId } from 'react';

/** Page shared by the login and sign-up screens. `footer` is the line under the card. */
export function AuthCard({ title, subtitle, error, footer, children }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
      <h1 className="text-[2.75rem] font-semibold leading-none sm:text-5xl sm:leading-none">{title}</h1>
      <p className="mt-3 text-base leading-relaxed text-stone-600">{subtitle}</p>
      <div className="mt-7 rounded-2xl border border-sage-200 bg-white p-5 sm:p-7">
        {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-[15px] text-red-800">{error}</p>}
        {children}
      </div>
      {footer && <p className="mt-6 text-center text-base text-stone-600">{footer}</p>}
    </div>
  );
}

export function AuthField({ label, onChange, ...inputProps }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} required onChange={(event) => onChange(event.target.value)} className="field" {...inputProps} />
    </div>
  );
}
