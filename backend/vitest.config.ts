import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Database tests start PGlite and run every migration in their hooks,
    // which takes more than the default 10 s on a busy machine.
    hookTimeout: 30_000,
    include: ['**/*.spec.ts'],
  },
});
