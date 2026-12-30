import { Printer } from 'lucide-react';
import logo from '@/assets/logo-full.svg';
import Button from '@/components/Button';
import { cn } from '@/lib/cn';
import { withoutPhone } from '@/lib/contactLine';
import { formatAmount } from '@/lib/format';
import { SHEET_HEADING } from './billStyles';

/** What invoices, return invoices and purchase invoices share. */

const PRINT_STYLES = `
  @page { size: A4 portrait; margin: 12mm; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; background: #fff; } }
`;

export function PrintButton(props) {
  return (
    <Button type="button" onClick={() => window.print()} {...props}>
      <Printer className="h-[18px] w-[18px]" aria-hidden="true" /> Print or save as PDF
    </Button>
  );
}

/** The sheet of paper, with the shop at the top left. `children` come below the header, `details` are its HeaderLines. */
export function Sheet({ title, subtitle, company, details, children }) {
  return (
    <div className="always-light mx-auto max-w-[210mm] rounded-2xl border border-sage-200 bg-white p-6 text-[15px] leading-normal text-stone-700 sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:text-[12px]">
      <style>{PRINT_STYLES}</style>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-sage-800 pb-6 print:pb-4">
        <div>
          <img src={logo} alt="Vedmeet" className="h-10 w-auto" />
          <p className="mt-4 font-semibold text-sage-900 print:mt-3">{company.name}</p>
          <p>{company.address1}</p>
          <p>{company.address2}</p>
          <p>{withoutPhone(company.contact)}</p>
          {company.gstin && <p>GSTIN: {company.gstin}</p>}
        </div>
        <div className="sm:text-right print:text-right">
          <h1 className="text-4xl font-semibold leading-none">{title}</h1>
          {subtitle && <p className="mt-1.5">{subtitle}</p>}
          <dl className="mt-4 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 sm:justify-end print:mt-3 print:justify-end">{details}</dl>
        </div>
      </header>
      {children}
    </div>
  );
}

export function HeaderLine({ label, children }) {
  return (
    <>
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-medium text-sage-900">{children}</dd>
    </>
  );
}

/** Name and address of the other side. Empty lines are left out. */
export function Party({ heading, name, lines, gstin }) {
  return (
    <section className="py-6 print:py-4">
      <h2 className={SHEET_HEADING}>{heading}</h2>
      <p className="mt-1 text-[17px] font-semibold text-sage-900 print:text-[14px]">{name}</p>
      {lines.filter(Boolean).map((line) => <p key={line}>{line}</p>)}
      {gstin && <p>GSTIN: {gstin}</p>}
    </section>
  );
}

export function TotalLine({ label, amount, className }) {
  return (
    <div className={cn('flex justify-between gap-6', className)}>
      <dt>{label}</dt>
      <dd className="shrink-0 tabular-nums">{amount < 0 ? `−${formatAmount(-amount)}` : formatAmount(amount)}</dd>
    </div>
  );
}

export function SheetFooter({ company, children }) {
  return (
    <footer className="mt-10 flex flex-wrap items-end justify-between gap-8 border-t border-sage-200 pt-5 print:mt-6 print:break-inside-avoid print:pt-3">
      <div className="max-w-md">
        {children}
        <p className="mt-2">Made by computer. E. &amp; O.E.</p>
      </div>
      <div className="pt-12 text-center">
        <p className="border-t border-stone-400 px-6 pt-1">For {company.name}</p>
      </div>
    </footer>
  );
}
