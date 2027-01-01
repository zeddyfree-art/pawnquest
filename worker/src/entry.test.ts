import { describe, expect, it } from 'vitest';
import { parseEntry } from './entry';

const ok = { name: 'Ada', cls: 'ranger', rating: 640, peak: 700, wins: 3, draws: 0, losses: 1 };

describe('parseEntry', () => {
  it('keeps a good entry and drops unknown fields', () => {
    expect(parseEntry({ ...ok, extra: 1 })).toEqual(ok);
  });
  it('cleans the name', () => {
    expect(parseEntry({ ...ok, name: ' \u202eA\u0000da'.padEnd(40, 'x') })!.name).toBe('Adaxxxxxxxxxxxxx');
    expect(parseEntry({ ...ok, name: ' \u200b ' })).toBeNull();
  });
  it('refuses impossible values', () => {
    for (const bad of [null, 'x', { ...ok, cls: 'king' }, { ...ok, rating: 9999 }, { ...ok, rating: 640.5 }, { ...ok, wins: -1 }, { ...ok, peak: '700' }]) expect(parseEntry(bad)).toBeNull();
  });
});
