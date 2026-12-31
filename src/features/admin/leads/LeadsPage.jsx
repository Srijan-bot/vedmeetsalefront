import { Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import SearchBox from '@/components/SearchBox';
import { getCustomerChatUrl } from '@/config/contact';
import FilterChips from '@/features/admin/components/FilterChips';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { Empty, LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { formatWhen } from '@/lib/format';
import { toWhatsAppNumber } from '@/lib/orders';
import { getLeads, updateLeadStatus } from '@/services/leads';
import { FILTERS, matchesSearch, OUTCOMES } from './leads';

/** People who asked to be called: call them, then say what came of it. */
export default function LeadsPage() {
  const { data: leads, loading, error, reload, setData: setLeads } = useAsyncData(getLeads, []);
  const { notifyError } = useFeedback();
  const navigate = useNavigate();
  const [show, setShow] = useState(FILTERS[0].value);
  const [search, setSearch] = useState('');

  const filter = FILTERS.find(({ value }) => value === show);
  const shown = leads.filter((lead) => (search.trim() ? matchesSearch(lead, search) : filter.test(lead)));

  async function setOutcome(lead, status) {
    setLeads((current) => current.map((item) => (item.id === lead.id ? { ...item, status } : item)));
    try {
      await updateLeadStatus(lead.id, status);
    } catch (saveError) {
      console.error('Error updating the call request:', saveError);
      notifyError('That could not be saved. Check your internet connection and try again.');
      reload();
    }
  }

  const recordSale = ({ id, name, phone }) =>
    navigate('/admin/orders/new', { state: { customer: { name: name?.trim() ?? '', phone: phone ?? '', leadId: id, source: 'phone' } } });

  return (
    <>
      <PageHeader title="Call requests" text="People who left their number and asked to be called." />

      {loading && <Loading text="Loading call requests…" />}
      {!loading && error && <LoadFailed onRetry={reload} />}
      {!loading && !error && (
        <>
          <SearchBox value={search} onChange={setSearch} label="Search call requests" placeholder="Name or phone" className="max-w-xl" />
          <FilterChips
            label="Show call requests"
            className="my-4"
            options={FILTERS.map(({ value, label, test, isWork }) => ({ value, label, count: isWork ? leads.filter(test).length : 0 }))}
            value={search.trim() ? null : show}
            onChange={(value) => {
              setSearch('');
              setShow(value);
            }}
          />
          <div className={cn(CARD, 'overflow-hidden')}>
            <ul className="divide-y divide-sage-200">
              {shown.map((lead) => (
                <LeadRow key={lead.id} lead={lead} onOutcome={(status) => setOutcome(lead, status)} onSale={() => recordSale(lead)} />
              ))}
            </ul>
            {shown.length === 0 && (
              <Empty
                title={search.trim() ? `Nothing found for “${search.trim()}”` : filter.empty}
                text={leads.length === 0 ? 'The form for this is on the older website. This website sends people straight to WhatsApp instead.' : undefined}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

function LeadRow({ lead, onOutcome, onSale }) {
  const name = lead.name?.trim() || 'No name';
  const number = toWhatsAppNumber(lead.phone);
  const greeting = `Namaste ${lead.name?.trim() ?? ''}`.trim();

  return (
    <li className="flex flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="truncate text-[17px] font-semibold text-sage-900">{name}</p>
        <p className="mt-0.5 text-[15px] tabular-nums text-stone-600">
          {[lead.phone, lead.created_at && formatWhen(lead.created_at)].filter(Boolean).join(', ')}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {lead.phone && (
          <a href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`} className={buttonClass({ variant: 'outline' })} aria-label={`Call ${name}`}>
            <Phone className="h-[18px] w-[18px]" aria-hidden="true" /> Call
          </a>
        )}
        {number && (
          <a
            href={getCustomerChatUrl(number, `${greeting}, this is Vedmeet Ayurveda. You asked us to contact you.`)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: 'whatsapp' })}
            aria-label={`WhatsApp ${name}`}
          >
            <WhatsAppIcon className="h-[18px] w-[18px]" /> WhatsApp
          </a>
        )}
        <Button type="button" onClick={onSale}>
          <Plus className="h-[18px] w-[18px]" aria-hidden="true" /> Record a sale
        </Button>
        <select
          value={OUTCOMES.some(({ value }) => value === lead.status) ? lead.status : ''}
          onChange={(event) => onOutcome(event.target.value)}
          aria-label={`What came of the call to ${name}`}
          className="field h-11 min-h-0 w-auto py-0 pl-3 pr-8 text-[15px]"
        >
          <option value="" disabled>Not called yet</option>
          {OUTCOMES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
    </li>
  );
}
