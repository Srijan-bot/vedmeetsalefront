/**
 * The two tables behind the courier cost estimate on the admin order page
 * (see lib/shipping.js). The default rows are shown until something is saved.
 */

const DEFAULT_RATES = [
  { slab: '≤50 g', dim: '≤10 × 8 × 4', weight: '0–50 g', local: 19, z1: 47, z2: 47, z3: 47, z4: 47, z5: 47 },
  { slab: '51–250 g', dim: '≤25 × 12 × 5', weight: '51–250 g', local: 24, z1: 59, z2: 63, z3: 68, z4: 72, z5: 77 },
  { slab: '251–500 g', dim: '≤25 × 20 × 5', weight: '251–500 g', local: 28, z1: 70, z2: 75, z3: 82, z4: 86, z5: 93 },
  { slab: '501–1000 g', dim: '≤30 × 20 × 8', weight: '0.5–1 kg', local: 38, z1: 85, z2: 95, z3: 110, z4: 120, z5: 135 },
  { slab: '1001–2000 g', dim: '≤40 × 25 × 10', weight: '1–2 kg', local: 50, z1: 110, z2: 125, z3: 150, z4: 170, z5: 190 },
  { slab: 'Each Extra 1 kg', dim: '+10 cm on longest side', weight: '+1000 g', local: 15, z1: 25, z2: 35, z3: 45, z4: 55, z5: 65 },
];

const DEFAULT_BOXES = [
  { box_id: 1, name: 'Small', length_cm: 20, width_cm: 15, height_cm: 10, weight_g: 80 },
  { box_id: 2, name: 'Medium', length_cm: 30, width_cm: 20, height_cm: 15, weight_g: 150 },
  { box_id: 3, name: 'Large', length_cm: 40, width_cm: 30, height_cm: 20, weight_g: 300 },
];

const price = (key, label) => ({ key, label, type: 'number', prefix: '₹' });
const size = (key, label) => ({ key, label, type: 'number' });

/** Props of the two EditableTableCards. */
export const SHIPPING_RATES_TABLE = {
  settingKey: 'shipping_rates',
  title: 'Courier rates',
  defaultRows: DEFAULT_RATES,
  columns: [
    { key: 'slab', label: 'Parcel weight' },
    { key: 'dim', label: 'Usual box (cm)' },
    { key: 'weight', label: 'Weight range' },
    price('local', 'Local'),
    price('z1', 'Up to 200 km'),
    price('z2', '201–500 km'),
    price('z3', '501–1000 km'),
    price('z4', '1001–2000 km'),
    price('z5', 'Over 2000 km'),
  ],
};

export const PACKAGING_TABLE = {
  settingKey: 'packaging_boxes',
  title: 'Boxes',
  defaultRows: DEFAULT_BOXES,
  columns: [
    {
      key: 'box_id',
      label: 'Box number',
      // Boxes saved by earlier versions have an `id` instead.
      getValue: (box, index) => box.box_id || box.id || `box-${index + 1}`,
    },
    { key: 'name', label: 'Name' },
    size('length_cm', 'Length (cm)'),
    size('width_cm', 'Width (cm)'),
    size('height_cm', 'Height (cm)'),
    size('weight_g', 'Weight (g)'),
  ],
  addLabel: 'Add a box',
  createRow: (rowCount) => ({
    box_id: `box-${rowCount + 1}`,
    name: 'New box',
    length_cm: 10,
    width_cm: 10,
    height_cm: 10,
    weight_g: 50,
  }),
};
