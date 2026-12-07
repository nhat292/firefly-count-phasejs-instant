import { defineConfig, type Plugin } from 'vitest/config';

/** Facebook's CDN serves the bundle without CORS headers: drop crossorigin so scripts and styles load normally. */
const noCrossorigin = (): Plugin => ({
  name: 'no-crossorigin',
  enforce: 'post',
  transformIndexHtml: (html) => html.replace(/\s+crossorigin(="[^"]*")?/g, '')
});

// Facebook Instant Games serve the bundle from a sub-path, so all asset URLs must be relative.
// File names are kept to lowercase letters, digits, dots and dashes so the Web Hosting upload accepts them.
export default defineConfig({
  base: './',
  plugins: [noCrossorigin()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    modulePreload: false,
    rolldownOptions: {
      output: {
        hashCharacters: 'hex',
        entryFileNames: 'assets/game-[hash].js',
        chunkFileNames: 'assets/chunk-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
});
