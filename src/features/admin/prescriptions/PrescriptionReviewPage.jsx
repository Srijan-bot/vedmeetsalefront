import { ArrowLeft, Check, ZoomIn } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { ROLES } from '@/config/roles';
import { useAuth } from '@/features/auth/authContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import {
  addPrescriptionQuery,
  getPrescription,
  markPrescriptionSeen,
  referPrescription,
} from '@/services/prescriptions';
import { getVariants } from '@/services/variants';
import Discussion from './Discussion';
import MedicinePicker from './MedicinePicker';

const STATUS_COLORS = { pending: 'bg-saffron-100 text-saffron-800', referred: 'bg-sage-100 text-sage-800' };

/** Turns a saved prescription item into an editable line. */
async function toMedicine(item) {
  const variants = await getVariants(item.medicine_id);
  return {
    medicine_id: item.medicine_id,
    product: item.product,
    variant_id: item.variant_id || variants[0]?.id || null,
    quantity: item.quantity || 1,
    is_alternative: item.is_alternative,
    doctor_note: item.doctor_note || '',
    variants,
  };
}

async function loadReview(id) {
  const details = await getPrescription(id);
  const medicines = await Promise.all(details.items.map(toMedicine));
  if (details.has_new_query) await markPrescriptionSeen(id);
  return { details, medicines };
}

export default function PrescriptionReviewPage() {
  const { id } = useParams();
  const loader = useCallback(() => loadReview(id), [id]);
  const { data, loading } = useAsyncData(loader);

  if (loading) return <div className="p-12 text-center">Loading...</div>;
  if (!data) return <div className="p-12 text-center text-stone-600">Could not load this prescription.</div>;
  return <PrescriptionReview key={id} initialDetails={data.details} initialMedicines={data.medicines} />;
}

function PrescriptionReview({ initialDetails, initialMedicines }) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [details, setDetails] = useState(initialDetails);
  const [medicines, setMedicines] = useState(initialMedicines);
  const [saving, setSaving] = useState(false);
  const { id, status, referrer } = details;
  const closeReview = () => navigate('/admin/prescriptions');

  async function handleReply(message) {
    await addPrescriptionQuery(id, message, user.id);
    setDetails(await getPrescription(id));
  }

  async function handleRefer() {
    const isEmpty = medicines.length === 0;
    if (isEmpty && !window.confirm('Are you sure you want to refer without any medicines? This might confuse the user.')) {
      return;
    }
    if (medicines.some((medicine) => medicine.variants.length > 0 && !medicine.variant_id)) {
      alert('Please select a variant for all products that have variants.');
      return;
    }

    setSaving(true);
    try {
      await referPrescription(id, medicines, user.id);
      alert('Prescription referred successfully!');
      closeReview();
    } catch (error) {
      console.error('Error referring prescription:', error);
      alert('Failed to refer prescription');
      setSaving(false);
    }
  }

  return (
    <div className="container mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={closeReview}
          className="flex items-center text-stone-600 hover:text-sage-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Inbox
        </button>
        <div className="flex items-center gap-3">
          {referrer && profile?.role === ROLES.ADMIN && (
            <span className="text-[15px] text-stone-600 mr-2">
              Referred by: <b className="text-sage-900">{referrer.full_name || referrer.email}</b>
            </span>
          )}
          <span
            className={cn(
              'px-3 py-1 rounded-full text-[15px] font-bold',
              STATUS_COLORS[status] ?? 'bg-red-100 text-red-800',
            )}
          >
            {status}
          </span>
          {status !== 'referred' && (
            <Button type="button" onClick={handleRefer} disabled={saving}>
              {saving ? 'Processing...' : 'Complete Referral'} <Check className="w-4 h-4 ml-2" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:h-[calc(100vh-140px)]">
        <div className="flex flex-col gap-4 h-full min-h-0">
          <PrescriptionImage src={details.signedImageUrl} />
          <Discussion queries={details.queries} userId={user.id} onReply={handleReply} />
        </div>
        <MedicinePicker medicines={medicines} onChange={setMedicines} />
      </div>
    </div>
  );
}

function PrescriptionImage({ src }) {
  const [isZoomed, setIsZoomed] = useState(false);
  const toggleZoom = () => setIsZoomed(!isZoomed);

  return (
    <div className="bg-stone-900 rounded-2xl overflow-hidden relative flex items-center justify-center group flex-1 min-h-[240px]">
      {src ? (
        <>
          <img
            src={src}
            alt="Prescription"
            onClick={toggleZoom}
            className={cn(
              'transition-transform duration-200 max-h-full max-w-full object-contain',
              isZoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in',
            )}
          />
          <button
            type="button"
            onClick={toggleZoom}
            aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
            className="absolute bottom-4 right-4 bg-black/50 text-white p-2 rounded-lg backdrop-blur-sm opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
        </>
      ) : (
        <span className="text-stone-600">Image unavailable</span>
      )}
    </div>
  );
}
