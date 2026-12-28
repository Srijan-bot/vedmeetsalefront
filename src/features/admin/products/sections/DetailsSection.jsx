import { InputField, SelectField, TextAreaField } from '@/features/admin/components/fields';
import { DEFAULT_GST_RATE } from '@/features/admin/products/productForm';
import Section, { MoreFields } from './Section';

const GST_RATES = ['0', '5', '12', '18', '28'];

/** Everything the product page shows further down. Parts left empty do not appear in the shop. */
export default function DetailsSection({ form: { values, field } }) {
  return (
    <Section title="More details for customers" text="Copy these from the pack. Whatever you leave empty is not shown.">
      <TextAreaField {...field('benefits')} label="Benefits" hint="One per line" />
      <TextAreaField {...field('usage')} label="How to use" />
      <TextAreaField {...field('ingredients')} label="Ingredients" hint="One per line, or separated by commas" />
      <TextAreaField {...field('features')} label="Good to know" hint="One per line, such as “No added sugar”" />
      <TextAreaField {...field('specifications')} label="Pack details" hint="One per line, such as “Shelf life: 24 months”" />

      <MoreFields title="GST">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <SelectField {...field('gst_rate')} label="GST rate" hint="For invoices and reports. Ask your accountant if you are not sure.">
            <option value="">Not chosen ({DEFAULT_GST_RATE}% is used)</option>
            {GST_RATES.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
            {values.gst_rate && !GST_RATES.includes(values.gst_rate) && <option value={values.gst_rate}>{values.gst_rate}%</option>}
          </SelectField>
          <InputField {...field('hsn_code')} label="HSN code" inputMode="numeric" />
        </div>
      </MoreFields>
      <MoreFields title="How it looks on Google">
        <InputField {...field('seo_title')} label="Title on Google" hint="Leave empty to use the product’s name" />
        <InputField {...field('meta_keywords')} label="Search words" hint="Separated by commas" />
      </MoreFields>
    </Section>
  );
}
