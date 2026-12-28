import { STAFF_ROLES } from '@/config/roles';

export const isStaff = ({ role }) => STAFF_ROLES.includes(role);

export const getPersonName = ({ full_name: name, email }) => name?.trim() || email || 'No name or email';

const MAX_FOUND = 20;

/** Staff, admins first. With a search, everyone who matches: that is how a customer gets a role. */
export function findPeople(profiles, search) {
  const query = search.trim().toLowerCase();
  if (query) {
    return profiles.filter(({ full_name: name, email }) => `${name ?? ''} ${email ?? ''}`.toLowerCase().includes(query)).slice(0, MAX_FOUND);
  }
  return profiles
    .filter(isStaff)
    .toSorted((a, b) => STAFF_ROLES.indexOf(a.role) - STAFF_ROLES.indexOf(b.role) || getPersonName(a).localeCompare(getPersonName(b)));
}