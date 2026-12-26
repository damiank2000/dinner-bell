import { useEffect, useRef, useState } from 'react';
import { alertCook, audioReady, repeatMs, unlockAudio, useWakeLock, type AlertStyle } from '../lib/device';
import { buildEvents } from '../lib/events';
import { clock, countdown } from '../lib/format';
import { placeLabel } from '../lib/kitchen';
import { isDishUp } from '../lib/schedule';
import { cookingEndedBy, delayAll, extendTask, MINUTE, snooze, SNOOZE_MINUTES, type Session } from '../lib/session';
import { canSpeak, spokenText, stopSpeaking } from '../lib/speech';
import { AlertStylePicker } from './AlertStylePicker';
import { Timeline } from './Timeline';
import { Ingredients } from './Ingredients';
import type { Dish } from '../types';

const NEXT_COUNT = 5;

interface Props {
  session: Session;
  /** The menu being cooked, for its ingredient lists. */
  dishes: Dish[];
  onChange: (s: Session) => void;
  onStop: () => void;
  /** Read alerts out as well as ringing. */
  spoken: boolean;
  onSpokenChange: (spoken: boolean) => void;
  alertStyle: AlertStyle;
  onAlertStyleChange: (style: AlertStyle) => void;
}

export function CookView({ session, dishes, onChange, onStop, spoken, onSpokenChange, alertStyle, onAlertStyleChange }: Props) {
  const wake = useWakeLock();
  const [now, setNow] = useState(Date.now);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const events = buildEvents(session.tasks, session.serveAt, session.kitchen, MINUTE, session.hot);
  const acked = new Set(session.acked);
  const waiting = events.filter((e) => e.at <= now && !acked.has(e.id));
  const snoozedUntil = (id: string) => session.snoozed?.[id] ?? 0;
  const due = waiting.filter((e) => snoozedUntil(e.id) <= now);
  const snoozed = waiting.filter((e) => snoozedUntil(e.id) > now);
  const remaining = events.filter((e) => e.at > now && !acked.has(e.id));
  const upcoming = showAll ? remaining : remaining.slice(0, NEXT_COUNT);
  const ticked = events.filter((e) => acked.has(e.id));
  const running = session.tasks.filter((t) => !isDishUp(t.step) && t.start <= now && now < t.end);
  // Dishing up is shown as one job, from the first dish to the last.
  const dishUps = session.tasks.filter((t) => isDishUp(t.step));
  const current = dishUps.find((t) => t.start <= now && now < t.end);
  const dishingUp = current && dishUps
    .filter((t) => !t.justInTime === !current.justInTime)
    .reduce((a, b) => (a.end > b.end ? a : b));
  const finished = events.every((e) => acked.has(e.id));

  const dueKey = due.map((e) => e.id).join();
  // Ring until every due action is ticked off. Only something newly due rings at once, so
  // ticking off one of several doesn't set the bell off again.
  const words = spoken && dueKey ? spokenText(due.map((e) => e.title)) : '';
  const heard = useRef<string[]>([]);
  useEffect(() => {
    const ids = dueKey ? dueKey.split(',') : [];
    const fresh = ids.some((id) => !heard.current.includes(id));
    heard.current = ids;
    if (!ids.length) return;
    let cancel = fresh ? alertCook(words, alertStyle) : () => {};
    const timer = setInterval(() => {
      cancel();
      cancel = alertCook(words, alertStyle);
    }, repeatMs(words, alertStyle));
    return () => {
      clearInterval(timer);
      cancel();
      stopSpeaking();
    };
  }, [dueKey, words, alertStyle]);

  /** Turns sound on from a tap, and sounds the alert so it's heard straight away. */
  const sound = (text: string) => {
    unlockAudio();
    setTimeout(alertCook, 200, text, alertStyle);
  };

  const cookLonger = (stepId: string) => onChange(extendTask(session, stepId, 5, Date.now()));
  const ack = (id: string) => onChange({ ...session, acked: [...session.acked, id] });
  const undo = (id: string) => onChange({ ...session, acked: session.acked.filter((a) => a !== id) });

  return (
    <>
      <div className="card status">
        <p className="big">
          {finished ? 'Enjoy your dinner!' : now < session.serveAt ? countdown(session.serveAt - now) : 'Time to serve'}
        </p>
        <p>Serving at {clock(session.serveAt)}</p>
        {wake === 'on' ? (
          <p className="ok">Screen will stay on</p>
        ) : (
          <p className="warn">
            {wake === 'unsupported'
              ? "This browser can't keep the screen on. Turn auto-lock off in your phone's settings."
              : 'Screen lock not held. Tap anywhere. If this stays, turn off battery saver.'}
          </p>
        )}
        {!audioReady() && (
          <button className="primary" onClick={() => sound(words)}>
            Tap to turn sound on
          </button>
        )}
      </div>

      {due.length > 0 && (
        <section className="due" role="alert">
          <h2>Do now</h2>
          {due.map((e) => {
            // A combined dishing up covers several dishes, so has no one thing to give longer.
            const cooking = e.items ? undefined : cookingEndedBy(session, e.id);
            return (
              <div key={e.id} className="card alarm">
                <time>{clock(e.at)}</time>
                <strong>{e.title}</strong>
                <small>{e.items ? `${e.detail.split(' · ')[0]}. Tick each one as you go.` : e.detail}</small>
                {e.items?.map((item) => (
                  <label key={item.id} className="check">
                    <input
                      type="checkbox"
                      checked={acked.has(item.id)}
                      onChange={(event) => (event.target.checked ? ack(item.id) : undo(item.id))}
                    />
                    {item.name}
                  </label>
                ))}
                <button className="primary" onClick={() => ack(e.id)}>
                  Done
                </button>
                <button onClick={() => onChange(snooze(session, [e.id], Date.now()))}>Snooze {SNOOZE_MINUTES} min</button>
                {cooking && <button onClick={() => cookLonger(cooking.step.id)}>Cook 5 min longer</button>}
              </div>
            );
          })}
          {due.length > 1 && (
            <div className="row">
              <button onClick={() => onChange({ ...session, acked: [...session.acked, ...due.map((e) => e.id)] })}>
                All done
              </button>
              <button onClick={() => onChange(snooze(session, due.map((e) => e.id), Date.now()))}>Snooze all</button>
            </div>
          )}
        </section>
      )}

      {snoozed.length > 0 && (
        <section>
          <h2>Snoozed</h2>
          <ul className="timeline">
            {snoozed.map((e) => (
              <li key={e.id} className={e.kind}>
                <time>{countdown(snoozedUntil(e.id) - now)}</time>
                <div>
                  <strong>{e.title}</strong>
                  <small>{e.detail}</small>
                </div>
                <button className="tick" aria-label={`Done: ${e.title}`} onClick={() => ack(e.id)}>
                  ✓
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {upcoming.length > 0 && (
        <section>
          <h2>Next</h2>
          <ol className="timeline">
            {upcoming.map((e) => (
              <li key={e.id} className={e.kind}>
                <time>{countdown(e.at - now)}</time>
                <div>
                  <strong>{e.title}</strong>
                  <small>{e.detail}</small>
                </div>
                {e.kind !== 'serve' && (
                  <button className="tick" aria-label={`Already done: ${e.title}`} onClick={() => ack(e.id)}>
                    ✓
                  </button>
                )}
              </li>
            ))}
          </ol>
          {remaining.length > NEXT_COUNT && (
            <button aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show fewer' : `Show all ${remaining.length}`}
            </button>
          )}
        </section>
      )}

      {ticked.length > 0 && (
        <details className="card">
          <summary>
            Ticked off <small>{ticked.length}</small>
          </summary>
          <ul className="timeline">
            {ticked.map((e) => (
              <li key={e.id}>
                <time>{clock(e.at)}</time>
                <div>
                  <span className="ticked">{e.title}</span>
                </div>
                <button className="quiet tick" aria-label={`Undo: ${e.title}`} onClick={() => undo(e.id)}>
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {(running.length > 0 || dishingUp) && (
        <section>
          <h2>On the go</h2>
          {running.map((t) => (
            <div key={t.step.id} className="card running">
              <div>
                <strong>
                  {t.dishName}: {t.step.name}
                </strong>
                <small>{[`${countdown(t.end - now)} left`, placeLabel(t, session.kitchen)].filter(Boolean).join(' · ')}</small>
              </div>
              <button onClick={() => cookLonger(t.step.id)}>+5 min</button>
            </div>
          ))}
          {dishingUp && (
            <div className="card running">
              <div>
                <strong>Dishing up</strong>
                <small>{countdown(dishingUp.end - now)} left</small>
              </div>
              <button onClick={() => cookLonger(dishingUp.step.id)}>+5 min</button>
            </div>
          )}
        </section>
      )}

      {dishes.some((d) => d.ingredients?.length) && (
        <section className="card">
          {dishes.map(
            (d) => !!d.ingredients?.length && <Ingredients key={d.id} title={`${d.name}: ingredients`} items={d.ingredients} />,
          )}
        </section>
      )}

      <button aria-expanded={showTimeline} onClick={() => setShowTimeline(!showTimeline)}>
        {showTimeline ? 'Hide timeline' : 'Show timeline'}
      </button>
      {showTimeline && (
        <Timeline
          tasks={session.tasks}
          events={events}
          serveAt={session.serveAt}
          kitchen={session.kitchen}
          now={now}
        />
      )}

      <div className="row">
        <button onClick={() => onChange(delayAll(session, 5, Date.now()))}>Running late: push back 5 min</button>
        <button onClick={() => sound(spoken ? spokenText(['Roast potatoes: turn them over']) : '')}>
          Test the bell
        </button>
      </div>
      <AlertStylePicker value={alertStyle} onChange={onAlertStyleChange} />
      {canSpeak() && (
        <label className="check">
          <input type="checkbox" checked={spoken} onChange={(e) => onSpokenChange(e.target.checked)} />
          Read alerts aloud
        </label>
      )}
      <p className="note">Keep Dinner Bell open on screen and plugged in. It can't ring if you switch apps or lock the phone.</p>
      <button
        className="quiet"
        onClick={() => confirm('Stop cooking? Your ticks and any delays will be lost.') && onStop()}
      >
        Stop cooking
      </button>
    </>
  );
}
