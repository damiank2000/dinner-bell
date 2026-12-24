import { useEffect, useRef, useState } from 'react';
import type { KitchenEvent } from '../lib/events';
import { clock } from '../lib/format';
import { APPLIANCE_TYPES, placeLabel } from '../lib/kitchen';
import { MINUTE } from '../lib/session';
import { applianceUsage, usageSummary } from '../lib/usage';
import type { Kitchen, Task } from '../types';

interface Props {
  /** Start and end in epoch ms. */
  tasks: Task[];
  events: KitchenEvent[];
  serveAt: number;
  kitchen: Kitchen;
  now?: number;
  /** What each row shows: a dish, or a piece of equipment. */
  by?: 'dish' | 'appliance';
}

/** Zoomed-in width of one minute, in pixels. */
const ZOOM_PX = 7;

export function Timeline({ tasks, events, serveAt, kitchen, now, by = 'dish' }: Props) {
  const [zoomed, setZoomed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const from = Math.min(...events.map((e) => e.at));
  const to = Math.max(serveAt, ...tasks.map((t) => t.end));
  const span = to - from;
  const at = (ms: number) => `${((ms - from) / span) * 100}%`;
  const wide = (ms: number) => `${(ms / span) * 100}%`;

  const step = (zoomed ? 15 : span > 150 * MINUTE ? 60 : 20) * MINUTE;
  // Round to whole clock times in this time zone.
  const offset = new Date(from).getTimezoneOffset() * MINUTE;
  const ticks: number[] = [];
  for (let t = Math.ceil((from - offset) / step) * step + offset; t <= to; t += step) ticks.push(t);

  const dishes = [...new Set(tasks.map((t) => t.dishId))];
  interface Row {
    id: string;
    name: string;
    note?: string;
    lanes: Task[][];
  }
  const rows: Row[] =
    by === 'appliance'
      ? applianceUsage(tasks, kitchen).map((usage) => ({
          id: usage.appliance.id,
          name: usage.appliance.name,
          note: usageSummary(usage),
          lanes: usage.lanes,
        }))
      : [
          { id: 'hands', name: 'You (hands-on)', lanes: [tasks.filter((t) => t.step.handsOn)] },
          ...dishes.map((id) => {
            const own = tasks.filter((t) => t.dishId === id);
            return { id, name: own[0].dishName, lanes: [own] };
          }),
        ];
  const used = [...new Set(tasks.map((t) => t.step.appliance))];
  const chosen = tasks.find((t) => t.step.id === selected);
  const showNow = now !== undefined && now >= from && now <= to;

  // When zooming in during a cook, bring the present into view.
  useEffect(() => {
    const el = scroller.current;
    if (el && zoomed && now !== undefined) el.scrollLeft = ((now - from) / span) * el.scrollWidth - el.clientWidth / 3;
  }, [zoomed]);

  return (
    <div className="card gantt">
      <div className="row">
        <button aria-pressed={!zoomed} onClick={() => setZoomed(false)}>
          Whole meal
        </button>
        <button aria-pressed={zoomed} onClick={() => setZoomed(true)}>
          Zoom in
        </button>
      </div>

      <div className="gantt-scroll" ref={scroller}>
        <div className="gantt-chart" style={{ width: zoomed ? `${(span / MINUTE) * ZOOM_PX}px` : '100%' }}>
          <div className="gantt-axis">
            {/* A label at the far right is pulled inwards so it isn't cut off. */}
            {ticks.map((t) => (
              <span key={t} className={t - from > span * 0.95 ? 'last' : undefined} style={{ left: at(t) }}>
                {clock(t)}
              </span>
            ))}
          </div>

          <div className="gantt-body">
            {ticks.map((t) => (
              <i key={t} className="gantt-grid" style={{ left: at(t) }} />
            ))}
            {showNow && <i className="gantt-now" style={{ left: at(now) }} title="Now" />}

            {rows.map((row) => (
              <div key={row.id} className={row.id === 'hands' ? 'gantt-row hands' : 'gantt-row'}>
                <div className="gantt-name">
                  {row.name}
                  {row.note && <small>{row.note}</small>}
                </div>
                {row.lanes.map((lane, i) => (
                  <div key={i} className={by === 'appliance' ? 'gantt-track lane' : 'gantt-track'}>
                    {lane.map((t) => {
                      const heat = row.id !== 'hands' && events.find((e) => e.id === `${t.step.id}:heat`);
                      const label = `${t.dishName}: ${t.step.name}, ${clock(t.start)} to ${clock(t.end)}`;
                      // On an appliance, which dish it is matters most; show it where there's room.
                      const roomy = zoomed || t.end - t.start > span * 0.12;
                      const text = by === 'appliance' ? roomy && t.dishName : zoomed && t.step.name;
                      return (
                        <span key={t.step.id}>
                          {heat && heat.at < t.start && (
                            <i className="gantt-heat" style={{ left: at(heat.at), width: wide(t.start - heat.at) }} />
                          )}
                          <button
                            className={`gantt-bar ${t.step.appliance}`}
                            style={{ left: at(t.start), width: wide(t.end - t.start) }}
                            aria-label={label}
                            aria-pressed={selected === t.step.id}
                            title={label}
                            onClick={() => setSelected(t.step.id)}
                          >
                            {text}
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="gantt-detail" aria-live="polite">
        {chosen ? (
          <>
            <strong>
              {chosen.dishName}: {chosen.step.name}
            </strong>
            <small>
              {[`${clock(chosen.start)}–${clock(chosen.end)}`, placeLabel(chosen, kitchen)].filter(Boolean).join(' · ')}
            </small>
          </>
        ) : (
          <small>Tap a bar to see what it is.</small>
        )}
      </p>

      <ul className="gantt-legend">
        {used.filter((type) => by === 'dish' || type !== 'none').map((type) => (
          <li key={type}>
            <i className={`gantt-key ${type}`} />
            {type === 'none' ? 'Worktop' : APPLIANCE_TYPES[type].label}
          </li>
        ))}
        {events.some((e) => e.kind === 'heat') && (
          <li>
            <i className="gantt-key heat" />
            Preheating
          </li>
        )}
      </ul>
    </div>
  );
}
