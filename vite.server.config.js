import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

/**
 * Builds server/whatsapp into the one file that Supabase runs: supabase/functions/whatsapp/index.ts.
 * It uses the same rules and services as the website. Two files are swapped: the server has its own database key,
 * and no signed-in user.
 */
const toPath = (path) => fileURLToPath(new URL(path, import.meta.url));
const SWAPS = {
  [toPath('./src/lib/supabase.js')]: toPath('./server/whatsapp/db.js'),
  [toPath('./src/services/auth.js')]: toPath('./server/whatsapp/noUser.js'),
};
const tidy = (path) => path.replaceAll('\\', '/').toLowerCase();

const swapFiles = {
  name: 'swap-files-for-the-server',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const found = await this.resolve(source, importer, { ...options, skipSelf: true });
    const swap = found && Object.entries(SWAPS).find(([path]) => tidy(path) === tidy(found.id));
    return swap ? swap[1] : found;
  },
};

// Tests bring the library along instead of fetching it.
const isTest = process.env.WHATSAPP_TEST_BUILD;
const LIBRARY = '@supabase/supabase-js';

export default defineConfig({
  configFile: false,
  publicDir: false,
  plugins: [swapFiles],
  resolve: { alias: { '@': toPath('./src') } },
  build: {
    target: 'esnext',
    minify: false,
    emptyOutDir: false,
    outDir: isTest || toPath('./supabase/functions/whatsapp'),
    lib: { entry: toPath('./server/whatsapp/index.js'), formats: ['es'], fileName: () => 'index.ts' },
    rollupOptions: {
      external: isTest ? [] : [LIBRARY],
      output: {
        paths: { [LIBRARY]: `npm:${LIBRARY}@2.86.0` },
        banner: '// Made by "npm run build:whatsapp" from server/whatsapp. Change it there, not here.\n// @ts-nocheck',
      },
    },
  },
});
