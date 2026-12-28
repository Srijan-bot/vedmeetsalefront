import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import PeriodPicker from '@/features/admin/components/PeriodPicker';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { usePeriod } from '@/features/admin/components/usePeriod';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { formatMoney } from '@/lib/format';
import { getSuppliers } from '@/lib/suppliers';
import { getEntriesBetween, getSupplierEntries, removeEntry } from '@/services/accounting';
import { getInvoiceNumbers, toCompany, toPayTo } from '@/services/invoices';
import { getOrdersForAccounts, getUnpaidOrders } from '@/services/orders';
import { getPaymentsOfOrders } from '@/services/payments';
import { getReturnsBetween, withReturns } from '@/services/returns';
import { getSiteSettings } from '@/services/settings';
import { getCostPrices } from '@/services/variants';
import ExpenseModal from './ExpenseModal';
import ExpensesView from './ExpensesView';
import GstView from './GstView';
import MoneyBook from './MoneyBook';
import OwedView from './OwedView';
import ProfitView from './ProfitView';

const VIEWS = [
  { value: 'profit', label: 'Profit', View: ProfitView, hasPeriod: true },
  { value: 'expenses', label: 'Expenses', View: ExpensesView, hasPeriod: true },
  { value: 'money', label: 'Money in and out', View: MoneyBook, hasPeriod: true },
  { value: 'owed', label: 'Customers who owe', View: OwedView },
  { value: 'gst', label: 'GST', View: GstView, hasPeriod: true },
];

const getIds = (orders) => orders.map(({ id }) => id);

async function loadBooks({ from, to }) {
  const [foundOrders, entries, foundUnpaid, supplierEntries, settings, returns] = await Promise.all([
    getOrdersForAccounts(from, to),
    getEntriesBetween(from, to),
    getUnpaidOrders(),
    getSupplierEntries(),
    getSiteSettings(),
    getReturnsBetween(from, to),
  ]);
  const [orders, unpaidOrders, orderPayments, unpaidPayments, invoices, costs] = await Promise.all([
    withReturns(foundOrders),
    withReturns(foundUnpaid),
    getPaymentsOfOrders(getIds(foundOrders)),
    getPaymentsOfOrders(getIds(foundUnpaid)),
    getInvoiceNumbers(getIds(foundOrders)),
    getCostPrices(returns.flatMap(({ lines }) => lines.map(({ variantId }) => variantId)).filter(Boolean)),
  ]);
  return {
    orders, entries, unpaidOrders, returns, costs, orderPayments, unpaidPayments, invoices,
    suppliers: getSuppliers(supplierEntries),
    company: toCompany(settings),
    payTo: toPayTo(settings),
  };
}

/** What the shop earned, what came in and went out, and who still has to pay. Admins only. */
export default function AccountsPage() {
  const [params, setParams] = useSearchParams();
  const { notify, notifyError, ask } = useFeedback();
  const period = usePeriod();
  const { from, to } = period;
  const loader = useCallback(() => (from && to ? loadBooks({ from, to }) : null), [from, to]);
  const { data, loading, error, reload } = useAsyncData(loader);
  const [isAdding, setIsAdding] = useState(false);

  const { value: chosen, View, hasPeriod } = VIEWS.find(({ value }) => value === params.get('show')) ?? VIEWS[0];

  async function handleRemove({ id, what, amount }) {
    const isSure = await ask({
      title: `Remove ${formatMoney(amount)}?`,
      text: `${what}. Only for something written down by mistake: it cannot be brought back.`,
      confirmLabel: 'Remove it',
      danger: true,
    });
    if (!isSure) return;
    try {
      await removeEntry(id);
      notify('Removed from the accounts.');
    } catch (removeError) {
      console.error('Error removing an entry:', removeError);
      notifyError(`It was not removed. ${removeError.message}`);
    }
    await reload();
  }


  return (
    <>
      <PageHeader title="Accounts">
        <Button type="button" onClick={() => setIsAdding(true)}>
          <Plus className="h-5 w-5" aria-hidden="true" /> Add an expense
        </Button>
      </PageHeader>

      <FilterChips
        label="Part of the accounts"
        options={VIEWS}
        value={chosen}
        onChange={(value) => setParams(value === VIEWS[0].value ? {} : { show: value }, { replace: true })}
      />
      {hasPeriod && <PeriodPicker period={period} className="mt-3" />}

      <div className="mt-5">
        {loading && <Loading text="Adding up…" shape="figures" />}
        {!loading && error && <LoadFailed onRetry={reload} />}
        {!loading && !error && !data && <div className={CARD}><Empty title="Choose both dates" /></div>}
        {!loading && !error && data && <View data={data} onRemove={handleRemove} />}
      </div>

      {isAdding && <ExpenseModal onSaved={reload} onClose={() => setIsAdding(false)} />}
    </>
  );
}
