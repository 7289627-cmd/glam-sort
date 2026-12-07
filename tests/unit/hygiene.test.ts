import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const lines = (f: string): number => readFileSync(f, 'utf8').trimEnd().split('\n').length;
const SRC = walk('src');
const HATCH = new RegExp(['eslint', '-disable|@ts-(ignore|expect-error|nocheck)'].join(''));
const LOCKS = {
  'eslint.config.mjs': '5a0b5b35df285816b22af33a08e423cc631da2a8f8cec3b96b5d0a6b892bd135',
  'tsconfig.json': '7235bcbc03589eb2d9aa0fd72e3dee81825ef15a64709db990e7132d732912c1',
} as const;

test('LOC: every src file <= 250 and src total <= 2,600', () => {
  for (const f of SRC) expect(lines(f), f).toBeLessThanOrEqual(250);
  expect(SRC.reduce((n, f) => n + lines(f), 0)).toBeLessThanOrEqual(2600);
});

test('zero escape hatches in src/, tests/, scripts/', () => {
  expect([...SRC, ...walk('tests'), ...walk('scripts')].filter((f) => HATCH.test(readFileSync(f, 'utf8')))).toEqual([]);
});

test('zero stickers: each case ships exactly its 6 painted images', () => {
  expect(existsSync('public/shared')).toBe(false);
  for (const c of readdirSync('public/cases')) {
    expect(readdirSync(join('public/cases', c)).sort()).toEqual([
      'depth.webp',
      'open-1.webp',
      'open-2.webp',
      'open-3.webp',
      'plate.webp',
      'uv.webp',
    ]);
  }
});

test('guardrail files are hash-locked', () => {
  for (const [file, hash] of Object.entries(LOCKS)) {
    expect(createHash('sha256').update(readFileSync(file)).digest('hex'), file).toBe(hash);
  }
});
