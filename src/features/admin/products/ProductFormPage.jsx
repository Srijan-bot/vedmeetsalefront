import { ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import { ROLES } from '@/config/roles';
import { useAccess } from '@/features/admin/access/accessContext';
import { CARD, ERROR_BOX } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { LoadFailed, Loading } from '@/features/admin/components/ScreenState';
import Switch from '@/features/admin/components/Switch';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { getProductToEdit } from '@/services/products';
import { getBrands, getCategories, getConcerns } from '@/services/taxonomy';
import { findProblem, toFormState } from './productForm';
import { saveProduct, startProgress } from './saveProduct';
import AboutSection from './sections/AboutSection';
import DetailsSection from './sections/DetailsSection';
import FindSection from './sections/FindSection';
import PhotosSection from './sections/PhotosSection';
import SizesSection from './sections/SizesSection';

const LIST = '/admin/products';

async function loadForm(id) {
  const [product, categories, concerns, brands] = await Promise.all([
    id ? getProductToEdit(id) : null,
    getCategories(),
    getConcerns(),
    getBrands(),
  ]);
  const options = { categories, concerns, brands };
  return { isMissing: Boolean(id && !product), initial: toFormState(product, options), options };
}

/** Adds a product, or changes the one in the URL. Everything is on one page, most important first. */
export default function ProductFormPage() {
  const { id } = useParams();
  const loader = useCallback(() => loadForm(id), [id]);
  const { data, loading, error, reload } = useAsyncData(loader);

  if (loading) return <Loading text="Loading the product…" shape="details" />;
  if (error) return <LoadFailed onRetry={reload} />;
  if (data.isMissing) return <PageHeader title="This product does not exist" back={{ to: LIST, label: 'Products' }} />;
  return <ProductForm key={id} id={id} initial={data.initial} options={data.options} />;
}

function ProductForm({ id, initial, options }) {
  const { role, isAdmin } = useAccess();
  const { notify, ask } = useFeedback();
  const navigate = useNavigate();
  const form = useForm(initial.product);
  const [sizes, setSizes] = useState(initial.sizes);
  const [photos, setPhotos] = useState(initial.photos);
  const [removedSizeIds, setRemovedSizeIds] = useState([]);
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const progress = useRef(startProgress(id));
  const element = useRef(null);

  const { values: product, change } = form;
  const isSeoWriter = role === ROLES.SEO_WRITER;
  const isChanged = product !== initial.product || sizes !== initial.sizes || photos !== initial.photos;

  useEffect(() => {
    if (!isChanged) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isChanged]);

  async function handleBack(event) {
    if (!isChanged) return;
    event.preventDefault();
    const isSure = await ask({
      title: 'Leave without saving?',
      text: 'The changes on this page will be lost.',
      confirmLabel: 'Leave',
      cancelLabel: 'Keep editing',
      danger: true,
    });
    if (isSure) navigate(LIST);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const found = findProblem({ product, sizes });
    setProblem(found);
    if (found) {
      element.current.querySelector(`[data-part="${found.field}"]`).scrollIntoView({ behavior: 'smooth' });
      return;
    }

    setSaving(true);
    try {
      await saveProduct(progress.current, { product, sizes, removedSizeIds, photos });
    } catch (error) {
      console.error('Error saving the product:', error);
      setProblem({ field: 'save', text: `Not everything was saved. What you typed is still here: press Save again. (${error.message})` });
      setSaving(false);
      return;
    }

    const name = product.name.trim();
    notify(`${name} saved.`);
    const isStockNext =
      !id &&
      isAdmin &&
      (await ask({
        title: 'Add its stock now?',
        text: `${name} is saved with 0 units. Until you add stock, the shop says “Check availability with us”.`,
        confirmLabel: 'Add stock',
        cancelLabel: 'Later',
      }));
    navigate(isStockNext ? `/admin/stock?find=${encodeURIComponent(name)}` : LIST);
  }

  const problemBox = problem && <p role="alert" className={ERROR_BOX}>{problem.text}</p>;

  return (
    <>
      <PageHeader title={id ? initial.product.name.trim() : 'New product'} back={{ to: LIST, label: 'Products', onClick: handleBack }}>
        {id && (
          <a
            href={`/product/${id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex min-h-9 items-center gap-2 rounded text-[15px] font-medium text-sage-700 underline-offset-4 hover:underline"
          >
            See it in the shop <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </PageHeader>

      <form ref={element} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-5 lg:col-span-8">
          <AboutSection form={form} options={options} canDraft={!isSeoWriter} />
          <PhotosSection photos={photos} onChange={setPhotos} />
          <SizesSection
            sizes={sizes}
            onChange={setSizes}
            onRemoveSaved={(sizeId) => setRemovedSizeIds([...removedSizeIds, sizeId])}
            canRemoveSaved={isAdmin}
            problem={problem?.field === 'sizes' && problemBox}
          />
          <FindSection form={form} options={options} disabled={isSeoWriter} />
          <DetailsSection form={form} />
        </div>

        <div className={cn(CARD, 'p-5 sm:p-7 lg:sticky lg:top-24 lg:col-span-4')}>
          <div className="-mt-4">
            <Switch
              label="Show in the shop"
              text={product.isOnSale ? 'Customers can find and order it' : 'Hidden from customers'}
              checked={product.isOnSale}
              disabled={isSeoWriter}
              onChange={(isOnSale) => change({ isOnSale })}
            />
          </div>
          <Missing product={product} photos={photos} sizes={sizes} />
          {problem && problem.field !== 'sizes' && <div className="mt-4">{problemBox}</div>}
          <Button type="submit" size="lg" disabled={saving} className="mt-4 w-full">{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </>
  );
}

/** Things worth adding. None of them stops the product from being saved. */
function Missing({ product, photos, sizes }) {
  const missing = [
    !photos.length && 'a photo',
    !sizes.every(({ price }) => Number(price) > 0) && 'a price',
    !product.meta_description.trim() && 'a short introduction',
    !product.category.length && 'a category',
  ].filter(Boolean);
  if (!missing.length) return null;
  return <p className="border-t border-sage-200 pt-4 text-[15px] leading-snug text-stone-600">Still without {missing.join(', ')}.</p>;
}
