import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// The last part of the version counts up with each deployment.
const [major, minor] = pkg.version.split('.');
const version = `${major}.${minor}.${process.env.GITHUB_RUN_NUMBER ?? 'dev'}`;

export default defineConfig({
  // Relative paths work under https://<user>.github.io/<repo>/.
  base: './',
  define: {
    __VERSION__: JSON.stringify(version),
    // The build runs moments before the deployment.
    __BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Include the font, so it's there offline.
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Dinner Bell',
        short_name: 'Dinner Bell',
        description: 'Plan a meal so everything is ready at once.',
        display: 'standalone',
        background_color: '#f4ebdc',
        theme_color: '#f4ebdc',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
});
