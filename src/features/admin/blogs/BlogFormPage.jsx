import { ArrowLeft, Calendar, Image as ImageIcon, Layout, Link as LinkIcon, PenTool, Save } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '@/components/Button';
import ImagePreview from '@/features/admin/components/ImagePreview';
import RichTextEditor from '@/features/admin/components/RichTextEditor';
import { useAuth } from '@/features/auth/authContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { addBlog, getBlog, updateBlog } from '@/services/blogs';

const FORM_ID = 'blog-form';
const CATEGORIES = ['Wellness', 'Recipes', 'Herbal Remedies', 'Yoga', 'Lifestyle', 'Mental Health'];
const EXCERPT_LIMIT = 300;

const PANEL = 'bg-white p-6 rounded-2xl border border-sage-200';
const LABEL = 'block text-[15px] font-medium text-stone-600 mb-1';
const INPUT = 'w-full px-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-500';

const toSlug = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const newBlog = (author) => ({
  title: '',
  slug: '',
  category: CATEGORIES[0],
  author,
  date: new Date().toISOString().split('T')[0],
  excerpt: '',
  content: '',
  image: '',
});

/** Writes a new article, or edits the one in the URL. */
export default function BlogFormPage() {
  const { id } = useParams();
  const { profile } = useAuth();
  const loader = useCallback(async () => (id ? getBlog(id) : null), [id]);
  const { data: blog, loading } = useAsyncData(loader);

  if (loading) return <div>Loading...</div>;
  if (id && !blog) return <div className="p-8 text-center text-stone-600">Article not found.</div>;
  return <BlogForm key={id} id={id} blog={blog ?? newBlog(profile?.full_name || '')} />;
}

function BlogForm({ id, blog }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(blog);
  const [saving, setSaving] = useState(false);
  const closeForm = () => navigate('/admin/blogs');
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  const field = (name) => ({
    id: `blog-${name}`,
    value: form[name] ?? '',
    onChange: (event) => update({ [name]: event.target.value }),
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      if (id) await updateBlog(id, form);
      else await addBlog(form);
      closeForm();
    } catch (error) {
      console.error('Error saving blog:', error);
      alert('Failed to save blog');
      setSaving(false);
    }
  }

  return (
    <div className="container mx-auto px-6 py-8 md:max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={closeForm}
            aria-label="Back to blog posts"
            className="p-2 hover:bg-sage-50 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-stone-600" />
          </button>
          <div>
            <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none">{id ? 'Edit Article' : 'Compose New Article'}</h1>
            <p className="text-stone-600 text-[15px] mt-1">Share wisdom with the community.</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={closeForm}
            className="border-sage-200 text-stone-600 hover:bg-sage-50"
          >
            Discard
          </Button>
          {/* Outside the <form>, so `form` is what makes this button save */}
          <Button
            type="submit"
            form={FORM_ID}
            disabled={saving}
            className="bg-sage-900 text-white hover:bg-sage-800 flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : id ? 'Update Article' : 'Publish'}
          </Button>
        </div>
      </div>

      <form id={FORM_ID} onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className={cn(PANEL, 'space-y-4')}>
            <div>
              <label htmlFor="blog-title" className={LABEL}>Article Title</label>
              <input
                type="text"
                {...field('title')}
                onChange={({ target }) => update({ title: target.value, slug: toSlug(target.value) })}
                placeholder="Enter a captivating title..."
                className={cn(INPUT, 'px-4 py-3 text-xl placeholder-stone-300')}
                required
              />
            </div>
            <div>
              <label htmlFor="blog-slug" className="flex items-center gap-2 text-[15px] font-medium text-stone-600 mb-1">
                <LinkIcon className="w-3 h-3" /> Permalink (Slug)
              </label>
              <input
                type="text"
                {...field('slug')}
                className="w-full px-3 py-2 border border-sage-200 bg-sage-50 rounded-md text-stone-600 text-[15px] focus:outline-none focus:border-sage-300"
                required
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-sage-200 overflow-hidden flex flex-col h-[600px]">
            <div className="p-4 border-b border-sage-200 bg-sage-50 flex items-center gap-2 text-[15px] font-bold text-stone-700">
              <PenTool className="w-4 h-4" /> Content
            </div>
            <RichTextEditor
              value={form.content ?? ''}
              onChange={(content) => update({ content })}
              placeholder="Start writing your story..."
              className="blog-editor flex-1 min-h-0"
            />
          </div>

          <div className={PANEL}>
            <label htmlFor="blog-excerpt" className="block text-[15px] font-medium text-stone-700 mb-2">Short Excerpt</label>
            <textarea
              {...field('excerpt')}
              rows="3"
              maxLength={EXCERPT_LIMIT}
              placeholder="A brief summary for previews..."
              className={cn(INPUT, 'text-[15px]')}
            />
            <p className="text-[15px] text-stone-600 mt-1 text-right">
              {(form.excerpt ?? '').length}/{EXCERPT_LIMIT} characters
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className={cn(PANEL, 'space-y-4')}>
            <h3 className="font-bold text-stone-800 border-b border-sage-200 pb-2 mb-4">Publishing Details</h3>
            <div>
              <label htmlFor="blog-category" className={LABEL}>Category</label>
              <div className="relative">
                <Layout className="absolute left-3 top-2.5 w-4 h-4 text-stone-600" />
                <select {...field('category')} className={cn(INPUT, 'pl-9 appearance-none bg-white')}>
                  {CATEGORIES.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="blog-author" className={LABEL}>Author</label>
              <input type="text" {...field('author')} className={INPUT} />
            </div>
            <div>
              <label htmlFor="blog-date" className={LABEL}>Publish Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-stone-600" />
                <input type="date" {...field('date')} className={cn(INPUT, 'pl-9')} />
              </div>
            </div>
          </div>

          <div className={cn(PANEL, 'space-y-4')}>
            <h3 className="font-bold text-stone-800 border-b border-sage-200 pb-2 mb-4 flex items-center gap-2">
              <ImageIcon className="w-4 h-4" /> Featured Image
            </h3>
            <div className="aspect-video bg-sage-50 rounded-lg border-2 border-dashed border-sage-200 flex items-center justify-center overflow-hidden relative group">
              {form.image ? (
                <>
                  <ImagePreview src={form.image} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <p className="text-white text-[15px] font-medium">Enter URL below to change</p>
                  </div>
                </>
              ) : (
                <div className="text-center p-4">
                  <ImageIcon className="w-8 h-8 text-stone-600 mx-auto mb-1" />
                  <p className="text-[15px] text-stone-600">No Image Selected</p>
                </div>
              )}
            </div>
            <div>
              <label htmlFor="blog-image" className="block text-[15px] font-medium text-stone-600 mb-1">Image URL</label>
              <input type="text" {...field('image')} placeholder="https://..." className={cn(INPUT, 'text-[15px]')} />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
