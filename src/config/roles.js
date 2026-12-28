/** Values stored in profiles.role. Anyone without a role is a plain customer. */
export const ROLES = {
  ADMIN: 'admin',
  SEO_WRITER: 'seo_writer',
  DOCTOR: 'doctor',
  AGENT: 'agent',
  USER: 'user',
};

/** Choices when giving someone a role, with what it lets them do. */
export const ROLE_OPTIONS = [
  { value: ROLES.ADMIN, label: 'Admin', text: 'Everything, including stock, the sales report, the team and settings.' },
  { value: ROLES.AGENT, label: 'Sales agent', text: 'Records sales, sees orders and works on products.' },
  { value: ROLES.SEO_WRITER, label: 'Writer', text: 'Works on product texts and photos.' },
  { value: ROLES.DOCTOR, label: 'Doctor', text: 'Prescriptions and appointments, while those screens are switched on.' },
  { value: ROLES.USER, label: 'No staff access', text: 'An ordinary customer account. Cannot open the admin.' },
];

export const getRoleLabel = (role) => ROLE_OPTIONS.find(({ value }) => value === role)?.label ?? 'No staff access';

/** Roles allowed into the /admin area. */
export const STAFF_ROLES = [ROLES.ADMIN, ROLES.SEO_WRITER, ROLES.DOCTOR, ROLES.AGENT];

/** Admin-only screens. */
export const ADMIN_ONLY = [ROLES.ADMIN];