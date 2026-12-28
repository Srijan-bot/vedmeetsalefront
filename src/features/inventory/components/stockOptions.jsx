import { getItemName } from '@/lib/inventory';
import { SelectField } from '@/features/admin/components/fields';

const byName = (a, b) => getItemName(a).localeCompare(getItemName(b));

/** Products on sale first, then the hidden ones. */
export function VariantField({ variants, ...select }) {
  const isHidden = ({ products }) => Boolean(products?.is_archived);
  const sorted = variants.toSorted(byName);
  const hidden = sorted.filter(isHidden);
  const toOption = (variant) => <option key={variant.id} value={variant.id}>{getItemName(variant)}</option>;

  return (
    <SelectField label="Product" required {...select}>
      <option value="">Choose a product</option>
      {sorted.filter((variant) => !isHidden(variant)).map(toOption)}
      {hidden.length > 0 && <optgroup label="Hidden from the shop">{hidden.map(toOption)}</optgroup>}
    </SelectField>
  );
}

export function WarehouseField({ warehouses, label = 'Storeroom', ...select }) {
  return (
    <SelectField label={label} required {...select}>
      {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
    </SelectField>
  );
}
