import CheckboxList from '@/features/admin/components/CheckboxList';
import { SelectField } from '@/features/admin/components/fields';
import Section from './Section';

/** Brand, categories and health concerns: how customers come across the product. */
export default function FindSection({ form: { values, field, change }, options, disabled }) {
  const { brand, category, concern } = values;
  const isKnown = options.brands.some(({ name }) => name === brand);

  return (
    <Section
      title="Where customers find it"
      text={disabled ? 'Only an admin or agent can change these.' : 'The shop’s filters and category pages use these.'}
    >
      <SelectField {...field('brand')} label="Brand" disabled={disabled} className="sm:max-w-sm">
        <option value="">No brand</option>
        {options.brands.map(({ id, name }) => <option key={id} value={name}>{name.trim()}</option>)}
        {brand && !isKnown && <option value={brand}>{brand.trim()}</option>}
      </SelectField>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <CheckboxList
          label="Categories"
          hint="None chosen"
          options={options.categories}
          value={category}
          onChange={(ids) => change({ category: ids })}
          disabled={disabled}
        />
        <CheckboxList
          label="Health concerns"
          hint="None chosen"
          options={options.concerns}
          value={concern}
          onChange={(ids) => change({ concern: ids })}
          disabled={disabled}
        />
      </div>
    </Section>
  );
}
