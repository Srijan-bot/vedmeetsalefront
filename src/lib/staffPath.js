/** Pages for staff, and bills: always in English, and without the shop's header. index.html has the same rule. */
export const isStaffPath = (pathname) => /^\/(admin|invoice|inventory)\b/.test(pathname);
