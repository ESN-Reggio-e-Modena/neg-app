import { defineConfig } from 'vitest/config';

// Solo le prove delle regole con l'emulatore: `npm run test:rules` (non fanno parte di `npm test`).
export default defineConfig({
  test: { include: ['tests/rules/**/*.test.ts'], environment: 'node', testTimeout: 20000 },
});
