import { describe, expect, it } from 'vitest';
import { THEMES } from './themes';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(THEMES)('$name theme', ({ colours: c }) => {
  it('keeps text readable', () => {
    const pairs = [
      [c.text, c.bg], [c.text, c.card], [c.text, c.alarm], [c.muted, c.bg], [c.muted, c.card], [c.muted, c.alarm],
      [c.onAccent, c.accent], [c.strong, c.bg], [c.ok, c.card], [c.warn, c.card],
    ];
    for (const [fg, bg] of pairs) expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});
