import { useState } from 'react';
import Button from '@/components/Button';
import { InputField } from '@/features/admin/components/fields';
import { CARD, CARD_TITLE, ERROR_BOX, NOTE_BOX } from '@/features/admin/components/formStyles';
import Switch from '@/features/admin/components/Switch';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { askServer } from '@/services/whatsapp';

const isReady = (state) => state.missing?.length === 0 && !state.problem;

/** The main switch, and whether the WhatsApp server and the number are ready. */
export default function ConnectionCard({ isOn, isInstalled, onChange }) {
  const { notify, notifyError } = useFeedback();
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(null);

  /** Runs an action of the server that answers with the state of the connection. */
  async function ask(action, details) {
    setBusy(action);
    let found = null;
    try {
      found = await askServer(action, details);
      setState(found);
    } catch (error) {
      console.error('Error checking the WhatsApp connection:', error);
      setState({ missing: [], problem: error.message });
    }
    setBusy(null);
    return found;
  }

  async function handleSwitch(wantsOn) {
    if (wantsOn) {
      const found = await ask('check');
      if (!found || !isReady(found)) {
        notifyError('WhatsApp is not connected yet, so it stays off. See below what is missing.');
        return;
      }
    }
    setBusy('switch');
    if (await onChange(wantsOn)) notify(wantsOn ? 'WhatsApp orders are on.' : 'WhatsApp orders are off.');
    setBusy(null);
  }

  async function handleConnect(details) {
    const found = await ask('connect', details);
    if (found && isReady(found)) notify('Connected. Messages to this number now reach the website.');
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Connection</h2>
      <div className="mt-2 border-b border-sage-200">
        <Switch
          label="Take orders on WhatsApp"
          text="Off: messages are not answered or sent by the website, and the shop works as before."
          checked={isOn}
          disabled={busy !== null || !isInstalled}
          onChange={handleSwitch}
        />
      </div>
      {state && <State state={state} busy={busy} onConnect={handleConnect} />}
      <Button type="button" variant="outline" className="mt-5" disabled={busy !== null || !isInstalled} onClick={() => ask('check')}>
        {busy === 'check' ? 'Checking…' : 'Check the connection'}
      </Button>
    </section>
  );
}

function State({ state: { missing = [], number, problem }, busy, onConnect }) {
  if (missing.length > 0) {
    return (
      <div className={cn(NOTE_BOX, 'mt-5')}>
        <p>The server runs, but these secrets are missing in Supabase, under Edge Functions, Secrets:</p>
        <ul className="mt-1 list-disc pl-5">{missing.map((name) => <li key={name}><code>{name}</code></li>)}</ul>
      </div>
    );
  }
  if (problem) return <p role="alert" className={cn(ERROR_BOX, 'mt-5')}>{problem}</p>;
  if (!number) return null;
  return (
    <div className="mt-5">
      <p className="text-base text-sage-900">Connected to {[number.phone, number.name].filter(Boolean).join(', ') || 'your number'}.</p>
      {number.isOnApp && <p className="mt-1 text-[15px] text-stone-600">You also use this number in the WhatsApp Business app.</p>}
      <ConnectForm needsPin={!number.isRegistered && !number.isOnApp} busy={busy} onConnect={onConnect} />
    </div>
  );
}

function ConnectForm({ needsPin, busy, onConnect }) {
  const { values, field } = useForm({ pin: '' });

  function handleSubmit(event) {
    event.preventDefault();
    onConnect(needsPin ? { pin: values.pin.trim() } : {});
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4">
      {needsPin && (
        <InputField
          {...field('pin')}
          label="Choose a PIN with 6 digits"
          hint="Meta asks for it when this number is connected again. Write it down. If the number already has a PIN, enter that one."
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          inputClassName="max-w-40"
        />
      )}
      <Button type="submit" disabled={busy !== null}>{busy === 'connect' ? 'Connecting…' : 'Receive messages from this number'}</Button>
      {!needsPin && <p className="text-[15px] text-stone-600">Press this once after you set up the server. Pressing it again does no harm.</p>}
    </form>
  );
}
