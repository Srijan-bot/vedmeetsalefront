import { supabase } from '@/lib/supabase';
import { unwrap } from './query';

const PHOTO_BUCKET = 'products';
/** Browsers may keep a photo for a year: every photo has its own name, so it never changes. */
const KEEP_SECONDS = '31536000';

let uploads = 0;

/** Uploads a photo under a name that is not used yet, and returns its public URL. Shrink it first with lib/shrinkPhoto.js. */
export async function uploadPhoto(file) {
  const storage = supabase.storage.from(PHOTO_BUCKET);
  const path = `${Date.now()}_${++uploads}_${file.name.replace(/[^\w.-]+/g, '-')}`;
  const saved = unwrap(await storage.upload(path, file, { cacheControl: KEEP_SECONDS }));
  return storage.getPublicUrl(saved.path).data.publicUrl;
}

/** True for photos in our own storage, and false for links to other websites. */
export const isShopPhoto = (url) => url.startsWith(supabase.storage.from(PHOTO_BUCKET).getPublicUrl('').data.publicUrl);

export async function downloadPhoto(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('A photo could not be read.');
  const blob = await response.blob();
  return new File([blob], decodeURIComponent(url.split('/').pop()), { type: blob.type });
}