import { describe, expect, it } from 'vitest';
import { MINUTE, snooze, type Session } from './session';

const session: Session = { serveAt: 0, kitchen: [], tasks: [], acked: [] };

describe('snoozing', () => {
  it('brings each alert back five minutes later, without moving the meal', () => {
    const next = snooze(snooze(session, ['a'], 1000), ['b', 'c'], 2000);
    expect(next.snoozed).toEqual({ a: 1000 + 5 * MINUTE, b: 2000 + 5 * MINUTE, c: 2000 + 5 * MINUTE });
    expect(next.serveAt).toBe(session.serveAt);
  });
});
