import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { getPinState, STATE_NAMES } from '@/lib/gst';

/** Who receives the order and where. `form` comes from useDeliveryDetails, `problems` from getProblems. */
export default function DeliveryForm({ form: { values, change, field }, problems }) {
  function changePin(event) {
    const pin = event.target.value;
    const state = getPinState(pin);
    change(state ? { pin, state } : { pin });
  }

  const input = (name) => ({ ...field(name), problem: problems[name] });

  return (
    <section aria-labelledby="delivery-details">
      <h2 id="delivery-details" className="text-[1.75rem] font-semibold leading-tight">{t('Delivery details')}</h2>
      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5">
        <Field label={t('Full name')} autoComplete="name" {...input('name')} className="col-span-2 sm:col-span-1" />
        <Field label={t('Mobile number')} type="tel" autoComplete="tel" {...input('phone')} className="col-span-2 sm:col-span-1" />
        <Field
          label={t('House number, street and area')}
          as="textarea"
          rows="2"
          autoComplete="street-address"
          {...input('address')}
          className="col-span-2"
        />
        <Field label={t('Landmark (optional)')} autoComplete="off" placeholder={t('e.g. Near City Hospital')} {...input('landmark')} className="col-span-2" />
        <Field label={t('PIN code')} inputMode="numeric" autoComplete="postal-code" maxLength="7" {...input('pin')} onChange={changePin} />
        <Field label={t('City or town')} autoComplete="address-level2" {...input('city')} />
        <Field label={t('State')} as="select" autoComplete="address-level1" {...input('state')} className="col-span-2">
          <option value="">{t('Choose')}</option>
          {STATE_NAMES.map((name) => (
            <option key={name} value={name}>{t(name)}</option>
          ))}
        </Field>
      </div>
      <label className="mt-5 flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-stone-700">
        <input
          type="checkbox"
          checked={values.isRemembered}
          onChange={(event) => change({ isRemembered: event.target.checked })}
          className="focus-ring h-5 w-5 shrink-0 accent-sage-800"
        />
        {t('Remember these details on this device')}
      </label>
    </section>
  );
}

function Field({ label, problem, className, id, as: Input = 'input', ...props }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}</label>
      <Input
        id={id}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined}
        className={cn('field', problem && 'border-red-700 hover:border-red-700')}
        {...props}
      />
      {problem && <p id={`${id}-problem`} className="mt-1.5 text-[15px] leading-snug text-red-700">{t(problem)}</p>}
    </div>
  );
}
