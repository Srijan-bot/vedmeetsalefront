import { Calendar, Edit, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { CARD } from '@/features/admin/components/formStyles';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { deleteBlog, getBlogs } from '@/services/blogs';

export default function BlogsPage() {
  const { data: blogs, loading, reload } = useAsyncData(getBlogs, []);

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await deleteBlog(id);
    } catch (error) {
      console.error('Error deleting blog post:', error);
      alert('Failed to delete post.');
    }
    reload();
  }

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-[2.5rem] font-semibold leading-none text-sage-900 sm:text-5xl sm:leading-none">Blog Posts</h1>
        <Link to="/admin/blogs/new" className={buttonClass({ size: 'sm', className: 'gap-2' })}>
          <Plus className="h-4 w-4" /> Add New
        </Link>
      </div>

      <div className="space-y-4">
        {blogs.map((blog) => (
          <div key={blog.id} className={cn(CARD, 'p-4 flex flex-wrap items-center gap-4')}>
            <img src={blog.image || undefined} alt={blog.title} className="w-20 h-20 rounded-md object-cover bg-sage-50" />
            <div className="min-w-[12rem] flex-1">
              <h3 className="font-bold text-sage-900 text-lg leading-tight">{blog.title}</h3>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-stone-600 mt-1">
                <span className="bg-sage-50 text-sage-600 px-2 py-0.5 rounded text-[15px] font-bold">
                  {blog.category}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {blog.date}
                </span>
                <span>By {blog.author}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={`/admin/blogs/edit/${blog.id}`}
                aria-label={`Edit ${blog.title}`}
                className="p-2 text-sage-600 hover:bg-sage-100 rounded-md transition-colors"
              >
                <Edit className="h-5 w-5" />
              </Link>
              <DeleteButton label={`Delete ${blog.title}`} onClick={() => handleDelete(blog.id)} />
            </div>
          </div>
        ))}
      </div>
      {blogs.length === 0 && (
        <div className="p-8 text-center text-stone-600 bg-white border border-sage-200 rounded-2xl">No blog posts found.</div>
      )}
    </div>
  );
}
