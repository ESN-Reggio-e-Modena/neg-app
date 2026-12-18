import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../scripts/grant-admin.mjs', import.meta.url));
const ROOT = fileURLToPath(new URL('..', import.meta.url));

function run(...args: string[]) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 10000,
    env: { ...process.env, FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:1' },
  });
}

describe('scripts/grant-admin.mjs', () => {
  it('--help exits 0 and explains usage without touching anything', () => {
    const r = run('--help');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('admin');
    expect(r.stdout).toContain('--emulator');
  });

  it('rejects missing flag values instead of falling back to .firebaserc', () => {
    for (const args of [['user@example.org', '--project'], ['user@example.org', '--email'], ['user@example.org', '--project', '--emulator']]) {
      const r = run(...args);
      expect(r.status, args.join(' ')).toBe(1);
      expect(r.stderr).toMatch(/Manca il valore per --(project|email)/);
    }
  });

  it('refuses the placeholder project demo-neg without --emulator', () => {
    const r = run('user@example.org', '--project', 'demo-neg');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('demo-neg');
  });

  it('with --emulator accepts the default demo-neg project and reports an unreachable emulator', () => {
    const r = run('user@example.org', '--emulator');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('emulatore Auth non raggiungibile');
  });
});
