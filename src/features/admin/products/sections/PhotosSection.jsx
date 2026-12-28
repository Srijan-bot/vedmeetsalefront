import { ArrowLeft, ArrowRight, ImagePlus, X } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { INPUT } from '@/features/admin/components/formStyles';
import { createPhoto, createPhotoFromFile } from '@/features/admin/products/productForm';
import { cn } from '@/lib/cn';
import Section, { MoreFields } from './Section';

const ICON_BUTTON =
  'focus-ring flex h-10 w-10 items-center justify-center rounded-lg text-sage-800 hover:bg-sage-100 disabled:text-stone-300 disabled:hover:bg-transparent';

/** Photos in the order customers see them. The first is the main one. */
export default function PhotosSection({ photos, onChange }) {
  const [link, setLink] = useState('');

  function move(index, step) {
    const moved = [...photos];
    [moved[index], moved[index + step]] = [moved[index + step], moved[index]];
    onChange(moved);
  }

  function addLink() {
    onChange([...photos, createPhoto(link.trim())]);
    setLink('');
  }

  return (
    <Section title="Photos" text="The first photo is the one shown in the shop. With three or more, the second can also appear at the top of the home page.">
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map(({ key, url }, index) => (
            <li key={key} className="overflow-hidden rounded-xl border border-sage-200 bg-white">
              <div className="relative flex aspect-[4/5] items-center justify-center bg-sage-100/70">
                <img src={url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover mix-blend-multiply" />
                {index === 0 && (
                  <span className="absolute left-2 top-2 rounded-md bg-sage-800 px-2 py-0.5 text-sm font-medium text-white">Main photo</span>
                )}
              </div>
              <div className="flex items-center justify-between px-1 py-1">
                <div className="flex">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move photo ${index + 1} forward`}
                    className={ICON_BUTTON}
                  >
                    <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === photos.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move photo ${index + 1} back`}
                    className={ICON_BUTTON}
                  >
                    <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(photos.filter((photo) => photo.key !== key))}
                  aria-label={`Remove photo ${index + 1}`}
                  className={ICON_BUTTON}
                >
                  <X className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <label className={cn(buttonClass({ variant: 'outline' }), 'relative cursor-pointer focus-within:ring-2 focus-within:ring-sage-600 focus-within:ring-offset-2')}>
        <ImagePlus className="h-[18px] w-[18px]" aria-hidden="true" /> {photos.length ? 'Add more photos' : 'Choose photos'}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(event) => {
            onChange([...photos, ...[...event.target.files].map(createPhotoFromFile)]);
            // Lets the same file be picked again after it was removed.
            event.target.value = '';
          }}
        />
      </label>

      <MoreFields title="Use a photo that is already online">
        <div className="flex gap-3">
          <input
            type="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            aria-label="Link to a photo"
            placeholder="https://"
            className={INPUT}
          />
          <Button type="button" variant="outline" onClick={addLink} disabled={!/^https?:\/\/\S+$/.test(link.trim())}>Add</Button>
        </div>
      </MoreFields>
    </Section>
  );
}
