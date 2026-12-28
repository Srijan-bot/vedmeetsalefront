import { useCallback, useState } from 'react';
import Button from '@/components/Button';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { getDistanceKm } from '@/lib/coordinates';
import { formatMoney } from '@/lib/format';
import { calculateShippingCost } from '@/lib/shipping';
import { getSetting } from '@/services/settings';
import { getWarehouses } from '@/services/warehouses';

/** Compares the estimated courier cost with what the customer paid for delivery. An extra screen's part of the order. */
export default function ShippingCard({ order, lines }) {
  const loader = useCallback(async () => {
    const [warehouses, rates, boxes] = await Promise.all([getWarehouses(), getSetting('shipping_rates'), getSetting('packaging_boxes')]);
    const origin = warehouses.find(({ coordinates }) => coordinates)?.coordinates;
    return { rates: rates ?? [], boxes: boxes ?? [], measured: getDistanceKm(order.coordinates, origin) };
  }, [order.coordinates]);
  const { data } = useAsyncData(loader);
  const [typedDistance, setTypedDistance] = useState(null);

  if (!data || !lines.length) return null;
  const distance = typedDistance ?? data.measured;

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Courier cost estimate</h2>
      {!data.rates.length && <p className="mt-2 text-base text-stone-700">Add your courier rates on the Courier costs screen first.</p>}
      {data.rates.length > 0 && distance === null && <DistanceForm onSet={setTypedDistance} />}
      {data.rates.length > 0 && distance !== null && (
        <Estimate cost={calculateShippingCost(lines, data.rates, data.boxes, distance)} charged={order.shipping_amount || 0} />
      )}
    </section>
  );
}

function DistanceForm({ onSet }) {
  function handleSubmit(event) {
    event.preventDefault();
    const distance = parseFloat(new FormData(event.currentTarget).get('distance'));
    if (distance > 0) onSet(distance);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="courier-distance" className="field-label">Distance to the customer (km)</label>
        <input id="courier-distance" name="distance" type="number" step="any" min="1" required className="field w-48" />
      </div>
      <Button type="submit" size="lg" variant="outline">Estimate</Button>
    </form>
  );
}

function Estimate({ cost, charged }) {
  const { box, weight, distanceKm, appliedSlab, totalCost } = cost;
  return (
    <dl className="mt-4 space-y-2 text-base">
      <Row label="Estimated cost" value={formatMoney(totalCost)} />
      <Row label="Customer paid for delivery" value={formatMoney(charged)} />
      <Row label="Weight with box" value={`${weight} g`} />
      <Row label="Box" value={`${box.name || 'Custom box'}, ${box.length_cm} × ${box.width_cm} × ${box.height_cm} cm`} />
      <Row label="Distance" value={`${distanceKm.toFixed(0)} km`} />
      {appliedSlab && <Row label="Rate used" value={appliedSlab} />}
    </dl>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-600">{label}</dt>
      <dd className="text-right tabular-nums text-sage-900">{value}</dd>
    </div>
  );
}
