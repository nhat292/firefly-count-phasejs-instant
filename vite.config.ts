import { defineConfig } from 'vitest/config';

// Facebook Instant Games serve the bundle from a sub-path, so all asset URLs must be relative.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
});
