import { useRef } from 'react';
import { NOTE_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { changeWhatsAppSettings, getWhatsAppSettings } from '@/services/whatsapp';
import AnswersCard from './AnswersCard';
import ConnectionCard from './ConnectionCard';
import MessagesCard from './MessagesCard';
import QuestionsCard from './QuestionsCard';
import TemplatesCard from './TemplatesCard';

/** Taking orders on WhatsApp: the connection, what customers are asked, and what they are told. */
export default function WhatsAppSettingsPage() {
  const { data: settings, error, reload, setData } = useAsyncData(getWhatsAppSettings);

  return (
    <div className="max-w-3xl">
      <PageHeader title="WhatsApp" text="Orders that arrive on WhatsApp, in your list of orders." back={{ to: '/admin/settings', label: 'Settings' }} />
      {!settings && !error && <Loading text="Loading settings…" shape="form" />}
      {error && !settings && <LoadFailed onRetry={reload} />}
      {settings && <Cards settings={settings} onSaved={setData} />}
    </div>
  );
}

function Cards({ settings, onSaved }) {
  const { notifyError } = useFeedback();
  const lastSave = useRef(Promise.resolve());

  async function saveNow(changes) {
    try {
      onSaved(await changeWhatsAppSettings(changes));
      return true;
    } catch (error) {
      console.error('Error saving the WhatsApp settings:', error);
      notifyError(`That was not saved. ${error.message}`);
      return false;
    }
  }

  /** Saves some of the settings and keeps the rest, one save after the other. Returns whether it worked. */
  function save(changes) {
    lastSave.current = lastSave.current.then(() => saveNow(changes));
    return lastSave.current;
  }

  return (
    <div className="space-y-6">
      {!settings.isInstalled && (
        <p className={NOTE_BOX}>
          This is not set up yet. The steps are in the file docs/WHATSAPP.md of the website: add the tables, deploy the server, and connect your number. Until then nothing changes in the shop.
        </p>
      )}
      <ConnectionCard isOn={settings.isOn} isInstalled={settings.isInstalled} onChange={(isOn) => save({ isOn })} />
      <AnswersCard settings={settings} onSave={save} />
      <QuestionsCard questions={settings.questions} onSave={(questions) => save({ questions })} />
      <MessagesCard messages={settings.messages} onSave={(messages) => save({ messages })} />
      {settings.isInstalled && <TemplatesCard />}
    </div>
  );
}
