import { ImagePlus } from 'lucide-react';
import { useId, useMemo } from 'react';
import { buttonClass } from '@/components/buttonStyles';
import { HINT, INPUT, LABEL } from '@/features/admin/components/formStyles';
import ImagePreview from '@/features/admin/components/ImagePreview';
import { cn } from '@/lib/cn';

/**
 * One photo: a file picked from this device, or a link to one that is online.
 * `value` is { url, file }. The file is uploaded by whoever saves the form.
 */
export default function PhotoField({ label, hint, value, onChange, className, previewClassName }) {
  const id = useId();
  const picked = useMemo(() => value.file && URL.createObjectURL(value.file), [value.file]);
  const source = picked || value.url;

  return (
    <div className={className}>
      <span className={LABEL}>{label}</span>
      <div className="flex flex-wrap items-center gap-4">
        <ImagePreview src={source} className={cn('h-20 w-20 rounded-xl border border-sage-200 bg-white object-contain', previewClassName)} />
        <label htmlFor={id} className={cn(buttonClass({ variant: 'outline' }), 'relative cursor-pointer focus-within:ring-2 focus-within:ring-sage-600 focus-within:ring-offset-2')}>
          <ImagePlus className="h-[18px] w-[18px]" aria-hidden="true" />
          {source ? 'Choose another photo' : 'Choose a photo'}
          <input
            id={id}
            type="file"
            accept="image/*"
            aria-label={`Choose a photo for ${label.toLowerCase()}`}
            className="sr-only"
            onChange={(event) => {
              const [file] = event.target.files;
              if (file) onChange({ url: value.url, file });
              // Lets the same file be picked again after it was removed.
              event.target.value = '';
            }}
          />
        </label>
        {source && (
          <button
            type="button"
            onClick={() => onChange({ url: '', file: null })}
            className="focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900"
          >
            Remove
          </button>
        )}
      </div>
      {!value.file && (
        <input
          type="url"
          value={value.url}
          onChange={(event) => onChange({ url: event.target.value, file: null })}
          aria-label={`Link to ${label.toLowerCase()}`}
          placeholder="or paste a link to a photo"
          className={cn(INPUT, 'mt-3')}
        />
      )}
      {hint && <p className={HINT}>{hint}</p>}
    </div>
  );
}