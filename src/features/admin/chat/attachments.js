import { ROLES } from '@/config/roles';
import { getBlogs } from '@/services/blogs';
import { getDoctors } from '@/services/doctors';
import { getLeads } from '@/services/leads';
import { getProducts } from '@/services/products';

const { ADMIN, SEO_WRITER } = ROLES;

/** Records that can be attached to a chat message: how to list them, open them, and who may. */
export const ATTACHMENTS = {
  product: { load: getProducts, getPath: (id) => `/admin/products/edit/${id}`, roles: [ADMIN, SEO_WRITER] },
  lead: { load: getLeads, getPath: () => '/admin/leads', roles: [ADMIN] },
  doctor: { load: getDoctors, getPath: (id) => `/admin/doctors/edit/${id}`, roles: [ADMIN] },
  blog: { load: getBlogs, getPath: (id) => `/admin/blogs/edit/${id}`, roles: [ADMIN, SEO_WRITER] },
};

/** Staff are shown by the part of their email before the @. */
export const getUserName = (person) => person?.email?.split('@')[0];
