import { shrinkPhoto } from '@/lib/shrinkPhoto';
import { addProduct, updateProduct } from '@/services/products';
import { uploadPhoto } from '@/services/storage';
import { addVariant, deleteVariant, getVariantIds, updateVariant } from '@/services/variants';
import { isUnsaved, toNewSizeRow, toProductRow, toSizeRow } from './productForm';

/**
 * What has been saved so far. The form keeps it between attempts, so that pressing Save again
 * after a lost connection carries on instead of adding the product or its photos a second time.
 */
export const startProgress = (productId) => ({ productId, isNew: !productId, photoUrls: new Map(), sizeIds: new Map() });

/** Saves the form: photos, then the product, then its sizes one by one. Returns the product's id. */
export async function saveProduct(progress, { product, sizes, removedSizeIds, photos }) {
  const { photoUrls, sizeIds } = progress;

  for (const { key, file } of photos) {
    if (file && !photoUrls.has(key)) photoUrls.set(key, await uploadPhoto(await shrinkPhoto(file)));
  }
  const urls = photos.map(({ key, url }) => photoUrls.get(key) ?? url);

  if (progress.productId) await updateProduct(progress.productId, toProductRow({ product, sizes, urls }));
  else progress.productId = await addProduct(toProductRow({ product, sizes, urls, isNew: true }));

  if (progress.isNew && !sizeIds.size) {
    // The database has made a "Standard" size for the new product: the first size of the form takes its place.
    const [madeId] = await getVariantIds(progress.productId);
    if (madeId) sizeIds.set(sizes[0].id, madeId);
  }

  for (const size of sizes) {
    const id = sizeIds.get(size.id) ?? (isUnsaved(size) ? null : size.id);
    if (id) await updateVariant(id, toSizeRow(size));
    else sizeIds.set(size.id, await addVariant(toNewSizeRow(size, progress.productId)));
  }

  for (const id of removedSizeIds) await deleteVariant(sizeIds.get(id) ?? id);
  return progress.productId;
}