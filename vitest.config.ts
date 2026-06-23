import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: { include: ['lib/**/*.test.ts', 'app/**/*.test.ts', 'components/**/*.test.ts'], environment: 'node', passWithNoTests: true },
  resolve: { alias: { '@': resolve(__dirname, '.') } },
});
