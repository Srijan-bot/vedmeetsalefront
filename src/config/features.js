/**
 * Admin screens the shop does not need day to day. All of them start switched off.
 * An admin turns one on under Settings > Extra screens; its code and data are kept either way.
 *
 * The choice is stored as JSON in site_settings, under this key: { "blogs": true }
 * `before` is the switch a screen shared with others in the past. It counts until the screen's own switch is used.
 */
export const FEATURES_KEY = 'admin_features';

export const EXTRA_SCREENS = [
  {
    key: 'doctors',
    label: 'Doctors',
    text: 'Profiles of the doctors who give consultations. The website does not show them at present.',
    before: 'consultations',
  },
  {
    key: 'appointments',
    label: 'Appointments',
    text: 'Booked consultations. Shoppers cannot book one on the website at present.',
    before: 'consultations',
  },
  {
    key: 'prescriptions',
    label: 'Prescriptions',
    text: 'Prescriptions that were uploaded to the older website. Those sent on WhatsApp are under Orders.',
    before: 'consultations',
  },
  {
    key: 'blogs',
    label: 'Blog articles',
    text: 'Write articles. The website has no blog pages at present, so shoppers will not see them.',
  },
  {
    key: 'bundles',
    label: 'Bundle offers',
    text: 'Group products under one price. The website does not show bundles at present.',
  },
  {
    key: 'partners',
    label: 'Delivery partners',
    text: 'A list of delivery agents with their contact numbers.',
  },
  {
    key: 'teamChat',
    label: 'Team chat',
    text: 'Messages between staff members.',
  },
  {
    key: 'warehouses',
    label: 'More than one storeroom',
    text: 'Keep stock in several places and move it between them.',
  },
  {
    key: 'shipping',
    label: 'Courier cost calculator',
    text: 'Courier rates and box sizes, with an estimate on each order.',
  },
  {
    key: 'stockReports',
    label: 'Purchase and expiry reports',
    text: 'Older reports on purchases, GST paid and ageing stock. They do not include sales.',
  },
];

/** `saved` is the stored choice. */
export function isScreenOn(saved, key) {
  const before = EXTRA_SCREENS.find((screen) => screen.key === key)?.before;
  return (saved[key] ?? saved[before]) === true;
}
