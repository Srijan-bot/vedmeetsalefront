import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';

/** Grey shapes in the place of content that is on its way. `label` is read out by screen readers. */
export default function Skeleton({ label = t('Loading…'), className, children }) {
  return (
    <div role="status" className={cn('animate-appear', className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="animate-pulse">{children}</div>
    </div>
  );
}

/** One shape. Give it a size with className. */
export function Bone({ className }) {
  return <div className={cn('h-4 rounded bg-sage-100', className)} />;
}

/** Rows with a photo, two lines of text and a figure at the end. */
export function RowBones({ count = 6, hasPhoto = false }) {
  return (
    <div className="divide-y divide-sage-100">
      {Array.from({ length: count }, (_, key) => (
        <div key={key} className="flex items-center gap-4 px-4 py-4 sm:px-6">
          {hasPhoto && <Bone className="h-14 w-12 shrink-0 rounded-lg" />}
          <div className="min-w-0 flex-1 space-y-2.5">
            <Bone className="h-[18px] w-2/5" />
            <Bone className="w-3/5 bg-sage-100/70" />
          </div>
          <Bone className="h-[18px] w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** A public page that is still being downloaded. The header and footer are already there. */
export function PageSkeleton({ label }) {
  return (
    <Skeleton label={label} className="page-width min-h-[70vh] py-10 sm:py-16">
      <Bone className="h-12 w-3/5 max-w-md" />
      <Bone className="mt-5 h-5 w-4/5 max-w-xl" />
      <Bone className="mt-3 h-5 w-3/5 max-w-lg" />
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Bone className="h-56 rounded-2xl bg-sage-100/70" />
        <Bone className="h-56 rounded-2xl bg-sage-100/70" />
      </div>
    </Skeleton>
  );
}
