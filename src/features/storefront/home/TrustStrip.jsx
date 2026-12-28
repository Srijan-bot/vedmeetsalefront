import { Phone, ShieldCheck, Truck } from 'lucide-react';
import { getCallOrderUrl, getPhoneLabel } from '@/config/contact';

/** The three things people ask before ordering medicine from a new shop. */
export default function TrustStrip() {
  return (
    <section aria-label="Why order from us" className="border-b border-sage-200">
      <ul className="page-width flex flex-col gap-x-8 gap-y-3 py-5 text-[15px] text-stone-700 md:flex-row md:justify-between md:py-6">
        <Fact icon={ShieldCheck}>100% authentic, sourced directly from brands</Fact>
        <Fact icon={Truck}>Fast delivery across India</Fact>
        <Fact icon={Phone}>
          Prefer to talk?{' '}
          <a href={getCallOrderUrl()} className="font-semibold text-sage-900 underline decoration-sage-400 underline-offset-4 hover:decoration-sage-900">
            Call {getPhoneLabel()}
          </a>
        </Fact>
      </ul>
    </section>
  );
}

function Fact({ icon: Icon, children }) {
  return (
    <li className="flex items-center gap-3">
      <Icon className="h-5 w-5 shrink-0 text-sage-600" strokeWidth={1.75} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}
