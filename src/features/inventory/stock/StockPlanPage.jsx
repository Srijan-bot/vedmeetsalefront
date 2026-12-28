import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import Thumbnail from '@/components/Thumbnail';
import { getShareUrl } from '@/config/contact';
import ChoiceButtons from '@/features/admin/components/ChoiceButtons';
import { SelectField } from '@/features/admin/components/fields';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { countOf, formatMoney } from '@/lib/format';
import { daysFromNow } from '@/lib/inventory';
import { getOrdersBetween } from '@/services/orders';
import { getAllVariants } from '@/services/variants';
import { toStockItems } from './stockItems';
import { addSales, COVER_OPTIONS, describePace, getStockValue, getSuggestedUnits, getToOrder, getUnsold, ORDER_HEADERS, SALES_DAYS, toOrderCsv, toOrderText } from './stockPlan';

const getBrand = ({ variant }) => variant.products?.brand?.trim() ?? '';

async function loadPlan() {
  const [variants, orders] = await Promise.all([getAllVariants(), getOrdersBetween(daysFromNow(-SALES_DAYS), new Date())]);
  return addSales(toStockItems(variants, []), orders);
}

/** What to buy from suppliers, worked out from recent sales, and the stock that nobody buys. */
export default function StockPlanPage() {
  const { data: items, loading, error, reload } = useAsyncData(loadPlan, []);
  const [params, setParams] = useSearchParams();
  const isUnsold = params.get('show') === 'unsold';
  const toOrder = useMemo(() => getToOrder(items), [items]);
  const unsold = useMemo(() => getUnsold(items), [items]);

  return (
    <>
      <PageHeader title="What to order" text={`Worked out from the sales of the last ${SALES_DAYS} days.`} back={{ to: '/admin/stock', label: 'Stock' }} />
      {loading && <Loading text="Looking at the sales…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <FilterChips
            label="Show"
            className="mb-4"
            options={[
              { value: 'order', label: 'To order', count: toOrder.length },
              { value: 'unsold', label: 'Not selling', count: unsold.length },
            ]}
            value={isUnsold ? 'unsold' : 'order'}
            onChange={(value) => setParams(value === 'unsold' ? { show: value } : {}, { replace: true })}
          />
          {isUnsold ? <Unsold items={unsold} /> : <ToOrder items={toOrder} />}
        </>
      )}
    </>
  );
}

function ToOrder({ items }) {
  const { notify, notifyError } = useFeedback();
  const [days, setDays] = useState(COVER_OPTIONS[1].value);
  const [brand, setBrand] = useState('');
  const [typed, setTyped] = useState({}); // units by item id, for those changed by hand

  const brands = [...new Set(items.map(getBrand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const shown = items.filter((item) => !brand || getBrand(item) === brand);
  const getText = (item) => typed[item.id] ?? String(getSuggestedUnits(item, days));
  const rows = shown.map((item) => ({ item, units: Math.max(0, parseInt(getText(item)) || 0) })).filter(({ units }) => units > 0);
  const units = rows.reduce((sum, row) => sum + row.units, 0);
  const cost = rows.reduce((sum, row) => sum + row.units * (row.item.variant.cost_price || 0), 0);
  const uncosted = rows.filter(({ item }) => !(item.variant.cost_price > 0)).length;

  if (!items.length) {
    return <div className={CARD}><Empty title="Nothing to order" text="Products show up here when they run low, or will run out within two weeks." /></div>;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(toOrderText(rows));
      notify('Order list copied. Paste it into a message to your supplier.');
    } catch {
      notifyError('This browser did not allow copying. Download the list instead.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <ChoiceButtons legend="Order enough for" options={COVER_OPTIONS} value={days} onChange={setDays} />
        {brands.length > 1 && (
          <SelectField label="Brand" value={brand} onChange={(event) => setBrand(event.target.value)} className="w-full sm:w-64">
            <option value="">All brands</option>
            {brands.map((name) => <option key={name}>{name}</option>)}
          </SelectField>
        )}
      </div>

      <section className={cn(CARD, 'overflow-hidden')}>
        <h2 className="sr-only">Products to order</h2>
        <ul className="divide-y divide-sage-200">
          {shown.map((item) => (
            <li key={item.id} className="flex items-center gap-4 px-4 py-4 sm:px-6">
              <Thumbnail src={item.variant.products?.image} className="hidden sm:flex" />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold leading-snug text-sage-900">{item.name}</p>
                <p className="mt-0.5 text-[15px] text-stone-600">{describePace(item)}</p>
              </div>
              <label className="shrink-0 text-right">
                <span className="mb-1 block text-[15px] text-stone-600">Order</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  aria-label={`Units of ${item.name} to order`}
                  value={getText(item)}
                  onChange={(event) => setTyped((current) => ({ ...current, [item.id]: event.target.value }))}
                  className="field w-24 text-right tabular-nums"
                />
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className={cn(CARD, 'flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-5 sm:p-6')}>
        <div>
          <h2 className={CARD_TITLE}>{countOf(units, 'unit')} of {countOf(rows.length, 'product')}</h2>
          <p className="mt-1 text-[15px] text-stone-600">
            {cost > 0 && `About ${formatMoney(cost)} at your last cost price`}
            {cost > 0 && uncosted > 0 && `, without ${countOf(uncosted, 'product')} that has no cost price`}
            {cost === 0 && 'Set a product to 0 to leave it out.'}
          </p>
        </div>
        {rows.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <a href={getShareUrl(toOrderText(rows))} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'whatsapp' })}>
              <WhatsAppIcon className="h-5 w-5" /> Send to a supplier
            </a>
            <Button type="button" variant="outline" onClick={copy}>Copy</Button>
            <Button type="button" variant="outline" onClick={() => downloadCsv('order_list', ORDER_HEADERS, toOrderCsv(rows))}>Download</Button>
          </div>
        )}
      </section>
    </div>
  );
}

function Unsold({ items }) {
  if (!items.length) {
    return <div className={CARD}><Empty title="Everything sells" text={`Every product in stock was sold at least once in the last ${SALES_DAYS} days.`} /></div>;
  }
  const value = items.reduce((sum, item) => sum + getStockValue(item), 0);

  return (
    <section className={cn(CARD, 'overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pb-3 pt-5 sm:px-6">
        <div>
          <h2 className={CARD_TITLE}>{value > 0 ? `${formatMoney(value)} on the shelf that nobody buys` : 'On the shelf, and nobody buys them'}</h2>
          <p className="mt-1 text-[15px] text-stone-600">Not one was sold in the last {SALES_DAYS} days.</p>
        </div>
        <Link to="/admin/offers" className={buttonClass({ variant: 'outline' })}>Make an offer</Link>
      </div>
      <ul className="divide-y divide-sage-200">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-6">
            <Thumbnail src={item.variant.products?.image} />
            <p className="min-w-0 flex-1 text-base font-semibold leading-snug text-sage-900">
              {item.name}
              {item.isHidden && <span className="block text-[15px] font-normal text-stone-600">Hidden from the shop</span>}
            </p>
            <p className="shrink-0 text-right text-base tabular-nums text-sage-900">
              {countOf(item.stock, 'unit')}
              {getStockValue(item) > 0 && <span className="block text-[15px] text-stone-600">{formatMoney(getStockValue(item))}</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
