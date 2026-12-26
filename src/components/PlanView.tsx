import { useState } from 'react';
import { buildEvents } from '../lib/events';
import { clock, day } from '../lib/format';
import { allSteps, doneSteps, prepSteps, type Plan } from '../lib/schedule';
import { MINUTE } from '../lib/session';
import type { Kitchen, Menu } from '../types';
import { BusyChart } from './BusyChart';
import { Timeline } from './Timeline';

interface Props {
  menu: Menu;
  plan: Plan;
  onMenuChange: (menu: Menu) => void;
  kitchen: Kitchen;
  onStart: (serveAt: number, hot: string[]) => void;
}

export function PlanView({ menu, plan, kitchen, onStart, onMenuChange }: Props) {
  const [hot, setHot] = useState<string[]>([]);
  const [view, setView] = useState<'timeline' | 'appliances' | 'busy' | 'list'>('timeline');
  const serveAt = new Date(menu.serveAt).getTime();
  const tasks = plan.tasks.map((t) => ({ ...t, start: serveAt + t.start * MINUTE, end: serveAt + t.end * MINUTE }));
  const events = buildEvents(tasks, serveAt, kitchen, MINUTE, hot);
  const done = doneSteps(menu);
  const tick = (id: string, ticked: boolean) => {
    const ids = ticked ? [...done, id] : [...done].filter((d) => d !== id);
    onMenuChange({ ...menu, done: { serveAt: menu.serveAt, ids } });
  };
  const setFirst = (stepId: string, first: boolean) =>
    onMenuChange({
      ...menu,
      dishes: menu.dishes.map((d) => ({ ...d, steps: d.steps.map((s) => (s.id === stepId ? { ...s, first } : s)) })),
    });
  const prep = menu.dishes.flatMap((d) => prepSteps(d).map((step) => ({ step, dish: d.name })));
  const chosen = prep.filter((p) => p.step.first).length;
  const chooser = prep.length > 0 && (
    <details className="card">
      <summary>
        Choose what to prep first <small>{menu.prepFirst ? 'All' : chosen || ''}</small>
      </summary>
      <p className="note">
        Ticked jobs are done before cooking starts. The rest are done just before they're needed, while other things
        cook.
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={!!menu.prepFirst}
          onChange={(e) => onMenuChange({ ...menu, prepFirst: e.target.checked })}
        />
        <strong>Do all prep first</strong>
      </label>
      {prep.map(({ step, dish }) => (
        <label key={step.id} className="check">
          <input
            type="checkbox"
            disabled={menu.prepFirst}
            checked={menu.prepFirst || !!step.first}
            onChange={(e) => setFirst(step.id, e.target.checked)}
          />
          {dish}: {step.name}
        </label>
      ))}
    </details>
  );
  const checklist = (
    <details className="card">
      <summary>
        Already done something? <small>{done.size ? `${done.size} ticked` : ''}</small>
      </summary>
      <p className="note">Ticked steps are left out of this meal's plan.</p>
      {menu.dishes.map((dish) => (
        <fieldset key={dish.id}>
          <legend>{dish.name}</legend>
          {allSteps(dish).map((s) => (
            <label key={s.id} className={done.has(s.id) ? 'check ticked' : 'check'}>
              <input type="checkbox" checked={done.has(s.id)} onChange={(e) => tick(s.id, e.target.checked)} />
              {s.name}
            </label>
          ))}
        </fieldset>
      ))}
    </details>
  );
  if (!tasks.length) {
    return done.size ? (
      <>
        <p className="card">Everything is ticked off.</p>
        {checklist}
      </>
    ) : (
      <p className="card">Add a dish with at least one step to see the plan.</p>
    );
  }

  const first = events[0].at;
  const firstFood = Math.min(...tasks.map((t) => t.start));
  const preheatFirst = events[0].kind === 'heat' && first < firstFood;
  const ovens = kitchen.filter((a) => a.type === 'oven' && tasks.some((t) => t.applianceId === a.id));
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
        {ovens.map(({ id, name }) => (
          <label key={id} className="check">
            <input
              type="checkbox"
              checked={hot.includes(id)}
              onChange={(e) => setHot(e.target.checked ? [...hot, id] : hot.filter((h) => h !== id))}
            />
            {name} is already on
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
            <button className="primary" onClick={() => onStart(earliest, hot)}>
              Start now, serve at {clock(earliest)}
            </button>
            <button className="quiet" onClick={() => onStart(serveAt, hot)}>
              Start anyway and catch up
            </button>
          </>
        ) : (
          <button className="primary" onClick={() => onStart(serveAt, hot)}>
            Start cooking mode
          </button>
        )}
      </div>

      {chooser}
      {checklist}

      <div className="row">
        {(['timeline', 'appliances', 'busy', 'list'] as const).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
            {{ timeline: 'Timeline', appliances: 'Appliances', busy: 'Busy times', list: 'List' }[v]}
          </button>
        ))}
      </div>

      {(view === 'timeline' || view === 'appliances') && (
        <Timeline
          tasks={tasks}
          events={events}
          serveAt={serveAt}
          kitchen={kitchen}
          by={view === 'appliances' ? 'appliance' : 'dish'}
        />
      )}

      {view === 'busy' && <BusyChart events={events} tasks={tasks} />}

      {view === 'list' && (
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
      )}
    </>
  );
}
