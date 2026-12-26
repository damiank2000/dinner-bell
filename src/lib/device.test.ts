import { describe, expect, it } from 'vitest';
import { repeatMs } from './device';

describe('how often an alert repeats', () => {
  it('depends on the style chosen', () => {
    expect([repeatMs('', 'gentle'), repeatMs('', 'normal'), repeatMs('', 'insistent')]).toEqual([120000, 30000, 5000]);
  });

  it('waits for a long message to be read out', () => {
    expect(repeatMs('word '.repeat(20).trim(), 'insistent')).toBeGreaterThan(10000);
  });
});
