import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import tailwind from '@tailwindcss/vite';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  site: 'https://sharko.icu',
  security: { checkOrigin: false },
  adapter: node({
    mode: 'middleware'
  }),
  integrations: [svelte()],
  vite: {
    plugins: [tailwind()]
  }
});
