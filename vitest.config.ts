import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts so the PWA plugin is not loaded during tests.
export default defineConfig({
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.ts'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
