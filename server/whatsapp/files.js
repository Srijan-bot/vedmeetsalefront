import { makeId } from '@/lib/id';
import { unwrap } from '@/services/query';
import { downloadMedia, getMedia } from './api';
import { supabase } from './db';
import { addFile, getFiles } from './store';

/** Prescriptions: from WhatsApp into the private folder, and links to them for staff. */
const BUCKET = 'whatsapp-files';
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;
const LINK_SECONDS = 3600;

export const isKept = ({ mimeType }) => mimeType in EXTENSIONS;

/** The first bytes tell what a file really is, whatever it is called. */
function getRealType(bytes) {
  const start = [...bytes.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (start.startsWith('ffd8ff')) return 'image/jpeg';
  if (start === '89504e47') return 'image/png';
  return start === '25504446' ? 'application/pdf' : null;
}

/** Keeps the file of a message with a request. Returns null when that worked, or the words for the customer. */
export async function keepFile(requestId, { id: messageId, media }) {
  const files = await getFiles(requestId);
  if (files.some(({ message_id: known }) => known === messageId)) return null;
  if (files.length >= MAX_FILES) return `We already have ${MAX_FILES} files for this order, which is the most we can keep.`;
  if (!isKept(media)) return 'We can only keep photos (JPG or PNG) and PDF files.';
  try {
    const { url, file_size: size } = await getMedia(media.id);
    if (Number(size) > MAX_BYTES) return 'This file is too big. Please send one of up to 10 MB.';
    const bytes = new Uint8Array(await downloadMedia(url));
    if (bytes.length > MAX_BYTES) return 'This file is too big. Please send one of up to 10 MB.';
    const type = getRealType(bytes);
    if (!type) return 'We could not open this file. Please send a photo (JPG or PNG) or a PDF.';
    const path = `${requestId}/${makeId()}.${EXTENSIONS[type]}`;
    unwrap(await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: type }));
    await addFile({ request_id: requestId, message_id: messageId, path, mime_type: type, name: media.name?.slice(0, 200) ?? null, size: bytes.length });
    return null;
  } catch (error) {
    console.error('A file could not be kept:', error);
    return 'We could not open your file. Please send it once more.';
  }
}

/** The files of a request with links that work for an hour: one to look at, one to download. */
export async function getFileLinks(requestId) {
  const files = await getFiles(requestId);
  const folder = supabase.storage.from(BUCKET);
  return Promise.all(
    files.map(async ({ id, path, mime_type: type, name, created_at: at }, index) => {
      const title = name || `Prescription ${index + 1}.${EXTENSIONS[type]}`;
      const [view, download] = await Promise.all([folder.createSignedUrl(path, LINK_SECONDS), folder.createSignedUrl(path, LINK_SECONDS, { download: title })]);
      return { id, name: title, type, at, url: unwrap(view).signedUrl, downloadUrl: unwrap(download).signedUrl };
    }),
  );
}
