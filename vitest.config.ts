import { defineConfig } from 'vitest/config';

// Standalone test config: deliberately does not load vite.config.ts so the
// PWA plugin is not part of the test run. No coverage or file reporters, so a
// test run writes nothing to tracked paths.
export default defineConfig({
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
