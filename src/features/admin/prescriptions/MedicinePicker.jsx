import { Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import Thumbnail from '@/components/Thumbnail';
import { useAsyncData } from '@/hooks/useAsyncData';
import { findProductsByName } from '@/services/products';
import { getVariants } from '@/services/variants';

/** Builds the list of medicines a prescription is answered with. */
export default function MedicinePicker({ medicines, onChange }) {
  async function addMedicine(product) {
    if (medicines.some((medicine) => medicine.medicine_id === product.id)) return;
    const variants = await getVariants(product.id);
    const medicine = {
      medicine_id: product.id,
      product,
      variant_id: variants[0]?.id ?? null,
      quantity: 1,
      is_alternative: false,
      doctor_note: '',
      variants,
    };
    onChange((current) => [...current, medicine]);
  }

  const removeMedicine = (id) => onChange((current) => current.filter((medicine) => medicine.medicine_id !== id));
  const updateMedicine = (id, changes) =>
    onChange((current) =>
      current.map((medicine) => (medicine.medicine_id === id ? { ...medicine, ...changes } : medicine)),
    );

  return (
    <div className="flex flex-col h-full min-h-0 bg-white rounded-2xl border border-sage-200 overflow-hidden">
      <div className="p-4 border-b border-sage-200 bg-sage-50">
        <h2 className="font-serif font-bold text-sage-900">Refer Medicines</h2>
        <ProductSearch onPick={addMedicine} />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[260px]">
        {medicines.length === 0 && (
          <div className="text-center text-stone-600 mt-20">
            <p>No medicines added yet.</p>
            <p className="text-[15px]">Search and add products from above.</p>
          </div>
        )}
        {medicines.map((medicine) => (
          <MedicineCard
            key={medicine.medicine_id}
            medicine={medicine}
            onChange={(changes) => updateMedicine(medicine.medicine_id, changes)}
            onRemove={() => removeMedicine(medicine.medicine_id)}
          />
        ))}
      </div>
    </div>
  );
}

function ProductSearch({ onPick }) {
  const [search, setSearch] = useState('');
  const loader = useCallback(() => findProductsByName(search), [search]);
  const { data: results } = useAsyncData(loader, []);

  return (
    <div className="relative mt-3">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-600" />
      <input
        type="text"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search products database..."
        aria-label="Search products"
        className="w-full pl-9 pr-4 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-saffron-500"
      />
      {results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg border border-sage-200 z-50 max-h-60 overflow-y-auto">
          {results.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => {
                onPick(product);
                setSearch('');
              }}
              className="w-full text-left flex items-center gap-3 p-3 hover:bg-sage-50 border-b border-sage-200 last:border-0"
            >
              <Thumbnail src={product.image} />
              <span>
                <span className="block font-bold text-sage-900 text-[15px]">{product.name}</span>
                <span className="block text-[15px] text-stone-600">Stock: {product.stock_quantity}</span>
              </span>
              <Plus className="w-4 h-4 text-saffron-500 ml-auto" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MedicineCard({ medicine, onChange, onRemove }) {
  const { product, variants } = medicine;
  const name = product?.name ?? 'this medicine';

  return (
    <div className="border border-sage-200 rounded-lg p-3 bg-white hover:border-saffron-200 transition-colors">
      <div className="flex justify-between items-start mb-3">
        <div className="flex gap-3">
          <Thumbnail src={product?.image} className="w-12 h-12" />
          <div>
            <h4 className="font-bold text-sage-900 text-[15px]">{product?.name}</h4>
            <p className="text-[15px] text-stone-600">
              Price: <span className="text-sage-700">₹{product?.price}</span>
            </p>
            {variants.length > 0 && (
              <select
                value={medicine.variant_id || ''}
                onChange={(event) => onChange({ variant_id: event.target.value })}
                aria-label={`Size of ${name}`}
                className="mt-2 text-[15px] border border-sage-200 rounded px-2 py-1 bg-sage-50 focus:outline-none focus:ring-1 focus:ring-sage-400"
              >
                {variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.name} ({variant.volume || variant.weight || 'Std'}) - ₹{variant.price}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="text-red-400 hover:text-red-600">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-[15px] font-medium text-stone-600">
            Qty:
            <input
              type="number"
              min="1"
              value={medicine.quantity}
              onChange={(event) => onChange({ quantity: parseInt(event.target.value) || 1 })}
              className="w-16 text-[15px] border border-sage-200 rounded px-2 py-1"
            />
          </label>
          <label className="flex items-center gap-2 text-[15px] font-medium text-sage-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(medicine.is_alternative)}
              onChange={(event) => onChange({ is_alternative: event.target.checked })}
              className="rounded border-sage-300 text-saffron-600 focus:ring-saffron-500"
            />
            Is Alt?
          </label>
        </div>
        <input
          type="text"
          value={medicine.doctor_note}
          onChange={(event) => onChange({ doctor_note: event.target.value })}
          placeholder="Doctor's Note (Optional)"
          aria-label={`Note for ${name}`}
          className="w-full text-[15px] border border-sage-200 rounded px-2 py-1"
        />
      </div>
    </div>
  );
}
