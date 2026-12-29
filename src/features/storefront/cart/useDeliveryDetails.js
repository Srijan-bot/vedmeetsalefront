import { useEffect } from 'react';
import { useAuth } from '@/features/auth/authContext';
import { useForm } from '@/hooks/useForm';
import { getAddresses } from '@/services/addresses';
import { fillFromAccount, keepDraft, readDetails } from './deliveryDetails';

async function getMainAddress(userId) {
  try {
    const [address] = await getAddresses(userId);
    return address;
  } catch (error) {
    // The form can still be filled in by hand.
    console.error('Error loading addresses:', error);
    return undefined;
  }
}

/** The delivery form: starts with what this browser remembers, and what a signed-in customer saved. */
export function useDeliveryDetails() {
  const { user, profile } = useAuth();
  const form = useForm(readDetails);
  const { values, change } = form;
  const userId = user?.id;

  useEffect(() => keepDraft(values), [values]);

  useEffect(() => {
    if (!userId) return undefined;
    let isCurrent = true;
    getMainAddress(userId).then((address) => {
      if (isCurrent) change((current) => fillFromAccount(current, profile, address));
    });
    return () => {
      isCurrent = false;
    };
  }, [userId, profile, change]);

  return form;
}
