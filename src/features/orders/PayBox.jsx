import { useMemo } from 'react';
import { formatAmount } from '@/lib/format';
import { getUpiLink, makeQr } from '@/lib/qr';

/** How to pay what is still due: a code for any UPI app, the UPI address, and the bank details from Settings. */
export default function PayBox({ payTo, name, amount, note }) {
  const { upiId, bank } = payTo;
  const code = useMemo(() => {
    const link = getUpiLink({ upiId, name, amount, note });
    return link && makeQr(link);
  }, [upiId, name, amount, note]);
  if (!upiId && !bank) return null;

  return (
    <section className="flex flex-wrap items-center gap-5 rounded-xl border border-sage-200 p-4 print:break-inside-avoid">
      {code && <QrCode code={code} />}
      <div className="min-w-0">
        {upiId && (
          <>
            <p className="font-semibold text-sage-900">{code ? `Scan to pay ${formatAmount(amount)}` : 'Pay by UPI'}</p>
            <p className="break-all">{upiId}</p>
          </>
        )}
        {bank && <p className="mt-2 whitespace-pre-line first:mt-0"><span className="font-semibold text-sage-900">Bank transfer</span>{`\n${bank}`}</p>}
      </div>
    </section>
  );
}

/** The white edge belongs to the code: without it phones do not find it. */
function QrCode({ code }) {
  const size = code.length + 8;
  const path = code.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="UPI code to scan" shapeRendering="crispEdges" className="h-36 w-36 shrink-0">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
