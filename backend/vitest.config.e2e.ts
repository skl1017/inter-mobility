import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Database tests start PGlite and run every migration in their hooks,
    // which takes more than the default 10 s on a busy machine.
    hookTimeout: 30_000,
    include: ['**/*.e2e-spec.ts'],
  },
});
