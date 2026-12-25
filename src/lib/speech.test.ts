import { describe, expect, it } from 'vitest';
import { speakingMs, spokenText } from './speech';

describe('spoken alerts', () => {
  it('reads temperatures and dish names naturally', () => {
    expect(spokenText(['Set Oven 2 to 200°C', 'Roast beef: Sear'])).toBe('Set Oven 2 to 200 degrees. Roast beef, Sear.');
  });

  it('allows longer for more words', () => {
    expect(speakingMs('one two three four')).toBeGreaterThan(speakingMs('one'));
  });
});
