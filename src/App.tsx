import { useMemo, useState } from 'react';
import { CookView } from './components/CookView';
import { MenuEditor } from './components/MenuEditor';
import { PlanView } from './components/PlanView';
import { christmasMenu } from './lib/christmas';
import { unlockAudio } from './lib/device';
import { buildPlan } from './lib/schedule';
import { startSession, type Session } from './lib/session';
import { useStored } from './lib/storage';
import type { Menu } from './types';

export function App() {
  const [menu, setMenu] = useStored<Menu>('dinner-bell:menu', christmasMenu);
  const [session, setSession] = useStored<Session | null>('dinner-bell:session', () => null);
  const [tab, setTab] = useState<'menu' | 'plan'>('menu');
  const plan = useMemo(() => buildPlan(menu.dishes, menu.kitchen), [menu.dishes, menu.kitchen]);

  return (
    <main>
      <header>
        <h1>🔔 Dinner Bell</h1>
        {!session && (
          <nav>
            {(['menu', 'plan'] as const).map((t) => (
              <button key={t} aria-current={tab === t} onClick={() => setTab(t)}>
                {t === 'menu' ? 'Menu' : 'Plan'}
              </button>
            ))}
          </nav>
        )}
      </header>

      {session ? (
        <CookView session={session} onChange={setSession} onStop={() => setSession(null)} />
      ) : tab === 'menu' ? (
        <MenuEditor menu={menu} onChange={setMenu} />
      ) : (
        <PlanView
          menu={menu}
          plan={plan}
          onStart={(serveAt) => {
            unlockAudio();
            window.scrollTo(0, 0);
            setSession(startSession(plan.tasks, serveAt, menu.kitchen));
          }}
        />
      )}
    </main>
  );
}
