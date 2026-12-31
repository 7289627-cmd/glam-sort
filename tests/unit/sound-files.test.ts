import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CLIPS } from '../../src/view/clips';

it('has a file for every sound, and no file that nothing plays', () => {
  const files = readdirSync(new URL('../../public/audio/', import.meta.url)).map((f) => f.replace('.mp3', ''));
  expect(files.toSorted()).toEqual([...CLIPS].toSorted());
});
