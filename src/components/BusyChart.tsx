import { useState } from 'react';
import { busySlots, cookJobs } from '../lib/busy';
import type { KitchenEvent } from '../lib/events';
import { clock } from '../lib/format';
import type { Task } from '../types';

const count = (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`;

export function BusyChart({ events, tasks }: { events: KitchenEvent[]; tasks: Task[] }) {
  const { minutes, slots } = busySlots(cookJobs(events, tasks));
  /** The start of the tapped slot. Until one is tapped, the busiest is shown. */
  const [tapped, setTapped] = useState<number | null>(null);
  if (!slots.length) return null;

  const most = Math.max(...slots.map((s) => s.jobs.length));
  const busiest = slots.find((s) => s.jobs.length === most)!;
  const shown = slots.find((s) => s.from === tapped) ?? busiest;
  const when = (s: { from: number; to: number }) => `${clock(s.from)} to ${clock(s.to)}`;
  // A label every so many bars, enough apart not to collide.
  const every = Math.ceil(slots.length / 5);

  return (
    <div className="card busy">
      <p>
        <strong>Busiest: {when(busiest)}</strong>, {count(most)}
      </p>
      <p className="note">Things wanting you in each {minutes} minutes. Tap a bar to see them.</p>
      <div className="busy-plot">
        {[most, 0].map((n) => (
          <div key={n} className="busy-line" style={{ bottom: `${(n / most) * 100}%` }}>
            <span>{n}</span>
          </div>
        ))}
        <div className="busy-bars">
          {slots.map((s) => (
            <button
              key={s.from}
              aria-label={`${when(s)}: ${count(s.jobs.length)}`}
              title={`${when(s)}: ${count(s.jobs.length)}`}
              aria-pressed={s === shown}
              onClick={() => setTapped(s.from)}
            >
              <i style={{ height: `${(s.jobs.length / most) * 100}%` }} />
            </button>
          ))}
        </div>
      </div>
      <div className="busy-times" aria-hidden="true">
        {slots.map((s, i) => (
          <span key={s.from}>{i % every === 0 && <b>{clock(s.from)}</b>}</span>
        ))}
      </div>
      <h3>
        {when(shown)}: {count(shown.jobs.length)}
      </h3>
      <ul>
        {shown.jobs.map((j, i) => (
          <li key={i}>
            <time>{clock(j.from)}</time> {j.title}
          </li>
        ))}
      </ul>
    </div>
  );
}
