import { Download, FileText } from 'lucide-react';
import { useCallback } from 'react';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { countOf, formatWhen } from '@/lib/format';
import { getRequestFiles } from '@/services/whatsapp';

/**
 * Prescriptions a customer sent on WhatsApp. They are private: the server gives links that stop working after an hour.
 * `files` are the rows that came with the request. Their number tells when there is a new one to fetch.
 */
export default function FilesCard({ requestId, files, className }) {
  if (!files.length) return null;
  return (
    <section className={cn(CARD, 'p-5 sm:p-7', className)}>
      <h2 className={CARD_TITLE}>Prescription</h2>
      <Files key={files.length} requestId={requestId} count={files.length} />
    </section>
  );
}

function Files({ requestId, count }) {
  const loader = useCallback(() => getRequestFiles(requestId), [requestId]);
  const { data: files, error, reload } = useAsyncData(loader);

  if (error && !files) {
    return (
      <div className="mt-3">
        <p className="text-base text-stone-700">{countOf(count, 'file')} could not be opened. {error.message}</p>
        <Button type="button" variant="outline" onClick={reload} className="mt-3">Try again</Button>
      </div>
    );
  }
  if (!files) return <p className="mt-3 text-base text-stone-600">Opening {countOf(count, 'file')}…</p>;

  return (
    <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
      {files.map((file) => <FileTile key={file.id} file={file} />)}
    </ul>
  );
}

function FileTile({ file: { name, type, at, url, downloadUrl } }) {
  return (
    <li className="overflow-hidden rounded-xl border border-sage-200">
      <a href={url} target="_blank" rel="noopener noreferrer" className="focus-ring block bg-sage-50" aria-label={`Open ${name}`}>
        {type.startsWith('image/') ? (
          <img src={url} alt="" className="h-44 w-full object-cover" />
        ) : (
          <span className="flex h-44 flex-col items-center justify-center gap-2 text-base font-medium text-sage-800">
            <FileText className="h-10 w-10" aria-hidden="true" /> PDF
          </span>
        )}
      </a>
      <div className="p-3">
        <p className="truncate text-[15px] font-medium text-sage-900" title={name}>{name}</p>
        <p className="text-[15px] text-stone-600">{formatWhen(at)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline', size: 'sm' })}>Open</a>
          <a href={downloadUrl} className={buttonClass({ variant: 'outline', size: 'sm' })}>
            <Download className="h-4 w-4" aria-hidden="true" /> Download
          </a>
        </div>
      </div>
    </li>
  );
}
