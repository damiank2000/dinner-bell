import { buildEvents } from '../lib/events';
import { clock, day } from '../lib/format';
import type { Plan } from '../lib/schedule';
import { MINUTE } from '../lib/session';
import type { Menu } from '../types';

interface Props {
  menu: Menu;
  plan: Plan;
  onStart: (serveAt: number) => void;
}

export function PlanView({ menu, plan, onStart }: Props) {
  const serveAt = new Date(menu.serveAt).getTime();
  const tasks = plan.tasks.map((t) => ({ ...t, start: serveAt + t.start * MINUTE, end: serveAt + t.end * MINUTE }));
  const events = buildEvents(tasks, serveAt, menu.kitchen, MINUTE);
  if (!tasks.length) return <p className="card">Add a dish with at least one step to see the plan.</p>;

  const first = events[0].at;
  const late = first < Date.now() - MINUTE;
  // Earliest serving time if cooking started a minute from now, rounded up to 5 minutes.
  const earliest = Math.ceil((Date.now() + MINUTE + (serveAt - first)) / (5 * MINUTE)) * 5 * MINUTE;

  return (
    <>
      <div className="card">
        <p className="big">
          Start at {clock(first)} <small>{day(first)}</small>
        </p>
        <p>
          Serving at {clock(serveAt)}, {day(serveAt)}
        </p>
        {plan.warnings.map((w) => (
          <p key={w} className="warn">
            {w}
          </p>
        ))}
        {late ? (
          <>
            <p className="warn">That start time has passed. The soonest you can serve is {clock(earliest)}.</p>
            <button className="primary" onClick={() => onStart(earliest)}>
              Start now, serve at {clock(earliest)}
            </button>
            <button className="quiet" onClick={() => onStart(serveAt)}>
              Start anyway and catch up
            </button>
          </>
        ) : (
          <button className="primary" onClick={() => onStart(serveAt)}>
            Start cooking mode
          </button>
        )}
      </div>

      <ol className="timeline">
        {events.map((e) => (
          <li key={e.id} className={e.kind}>
            <time>{clock(e.at)}</time>
            <div>
              <strong>{e.title}</strong>
              <small>{e.detail}</small>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
