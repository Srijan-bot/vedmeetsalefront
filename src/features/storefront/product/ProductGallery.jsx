import { Leaf } from 'lucide-react';
import { useState } from 'react';
import Photo from '@/components/Photo';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import { getPhotos } from '@/lib/products';

/** One large photo. Thumbnails run down its left side on desktop and under it on phones. */
export default function ProductGallery({ product }) {
  const { all: photos } = getPhotos(product);
  const [selected, setSelected] = useState(0);

  if (photos.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-2xl bg-sage-100/70 text-sage-400">
        <Leaf className="h-16 w-16" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 md:sticky md:top-28 lg:flex-row-reverse lg:gap-4">
      <div className="aspect-[4/5] min-w-0 flex-1 overflow-hidden rounded-2xl bg-sage-100/70">
        <Photo
          isMain
          src={photos[selected]}
          alt={t('{name}, photo {number} of {count}', { name: t(product.name), number: selected + 1, count: photos.length })}
          className="h-full w-full object-contain mix-blend-multiply"
        />
      </div>

      {photos.length > 1 && (
        <ul className="no-scrollbar flex gap-3 overflow-x-auto p-0.5 lg:w-20 lg:shrink-0 lg:flex-col">
          {photos.map((photo, index) => (
            <li key={photo} className="shrink-0">
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={t('Show photo {number}', { number: index + 1 })}
                aria-pressed={index === selected}
                className={cn(
                  'focus-ring block aspect-[4/5] w-16 overflow-hidden rounded-lg border-2 bg-sage-100/70 transition-colors lg:w-full',
                  index === selected ? 'border-sage-800' : 'border-transparent hover:border-sage-300',
                )}
              >
                <Photo src={photo} className="h-full w-full object-cover mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
