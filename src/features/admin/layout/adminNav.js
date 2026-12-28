import {
  BarChart3, Boxes, Calculator, Calendar, ClipboardList, Contact, FileText, Handshake, House, MessageCircle, Newspaper, Package,
  PhoneIncoming, Plus, Scale, Settings, Stethoscope, Tag, Tags, Truck, Users, Warehouse,
} from 'lucide-react';
import { ROLES } from '@/config/roles';

const { ADMIN, SEO_WRITER, DOCTOR, AGENT } = ROLES;

const EVERYONE = [ADMIN, SEO_WRITER, DOCTOR, AGENT];
/** People who deal with customers and their orders. */
export const SALES_ROLES = [ADMIN, AGENT];
export const PRODUCT_ROLES = [ADMIN, SEO_WRITER, AGENT];
export const CONSULTATION_ROLES = [ADMIN, DOCTOR];
export const WRITER_ROLES = [ADMIN, SEO_WRITER];

/**
 * The menu, in groups. `roles` and `feature` match the gates in AdminRoutes.jsx,
 * which are what block a screen; this only leaves out links that would not open.
 */
const NAV_GROUPS = [
  {
    items: [
      { path: '/admin/dashboard', label: 'Home', icon: House, roles: EVERYONE },
      { path: '/admin/orders', label: 'Orders', icon: ClipboardList, roles: SALES_ROLES },
      { path: '/admin/stock', label: 'Stock', icon: Boxes, roles: [ADMIN] },
      { path: '/admin/products', label: 'Products', icon: Package, roles: PRODUCT_ROLES },
      { path: '/admin/suppliers', label: 'Suppliers', icon: Handshake, roles: [ADMIN] },
    ],
  },
  {
    title: 'Shop',
    items: [
      { path: '/admin/customers', label: 'Customers', icon: Contact, roles: SALES_ROLES },
      { path: '/admin/leads', label: 'Call requests', icon: PhoneIncoming, roles: [ADMIN] },
      { path: '/admin/offers', label: 'Offers', icon: Tag, roles: [ADMIN] },
      { path: '/admin/categories', label: 'Categories and brands', icon: Tags, roles: [ADMIN] },
    ],
  },
  {
    title: 'Business',
    items: [
      { path: '/admin/accounting', label: 'Accounts', icon: Scale, roles: [ADMIN] },
      { path: '/admin/sales', label: 'Sales report', icon: BarChart3, roles: [ADMIN] },
      { path: '/admin/users', label: 'Team', icon: Users, roles: [ADMIN] },
      { path: '/admin/settings', label: 'Settings', icon: Settings, roles: [ADMIN] },
    ],
  },
  {
    title: 'Extra screens',
    items: [
      { path: '/admin/prescriptions', label: 'Prescriptions', icon: FileText, roles: CONSULTATION_ROLES, feature: 'consultations' },
      { path: '/admin/appointments', label: 'Appointments', icon: Calendar, roles: CONSULTATION_ROLES, feature: 'consultations' },
      { path: '/admin/doctors', label: 'Doctors', icon: Stethoscope, roles: [ADMIN], feature: 'consultations' },
      { path: '/admin/blogs', label: 'Blog articles', icon: Newspaper, roles: WRITER_ROLES, feature: 'blogs' },
      { path: '/admin/partners', label: 'Delivery partners', icon: Truck, roles: [ADMIN], feature: 'partners' },
      { path: '/admin/chat', label: 'Team chat', icon: MessageCircle, roles: EVERYONE, feature: 'teamChat' },
      { path: '/admin/warehouses', label: 'Storerooms', icon: Warehouse, roles: [ADMIN], feature: 'warehouses' },
      { path: '/admin/shipping', label: 'Courier costs', icon: Calculator, roles: [ADMIN], feature: 'shipping' },
      { path: '/admin/reports', label: 'Purchase reports', icon: FileText, roles: [ADMIN], feature: 'stockReports' },

    ],
  },
];

const canOpen = ({ role, isOn }) => ({ roles, feature }) => roles.includes(role) && (!feature || isOn(feature));

/** The groups this person can use, without empty ones. */
export const getNavGroups = (access) =>
  NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter(canOpen(access)) })).filter(({ items }) => items.length);

const NEW_SALE = { path: '/admin/orders/new', label: 'New sale', icon: Plus, roles: SALES_ROLES, isMain: true };

/** Up to four links for the bar at the bottom on phones. The rest is under More. */
export function getTabs(access) {
  const [home, ...others] = NAV_GROUPS[0].items.filter(canOpen(access));
  if (!SALES_ROLES.includes(access.role)) return [home, ...others];
  const [orders, next] = others;
  return [home, orders, NEW_SALE, next];
}
