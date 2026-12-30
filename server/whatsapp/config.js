/** The only file that reads the server's secrets. They are set in the Supabase dashboard and never reach a browser. */
const read = (name) => Deno.env.get(name)?.trim() || null;

/** Newer Supabase projects give the server its keys as { "default": "sb_secret_..." }. */
function readServiceKey() {
  try {
    const keys = JSON.parse(read('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? Object.values(keys)[0] ?? read('SUPABASE_SERVICE_ROLE_KEY');
  } catch {
    return read('SUPABASE_SERVICE_ROLE_KEY');
  }
}

const META_URL = 'https://graph.facebook.com/v27.0';

export const config = {
  supabaseUrl: read('SUPABASE_URL'),
  serviceKey: readServiceKey(),
  token: read('WHATSAPP_TOKEN'),
  phoneId: read('WHATSAPP_PHONE_ID'),
  businessId: read('WHATSAPP_BUSINESS_ID'),
  appSecret: read('WHATSAPP_APP_SECRET'),
  verifyToken: read('WHATSAPP_VERIFY_TOKEN'),
  // Only for a provider that passes on Meta's own format, such as 360dialog.
  apiUrl: (read('WHATSAPP_API_URL') ?? META_URL).replace(/\/+$/, ''),
  isMeta: !read('WHATSAPP_API_URL') || read('WHATSAPP_API_URL').includes('graph.facebook.com'),
  keyHeader: read('WHATSAPP_KEY_HEADER'),
};

/** The secrets that still have to be set, by name. */
export const getMissingSecrets = () =>
  [
    ['WHATSAPP_TOKEN', config.token],
    ['WHATSAPP_VERIFY_TOKEN', config.verifyToken],
    ...(config.isMeta ? [['WHATSAPP_PHONE_ID', config.phoneId], ['WHATSAPP_BUSINESS_ID', config.businessId], ['WHATSAPP_APP_SECRET', config.appSecret]] : []),
  ].filter(([, value]) => !value).map(([name]) => name);
