import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { NOTE_BOX } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { shortId } from '@/lib/format';
import { describeRequestLines } from '@/lib/whatsappRequests';
import { getRequest } from '@/services/whatsapp';
import FilesCard from '../whatsapp/FilesCard';

/** Above a sale that comes from a WhatsApp order: what the customer asked for, and the prescription. */
export default function SaleRequest({ requestId }) {
  const loader = useCallback(() => getRequest(requestId), [requestId]);
  const { data: request } = useAsyncData(loader);
  if (!request) return null;

  const missing = request.lines.filter(({ variantId }) => !variantId);
  return (
    <>
      <div className={NOTE_BOX}>
        <p>
          From WhatsApp order <Link to={`/admin/orders/request/${request.id}`} className="font-medium underline underline-offset-4">#{shortId(request.id)}</Link>
          {request.lines.length > 0 && `: ${describeRequestLines(request.lines)}.`}
        </p>
        {missing.length > 0 && <p className="mt-1 font-semibold">Choose this yourself, it was not found among your products: {describeRequestLines(missing)}.</p>}
      </div>
      <FilesCard requestId={request.id} files={request.files} />
    </>
  );
}
