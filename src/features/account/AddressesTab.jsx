import { lazy, Suspense, useCallback, useState } from 'react';
import Button from '@/components/Button';
import Skeleton, { Bone } from '@/components/Skeleton';
import { useAuth } from '@/features/auth/authContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { addAddress, deleteAddress, getAddresses, setDefaultAddress } from '@/services/addresses';
import AddressForm from './AddressForm';

// The map library is large, so it loads only when someone adds an address.
const LocationPicker = lazy(() => import('@/components/LocationPicker'));

/** Adding an address: pick a place on the map, then confirm the details. */
export default function AddressesTab() {
  const { user } = useAuth();
  const loader = useCallback(() => getAddresses(user.id), [user.id]);
  const { data: addresses, loading, reload, setData: setAddresses } = useAsyncData(loader, []);
  const [step, setStep] = useState('list'); // list | map | details
  const [place, setPlace] = useState(null);

  async function handleSave(details) {
    try {
      await addAddress({ ...details, user_id: user.id, is_default: addresses.length === 0 });
      await reload();
      setStep('list');
    } catch (error) {
      console.error('Error saving address:', error);
      alert(t('We could not save the address. Try again.'));
    }
  }

  async function handleDelete(id) {
    if (!confirm(t('Are you sure you want to delete this address?'))) return;
    try {
      await deleteAddress(id);
      setAddresses((current) => current.filter((address) => address.id !== id));
    } catch (error) {
      console.error('Error deleting address:', error);
      alert(t('We could not delete the address. Try again.'));
    }
  }

  async function handleSetDefault(id) {
    setAddresses((current) => current.map((address) => ({ ...address, is_default: address.id === id })));
    try {
      await setDefaultAddress(id);
    } catch (error) {
      console.error('Error setting default:', error);
      alert(t('We could not change the default address. Try again.'));
    }
    await reload();
  }

  if (step === 'map') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Suspense fallback={<Skeleton label={t('Loading the map…')} className="w-full"><Bone className="h-[400px] rounded-2xl" /></Skeleton>}>
          <LocationPicker
            onSelectAddress={(selected) => {
              setPlace(selected);
              setStep('details');
            }}
            onCancel={() => setStep('list')}
          />
        </Suspense>
      </div>
    );
  }

  if (step === 'details') {
    return (
      <AddressForm place={place} onSave={handleSave} onBack={() => setStep('map')} onCancel={() => setStep('list')} />
    );
  }

  if (loading) {
    return (
      <Skeleton label={t('Loading your addresses…')}>
        <Bone className="h-8 w-40" />
        <Bone className="mt-6 h-40 rounded-2xl bg-sage-100/70" />
      </Skeleton>
    );
  }

  if (addresses.length === 0) {
    return (
      <div className="rounded-2xl border border-sage-200 bg-white p-5 sm:p-8">
        <h2 className="text-[1.75rem] font-semibold leading-tight">{t('No saved addresses')}</h2>
        <p className="mb-6 mt-2 text-base text-stone-600">{t('Add one now, so you have it ready for your next order.')}</p>
        <Button onClick={() => setStep('map')}>{t('Add an address')}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[1.75rem] font-semibold leading-tight">{t('Addresses')}</h2>
        <Button onClick={() => setStep('map')}>{t('Add an address')}</Button>
      </div>
      <div className="grid gap-4">
        {addresses.map((address) => (
          <AddressCard
            key={address.id}
            address={address}
            onDelete={() => handleDelete(address.id)}
            onSetDefault={() => handleSetDefault(address.id)}
          />
        ))}
      </div>
    </div>
  );
}

function AddressCard({ address, onDelete, onSetDefault }) {
  return (
    <div
      className={cn(
        'rounded-2xl border bg-white p-5 sm:p-6',
        address.is_default ? 'border-sage-700 ring-1 ring-sage-700' : 'border-sage-200',
      )}
    >
      <p className="flex flex-wrap items-center gap-2.5 text-lg font-semibold text-sage-900">
        {address.label ? t(address.label) : t('Address')}
        {address.is_default && (
          <span className="rounded-md bg-saffron-200 px-2 py-0.5 text-sm font-medium text-sage-900">{t('Default')}</span>
        )}
      </p>
      <p className="mt-1.5 max-w-lg text-base leading-relaxed text-stone-700">{address.full_address}</p>
      <p className="mt-0.5 text-[15px] text-stone-600">
        {address.city}, {address.state} {address.zip_code}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {!address.is_default && (
          <Button variant="outline" size="sm" onClick={onSetDefault}>{t('Make default')}</Button>
        )}
        <Button variant="ghost" size="sm" onClick={onDelete} className="text-red-700 hover:bg-red-50">{t('Delete')}</Button>
      </div>
    </div>
  );
}
