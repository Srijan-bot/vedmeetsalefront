import { LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import PageHeader from '@/features/admin/components/PageHeader';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getSiteSettingsToEdit } from '@/services/settings';
import ExtraScreensCard from './ExtraScreensCard';
import OpenClosedCard from './OpenClosedCard';
import PhotosCard from './PhotosCard';
import ShopDetailsForm from './ShopDetailsForm';
import WhatsAppCard from './WhatsAppCard';

export default function SettingsPage() {
  const { data: settings, error, reload } = useAsyncData(getSiteSettingsToEdit);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />
      {!settings && !error && <Loading text="Loading settings…" shape="form" />}
      {error && !settings && <LoadFailed onRetry={reload} />}
      {settings && (
        <div className="space-y-6">
          <ShopDetailsForm settings={settings} />
          <WhatsAppCard />
          <PhotosCard />
          <OpenClosedCard initiallyClosed={settings.maintenance_mode === 'true'} />
          <ExtraScreensCard />
        </div>
      )}
    </div>
  );
}