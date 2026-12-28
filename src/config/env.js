/**
 * The only file that reads import.meta.env.
 * Every value here ends up in the public JavaScript bundle.
 */
export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY?.trim(),
  geminiApiKey: import.meta.env.VITE_GEMINI_API_KEY,
  mapTilerKey: import.meta.env.VITE_MAPTILER_KEY,
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER || '918115087103',
  phoneNumber: import.meta.env.VITE_PHONE_NUMBER || '+918115087103',
};
