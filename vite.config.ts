import playgamaBridge from '@playgama/bridge/vite';
import { defineConfig } from 'vitest/config';
import pkg from './package.json';

// Playgama serves the build from a sub-path, so every asset URL is relative.
// Bridge is shipped inside the build (mode 'local'): nothing loads from a CDN (Playgama rule 1.2.5).
export default defineConfig({
  base: './',
  define: { __GAME_VERSION__: JSON.stringify(pkg.version) },
  plugins: [playgamaBridge({ mode: 'local' })],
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
