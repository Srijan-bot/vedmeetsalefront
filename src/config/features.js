/**
 * Admin screens the shop does not need day to day. All of them start switched off.
 * An admin turns one on under Settings > Extra screens; its code and data are kept either way.
 *
 * The choice is stored as JSON in site_settings, under this key: { "blogs": true }
 */
export const FEATURES_KEY = 'admin_features';

export const EXTRA_SCREENS = [
  {
    key: 'consultations',
    label: 'Doctors, appointments and prescriptions',
    text: 'For online consultations. The website does not offer them at present.',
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
