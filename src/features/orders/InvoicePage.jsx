import { useCallback } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import Skeleton, { Bone, RowBones } from '@/components/Skeleton';
import Notice from '@/features/storefront/Notice';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getBill } from '@/services/invoices';
import { getReturnBill } from '@/services/returnInvoices';
import Bill from './Bill';
import { PrintButton } from './billParts';
import ReturnBill from './ReturnBill';

/**
 * /invoice/:orderId                         the tax invoice
 * /invoice/:orderId?type=advance&ask=500    an advance bill, asking for ₹500 now
 * /invoice/:orderId?type=return&id=…        the invoice of a return
 */
export default function InvoicePage() {
  const { orderId } = useParams();
  const [params] = useSearchParams();
  const isAdvance = params.get('type') === 'advance';
  const returnId = params.get('type') === 'return' ? params.get('id') : null;
  const loader = useCallback(() => (returnId ? getReturnBill(returnId) : getBill(orderId, { isAdvance })), [orderId, isAdvance, returnId]);
  const { data, error, loading, reload } = useAsyncData(loader);

  if (loading) return <BillSkeleton />;
  if (!data) {
    return (
      <Notice
        as="h1"
        title={error ? 'The bill could not be loaded' : `We couldn't find this ${returnId ? 'return' : 'order'}`}
        text={error ? 'Check your internet connection and try again.' : 'Check the link, or sign in with the account that placed the order.'}
      >
        {error ? <Button type="button" onClick={reload}>Try again</Button> : <Link to="/" className={buttonClass()}>Go to the shop</Link>}
      </Notice>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 print:p-0">
      <div className="mx-auto mb-5 flex max-w-[210mm] justify-end print:hidden"><PrintButton /></div>
      {returnId ? <ReturnBill data={data} /> : <Bill data={data} isAdvance={isAdvance} asked={Number(params.get('ask')) || 0} />}
    </div>
  );
}

function BillSkeleton() {
  return (
    <Skeleton label="Preparing the bill…" className="mx-auto max-w-[210mm] px-4 py-8">
      <div className="mt-16 rounded-lg border border-sage-100 bg-white p-6 sm:p-10">
        <div className="flex justify-between">
          <Bone className="h-10 w-40" />
          <Bone className="h-10 w-32" />
        </div>
        <Bone className="mt-10 w-2/5" />
        <Bone className="mb-8 mt-3 w-3/5" />
        <RowBones count={5} />
      </div>
    </Skeleton>
  );
}
