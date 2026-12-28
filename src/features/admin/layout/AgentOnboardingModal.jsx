import { useState } from 'react';
import Button from '@/components/Button';
import { ROLES } from '@/config/roles';
import { ERROR_BOX } from '@/features/admin/components/formStyles';
import { useAuth } from '@/features/auth/authContext';

const PHONE_DIGITS = 10;

/** Covers the admin until an agent has given a name and a phone number. */
export default function AgentOnboardingModal() {
  const { profile, saveProfile } = useAuth();
  const isIncomplete = profile?.role === ROLES.AGENT && (!profile.agent_name || !profile.contact_no);
  return isIncomplete ? <OnboardingForm profile={profile} onSave={saveProfile} /> : null;
}

function OnboardingForm({ profile, onSave }) {
  const [name, setName] = useState(profile.agent_name || '');
  const [phone, setPhone] = useState(profile.contact_no || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      // The form goes away by itself once the saved profile is complete.
      await onSave({ agent_name: name, contact_no: phone });
    } catch (saveError) {
      console.error('Error updating profile:', saveError);
      setError('Your details could not be saved. Please try again.');
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-cream">
      <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
        <h1 id="onboarding-title" className="text-[2.75rem] font-semibold leading-none sm:text-5xl sm:leading-none">Welcome to the team</h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600">
          Tell us your name and number once, and you can start. Your employee code is made from them.
        </p>
        <form onSubmit={handleSubmit} className="mt-7 space-y-5 rounded-2xl border border-sage-200 bg-white p-5 sm:p-7">
          {error && <p role="alert" className={ERROR_BOX}>{error}</p>}
          <div>
            <label htmlFor="agent-name" className="field-label">Your full name</label>
            <input id="agent-name" type="text" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="agent-phone" className="field-label">Mobile number</label>
            <input
              id="agent-phone"
              type="tel"
              autoComplete="tel-national"
              required
              pattern={`[0-9]{${PHONE_DIGITS}}`}
              title="Enter the 10 digits of your mobile number"
              placeholder="10 digits"
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, PHONE_DIGITS))}
              className="field"
            />
          </div>
          <Button type="submit" size="lg" disabled={saving} className="w-full">{saving ? 'Saving…' : 'Save and continue'}</Button>
        </form>
      </div>
    </div>
  );
}
