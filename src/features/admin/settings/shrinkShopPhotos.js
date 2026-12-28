import { getPhotos } from '@/lib/products';
import { shrinkPhoto } from '@/lib/shrinkPhoto';
import { getProducts, updateProduct } from '@/services/products';
import { downloadPhoto, isShopPhoto, uploadPhoto } from '@/services/storage';

/** A new copy is only worth it when it saves at least a fifth. */
const WORTH_IT = 0.8;

const isShrunk = (url) => /\.webp$/i.test(url);

/**
 * Gives every product photo a small copy and points the products at the copies. The old files stay.
 * Products are saved one at a time, so stopping halfway leaves a working shop; running it again carries on.
 * Calls onProgress({ done, total }) and returns { count, before, after } with sizes in bytes.
 */
export async function shrinkShopPhotos(onProgress) {
  const products = await getProducts();
  const waiting = new Set(products.flatMap((product) => getPhotos(product).all).filter((url) => isShopPhoto(url) && !isShrunk(url)));
  const total = waiting.size;
  const copies = new Map();
  const result = { count: 0, before: 0, after: 0 };
  let done = 0;

  async function copy(url) {
    waiting.delete(url);
    const original = await downloadPhoto(url);
    const small = await shrinkPhoto(original);
    if (small.size < original.size * WORTH_IT) {
      copies.set(url, await uploadPhoto(small));
      result.count += 1;
      result.before += original.size;
      result.after += small.size;
    }
    onProgress({ done: ++done, total });
  }

  onProgress({ done, total });
  for (const product of products) {
    const { all } = getPhotos(product);
    for (const url of all) if (waiting.has(url)) await copy(url);

    const swap = (url) => copies.get(url) ?? url;
    if (all.some((url) => copies.has(url))) {
      const changes = {};
      if (product.image) changes.image = swap(product.image);
      if (Array.isArray(product.images)) changes.images = product.images.map(swap);
      await updateProduct(product.id, changes);
    }
  }
  return result;
}
