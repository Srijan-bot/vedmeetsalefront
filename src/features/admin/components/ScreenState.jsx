import Button from '@/components/Button';
import Skeleton, { Bone, RowBones } from '@/components/Skeleton';
import { cn } from '@/lib/cn';
import { CARD } from './formStyles';

const Title = () => <Bone className="mb-6 h-11 w-52" />;

function List() {
  return (
    <>
      <Bone className="h-12 max-w-xl rounded-lg bg-sage-100/70" />
      <div className="my-4 flex gap-2">
        {[1, 2, 3].map((key) => <Bone key={key} className="h-10 w-24 rounded-full bg-sage-100/70" />)}
      </div>
      <div className={cn(CARD, 'overflow-hidden')}><RowBones /></div>
    </>
  );
}

function Figures() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className={cn(CARD, 'space-y-3 p-5')}>
            <Bone className="w-3/5" />
            <Bone className="h-8 w-4/5" />
          </div>
        ))}
      </div>
      <div className={cn(CARD, 'mt-6 overflow-hidden')}><RowBones count={5} /></div>
    </>
  );
}

function Form() {
  return (
    <div className="space-y-6">
      {[3, 2].map((fields) => (
        <div key={fields} className={cn(CARD, 'p-5 sm:p-7')}>
          <Bone className="h-7 w-44" />
          {Array.from({ length: fields }, (_, key) => (
            <div key={key} className="mt-5">
              <Bone className="w-28" />
              <Bone className="mt-2 h-12 rounded-lg bg-sage-100/70" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** What the screen will look like, in grey. "page" and "details" have a title too: use them when there is none yet. */
const SHAPES = {
  list: List,
  figures: Figures,
  form: Form,
  page: () => <><Title /><List /></>,
  details: () => <><Title /><Form /></>,
};

/** In place of a screen or a list while it loads, when it fails, and when there is nothing to show. */
export function Loading({ text, shape = 'list' }) {
  const Shape = SHAPES[shape];
  return <Skeleton label={text}><Shape /></Skeleton>;
}

export function LoadFailed({ onRetry }) {
  return (
    <div className={cn(CARD, 'px-5 py-12 text-center')}>
      <h2 className="text-[1.75rem] font-semibold leading-tight">This could not be loaded</h2>
      <p className="mt-2 text-base text-stone-600">Check your internet connection and try again.</p>
      <Button type="button" variant="outline" onClick={onRetry} className="mt-5">Try again</Button>
    </div>
  );
}

export function Empty({ title, text, children }) {
  return (
    <div className="px-5 py-12 text-center">
      <h2 className="text-[1.625rem] font-semibold leading-tight">{title}</h2>
      {text && <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-stone-600">{text}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
