import { useState } from 'react';
import { buildEvents } from '../lib/events';
import { clock, day } from '../lib/format';
import type { Plan } from '../lib/schedule';
import { MINUTE } from '../lib/session';
import type { Menu } from '../types';

interface Props {
  menu: Menu;
  plan: Plan;
  onStart: (serveAt: number, hotOvens: number[]) => void;
}

export function PlanView({ menu, plan, onStart }: Props) {
  const [hotOvens, setHotOvens] = useState<number[]>([]);
  const serveAt = new Date(menu.serveAt).getTime();
  const tasks = plan.tasks.map((t) => ({ ...t, start: serveAt + t.start * MINUTE, end: serveAt + t.end * MINUTE }));
  const events = buildEvents(tasks, serveAt, menu.kitchen, MINUTE, hotOvens);
  if (!tasks.length) return <p className="card">Add a dish with at least one step to see the plan.</p>;

  const first = events[0].at;
  const firstFood = Math.min(...tasks.map((t) => t.start));
  const preheatFirst = events[0].kind === 'heat' && first < firstFood;
  const ovens = [...new Set(tasks.filter((t) => t.step.appliance === 'oven').map((t) => t.unit!))].sort();
  const late = first < Date.now() - MINUTE;
  // Earliest serving time if cooking started a minute from now, rounded up to 5 minutes.
  const earliest = Math.ceil((Date.now() + MINUTE + (serveAt - first)) / (5 * MINUTE)) * 5 * MINUTE;

  return (
    <>
      <div className="card">
        <p className="big">
          {preheatFirst ? 'Oven on at' : 'Start at'} {clock(first)} <small>{day(first)}</small>
        </p>
        {preheatFirst && (
          <p>
            <strong>Start cooking at {clock(firstFood)}</strong>
          </p>
        )}
        <p>
          Serving at {clock(serveAt)}, {day(serveAt)}
        </p>
        {ovens.map((oven) => (
          <label key={oven} className="check">
            <input
              type="checkbox"
              checked={hotOvens.includes(oven)}
              onChange={(e) =>
                setHotOvens(e.target.checked ? [...hotOvens, oven] : hotOvens.filter((o) => o !== oven))
              }
            />
            Oven {oven + 1} is already on
          </label>
        ))}
        {plan.warnings.map((w) => (
          <p key={w} className="warn">
            {w}
          </p>
        ))}
        {late ? (
          <>
            <p className="warn">That start time has passed. The soonest you can serve is {clock(earliest)}.</p>
            <button className="primary" onClick={() => onStart(earliest, hotOvens)}>
              Start now, serve at {clock(earliest)}
            </button>
            <button className="quiet" onClick={() => onStart(serveAt, hotOvens)}>
              Start anyway and catch up
            </button>
          </>
        ) : (
          <button className="primary" onClick={() => onStart(serveAt, hotOvens)}>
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
