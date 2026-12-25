import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { readinessPlugin } from './scripts/preflight.mjs';
import { siteRedirects } from './scripts/site-redirects.mjs';

const site = 'https://optimalisering.oslo.no';

export default defineConfig({
  site,
  integrations: [siteRedirects(site)],
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss(), readinessPlugin()], server: { proxy: { '/api': 'http://127.0.0.1:4322' } } },
});
