import { Leaf } from 'lucide-react';
import { cn } from '@/lib/cn';
import Photo from './Photo';

/** Small product photo, or a leaf when the product has none. Set the size with className. */
export default function Thumbnail({ src, className }) {
  return (
    <span className={cn('flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sage-100/70 text-sage-400', className)}>
      {src ? (
        <Photo src={src} className="h-full w-full object-cover mix-blend-multiply" />
      ) : (
        <Leaf className="h-5 w-5" aria-hidden="true" />
      )}
    </span>
  );
}
