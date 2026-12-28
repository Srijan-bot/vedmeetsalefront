import { supabase } from '@/lib/supabase';
import { unwrap, unwrapOr } from './query';

/**
 * site_settings is a key/value table with two formats:
 *   plain text - getSiteSettings / updateSiteSettings (contact details, maintenance_mode...)
 *   JSON       - getSetting / saveSetting (shipping rates, packaging boxes...)
 */
const toSettings = (rows) => Object.fromEntries(rows.map(({ key, value }) => [key, value]));
const readSettings = () => supabase.from('site_settings').select('*');

export async function getSiteSettings() {
  return toSettings(unwrapOr([], 'settings', await readSettings()));
}

/** For the settings form and the shop's saved copy: an error when they cannot be read, so that blanks never replace them. */
export async function getSiteSettingsToEdit() {
  return toSettings(unwrap(await readSettings()));
}

/** `changes` is { key: text }. All of them are saved, or none. */
export async function updateSiteSettings(changes) {
  const rows = Object.entries(changes).map(([key, value]) => ({ key, value }));
  if (rows.length) unwrap(await supabase.from('site_settings').upsert(rows));
}

export async function getSetting(key) {
  const row = unwrapOr(
    null,
    `setting ${key}`,
    await supabase.from('site_settings').select('value').eq('key', key).maybeSingle(),
  );
  return row?.value ? JSON.parse(row.value) : null;
}

export async function saveSetting(key, value) {
  await updateSiteSettings({ [key]: JSON.stringify(value) });
}
