import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  test: {
    environment: 'node',
    pool: 'forks',
    isolate: true,
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});

