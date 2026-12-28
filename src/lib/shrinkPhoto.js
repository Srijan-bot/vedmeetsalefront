/** Longest side in pixels: sharp on a large screen, and a printed label can still be read. */
const MAX_SIDE = 1400;
const QUALITY = 0.82;

const toBlob = (canvas, type) => new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));

function draw(bitmap, { background } = {}) {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * A smaller copy of a photo for the shop: usually a tenth of the size and no difference to the eye.
 * Returns the file itself when it is not a photo, is small already, or cannot be read.
 */
export async function shrinkPhoto(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    let blob = await toBlob(draw(bitmap), 'image/webp');
    // Safari cannot make WebP and answers with a PNG. JPEG has no see-through parts, so they become white.
    if (blob?.type !== 'image/webp') blob = await toBlob(draw(bitmap, { background: '#fff' }), 'image/jpeg');
    bitmap.close();
    if (!blob || blob.size >= file.size) return file;
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${file.name.replace(/\.\w+$/, '')}.${extension}`, { type: blob.type });
  } catch (error) {
    console.error('Error making the photo smaller:', error);
    return file;
  }
}
