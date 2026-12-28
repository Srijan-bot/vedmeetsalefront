import { useState } from 'react';
import { InputField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { INPUT, LABEL } from '@/features/admin/components/formStyles';
import PhotoField from '@/features/admin/components/PhotoField';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { shrinkPhoto } from '@/lib/shrinkPhoto';
import { uploadPhoto } from '@/services/storage';
import { addTaxonomy, updateBrand, updateTaxonomy } from '@/services/taxonomy';
import { findSameName, getUsedNames } from './taxonomyKinds';

/** Adds a category, health concern or brand, or changes `item`. */
export default function TaxonomyModal({ kind, item, items, products, onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, field } = useForm({
    name: item?.name?.trim() ?? '',
    description: item?.description ?? '',
    origin_country: item?.origin_country ?? 'India',
  });
  const [logo, setLogo] = useState({ url: item?.logo ?? '', file: null });
  const isBrand = kind.value === 'brands';
  const description = field('description');

  async function save() {
    const name = values.name.trim();
    const same = findSameName(items, name, item?.id);
    if (same) throw new Error(`“${same.name.trim()}” is already in the list.`);

    const row = { name };
    if (isBrand) {
      row.logo = logo.file ? await uploadPhoto(await shrinkPhoto(logo.file)) : logo.url.trim();
      row.description = values.description.trim();
      row.origin_country = values.origin_country.trim();
    }

    if (!item) await addTaxonomy(kind.value, row);
    else if (isBrand) await updateBrand(item, row, getUsedNames(item, products));
    else await updateTaxonomy(kind.value, item.id, row);
    notify(item ? `${name} saved.` : `${name} added.`);
  }

  return (
    <FormModal
      title={item ? `Change ${kind.noun}` : `Add a ${kind.noun}`}
      submitLabel={item ? 'Save' : 'Add'}
      failure="This was not saved."
      save={save}
      onSaved={onSaved}
      onClose={onClose}
    >
      <InputField
        {...field('name')}
        label="Name"
        required
        autoFocus
        hint={item && isBrand ? 'A new name is also changed on the products of this brand.' : undefined}
      />
      {isBrand && (
        <>
          <PhotoField label="Logo" value={logo} onChange={setLogo} />
          <div>
            <label htmlFor={description.id} className={LABEL}>About the brand</label>
            <textarea {...description} rows="3" className={INPUT} />
          </div>
          <InputField {...field('origin_country')} label="Country" />
        </>
      )}
    </FormModal>
  );
}