import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

export async function getBlogs() {
  return unwrapOr([], 'blogs', await supabase.from('blogs').select('*').order('date', { ascending: false }));
}

export async function getBlog(id) {
  return unwrapOr(null, 'blog', await supabase.from('blogs').select('*').eq('id', id).single());
}

export async function addBlog(blog) {
  return unwrap(await supabase.from('blogs').insert([blog]).select());
}

export async function updateBlog(id, blog) {
  unwrap(await supabase.from('blogs').update(blog).eq('id', id));
}

export async function deleteBlog(id) {
  unwrap(await supabase.from('blogs').delete().eq('id', id));
}
