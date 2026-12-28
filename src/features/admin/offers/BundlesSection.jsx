import { useState } from 'react';
import Button from '@/components/Button';
import CheckboxList from '@/features/admin/components/CheckboxList';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { InputField, TextAreaField } from '@/features/admin/components/fields';
import FormModal from '@/features/admin/components/FormModal';
import { CARD } from '@/features/admin/components/formStyles';
import { Empty } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { getItemName } from '@/lib/inventory';
import { createBundle, deleteBundle, getBundles } from '@/services/offers';

const MIN_ITEMS = 2;

/** Several products under one price. Shown only while "Bundle offers" is on in Settings. */
export default function BundlesSection({ products }) {
  const { data: bundles, reload } = useAsyncData(getBundles, []);
  const { notify, notifyError, ask } = useFeedback();
  const [isAdding, setIsAdding] = useState(false);

  async function handleDelete({ id, name }) {
    if (!(await ask({ title: `Delete ${name}?`, text: 'The products in it stay.', confirmLabel: 'Delete', danger: true }))) return;
    try {
      await deleteBundle(id);
      notify(`${name} deleted.`);
      reload();
    } catch (error) {
      console.error('Error deleting the bundle:', error);
      notifyError(`${name} was not deleted. ${error.message}`);
    }
  }

  return (
    <section className="mt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-3xl font-semibold leading-tight">Bundles</h2>
        <Button type="button" variant="outline" onClick={() => setIsAdding(true)}>Make a bundle</Button>
      </div>
      <div className={cn(CARD, 'overflow-hidden')}>
        <ul className="divide-y divide-sage-200">
          {bundles.map((bundle) => (
            <li key={bundle.id} className="flex items-center gap-4 px-4 py-4 sm:px-6">
              <div className="min-w-0 flex-1">
                <h3 className="font-sans text-[17px] font-semibold leading-snug">{bundle.name}</h3>
                <p className="mt-0.5 text-[15px] text-stone-600">{bundle.components?.map(({ name }) => name).join(' + ')}</p>
              </div>
              <p className="text-right text-[17px] font-semibold text-sage-900">
                {formatMoney(bundle.price)}
                {bundle.original_price > bundle.price && <s className="block text-[15px] font-normal text-stone-500">{formatMoney(bundle.original_price)}</s>}
              </p>
              <DeleteButton label={`Delete ${bundle.name}`} onClick={() => handleDelete(bundle)} />
            </li>
          ))}
        </ul>
        {bundles.length === 0 && <Empty title="No bundles yet" />}
      </div>
      {isAdding && <BundleModal products={products} onSaved={reload} onClose={() => setIsAdding(false)} />}
    </section>
  );
}

function BundleModal({ products, onSaved, onClose }) {
  const { notify } = useFeedback();
  const { values, field } = useForm({ name: '', description: '', price: '' });
  const [chosenIds, setChosenIds] = useState([]);

  const items = products.flatMap((product) => product.product_variants.map((size) => ({ ...size, products: product })));
  const chosen = items.filter(({ id }) => chosenIds.includes(id));
  const normalPrice = chosen.reduce((sum, { price }) => sum + (Number(price) || 0), 0);

  async function save() {
    if (chosen.length < MIN_ITEMS) throw new Error('Tick at least two products.');
    await createBundle({
      name: values.name.trim(),
      description: values.description.trim(),
      price: Number(values.price),
      original_price: normalPrice,
      components: chosen.map((item) => ({
        variant_id: item.id,
        product_id: item.product_id,
        name: getItemName(item),
        image: item.products.image ?? '',
        price: item.price,
      })),
      active: true,
    });
    notify(`${values.name.trim()} saved.`);
  }

  return (
    <FormModal title="Make a bundle" failure="The bundle was not saved." save={save} onSaved={onSaved} onClose={onClose}>
      <InputField {...field('name')} label="Name" placeholder="Immunity kit" required autoFocus />
      <CheckboxList
        label="Products in it"
        hint="Tick at least two"
        options={items.map((item) => ({ id: item.id, name: getItemName(item) }))}
        value={chosenIds}
        onChange={setChosenIds}
      />
      <InputField
        {...field('price')}
        label="Price of the bundle (₹)"
        hint={normalPrice > 0 ? `Bought one by one: ${formatMoney(normalPrice)}` : null}
        type="number"
        inputMode="decimal"
        min="1"
        step="any"
        required
        inputClassName="max-w-48"
      />
      <TextAreaField {...field('description')} label="Description" rows="2" />
    </FormModal>
  );
}
