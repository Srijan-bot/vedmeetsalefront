import { CheckCircle, ChevronRight, Clock, XCircle } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLES } from '@/config/roles';
import { CARD } from '@/features/admin/components/formStyles';
import { useAuth } from '@/features/auth/authContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { formatDate, shortId } from '@/lib/format';
import { getPrescriptions } from '@/services/prescriptions';

const FILTERS = [
  { value: 'all', label: 'All', activeClass: 'bg-sage-100 text-sage-900' },
  { value: 'pending', label: 'Pending', activeClass: 'bg-saffron-100 text-saffron-800' },
  { value: 'referred', label: 'Referred', activeClass: 'bg-sage-100 text-sage-800' },
];

const STATUSES = {
  pending: { label: 'Pending', icon: Clock, className: 'bg-saffron-100 text-saffron-800' },
  referred: { label: 'Referred', icon: CheckCircle, className: 'bg-sage-100 text-sage-800' },
  rejected: { label: 'Rejected', icon: XCircle, className: 'bg-red-100 text-red-800' },
};

export default function PrescriptionsPage() {
  const { profile } = useAuth();
  const [filter, setFilter] = useState('all');
  const loader = useCallback(() => getPrescriptions(filter), [filter]);
  const { data: prescriptions, loading } = useAsyncData(loader, []);

  const showReferrer = profile?.role === ROLES.ADMIN;
  const columns = ['ID', 'User', 'Date', 'Status', ...(showReferrer ? ['Referred By'] : [])];
  const message = loading ? 'Loading...' : prescriptions.length === 0 && 'No prescriptions found';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none">Prescription Inbox</h1>

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filter by status"
          className="md:hidden w-32 pl-3 pr-8 py-2 text-[15px] border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-saffron-500 bg-white"
        >
          {FILTERS.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <div className="hidden md:flex items-center gap-2 bg-white p-1 rounded-lg border border-sage-200">
          {FILTERS.map(({ value, label, activeClass }) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={cn(
                'px-3 py-1.5 rounded-md text-[15px] font-medium transition-colors',
                filter === value ? activeClass : 'text-stone-600 hover:text-sage-900',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={cn(CARD, 'overflow-x-auto')}>
        <table className="w-full text-left">
          <thead className="bg-sage-50 border-b border-sage-200">
            <tr>
              {columns.map((column) => (
                <th key={column} className="px-6 py-4 font-semibold text-sage-700 text-[15px]">{column}</th>
              ))}
              <th className="px-6 py-4 font-semibold text-sage-700 text-[15px] text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sage-200">
            {message ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-6 py-8 text-center text-stone-600">{message}</td>
              </tr>
            ) : (
              prescriptions.map((item) => (
                <PrescriptionRow key={item.id} prescription={item} showReferrer={showReferrer} />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PrescriptionRow({ prescription, showReferrer }) {
  const { id, user, referrer, created_at: createdAt, has_new_query: hasNewQuery } = prescription;
  const status = STATUSES[prescription.status];

  return (
    <tr className={cn('hover:bg-sage-50/50 transition-colors', hasNewQuery && 'bg-saffron-100')}>
      <td className="px-6 py-4 text-[15px] text-stone-600">
        <div className="flex items-center gap-2">
          #{shortId(id)}
          {hasNewQuery && (
            <span className="flex h-2 w-2 relative" title="New question">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-saffron-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-saffron-500" />
            </span>
          )}
        </div>
      </td>
      <td className="px-6 py-4 text-[15px] text-sage-900">
        <div className="font-medium">{user?.full_name || 'Unknown User'}</div>
        {user?.email && <div className="text-[15px] text-stone-600">{user.email}</div>}
      </td>
      <td className="px-6 py-4 text-[15px] text-stone-600">{formatDate(createdAt)}</td>
      <td className="px-6 py-4">
        {status && (
          <span
            className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-[15px] font-medium', status.className)}
          >
            <status.icon className="w-3 h-3 mr-1" /> {status.label}
          </span>
        )}
      </td>
      {showReferrer && (
        <td className="px-6 py-4 text-[15px] text-stone-600">
          {referrer ? (
            <span className="font-medium text-sage-900">{referrer.full_name || referrer.email}</span>
          ) : (
            <span className="text-stone-600">-</span>
          )}
        </td>
      )}
      <td className="px-6 py-4 text-right">
        <Link
          to={`/admin/prescriptions/${id}`}
          className="text-saffron-600 hover:text-saffron-700 font-medium text-[15px] inline-flex items-center"
        >
          Review <ChevronRight className="w-4 h-4 ml-1" />
        </Link>
      </td>
    </tr>
  );
}
