// Copies the canonical pure engine from ../lib/scoring into src/_shared so the
// Firebase deploy bundle is self-contained. Run before tsc. Do not edit _shared.
import { cp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../lib/scoring');
const dest = resolve(here, '../src/_shared');
await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });
await cp(src, dest, { recursive: true, filter: (p) => !p.endsWith('.test.ts') });
console.log('synced lib/scoring -> functions/src/_shared');
