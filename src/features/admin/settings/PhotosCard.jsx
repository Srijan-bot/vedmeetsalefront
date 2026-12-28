import { useState } from 'react';
import Button from '@/components/Button';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { countOf } from '@/lib/format';
import { shrinkShopPhotos } from './shrinkShopPhotos';

const MB = 1024 * 1024;
const toSize = (bytes) => (bytes < MB ? `${Math.round(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`);

/** Makes the photos that are already in the shop small. New photos are made small when they are added. */
export default function PhotosCard() {
  const { ask, notifyError } = useFeedback();
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);

  async function start() {
    const isSure = await ask({
      title: 'Make the shop photos smaller?',
      text: 'Every product gets a smaller copy of its photos. The old photos are kept. Leave this page open until it is finished.',
      confirmLabel: 'Make them smaller',
    });
    if (!isSure) return;
    setResult(null);
    try {
      setResult(await shrinkShopPhotos(setProgress));
    } catch (error) {
      console.error('Error making the photos smaller:', error);
      notifyError(`Not every photo was changed. Press the button again to carry on. ${error.message}`);
    }
    setProgress(null);
  }

  return (
    <section className={cn(CARD, 'flex flex-col items-start justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-7')}>
      <div>
        <h2 className={CARD_TITLE}>Faster photos</h2>
        <p className="mt-1 max-w-md text-base leading-relaxed text-stone-600">
          Large photos make the shop slow on phones. This gives every product a smaller copy that looks the same.
        </p>
        <p role="status" className="mt-2 text-base font-medium text-sage-900 empty:hidden">
          {progress && `Photo ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`}
          {result && (result.count > 0
            ? `Done. ${countOf(result.count, 'photo')} went from ${toSize(result.before)} to ${toSize(result.after)}.`
            : 'Every photo is small already.')}
        </p>
      </div>
      <Button type="button" variant="outline" onClick={start} disabled={Boolean(progress)} className="shrink-0">
        {progress ? 'Working…' : 'Make photos smaller'}
      </Button>
    </section>
  );
}
