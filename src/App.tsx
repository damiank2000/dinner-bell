import { useMemo, useState } from 'react';
import { CookView } from './components/CookView';
import { MenuEditor } from './components/MenuEditor';
import { MenuPicker } from './components/MenuPicker';
import { PlanView } from './components/PlanView';
import { unlockAudio } from './lib/device';
import { initialLibrary, type Library } from './lib/menus';
import { buildPlan } from './lib/schedule';
import { startSession, type Session } from './lib/session';
import { readStored, useStored } from './lib/storage';
import type { Menu } from './types';

export function App() {
  const [library, setLibrary] = useStored<Library>('dinner-bell:menus', () =>
    initialLibrary(readStored<Menu>('dinner-bell:menu')),
  );
  const { menu } = library.menus.find((m) => m.id === library.current) ?? library.menus[0];
  const setMenu = (next: Menu) =>
    setLibrary({ ...library, menus: library.menus.map((m) => (m.menu === menu ? { ...m, menu: next } : m)) });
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
        <>
          <MenuPicker library={library} onChange={setLibrary} />
          <MenuEditor key={library.current} menu={menu} onChange={setMenu} />
        </>
      ) : (
        <PlanView
          key={library.current}
          menu={menu}
          plan={plan}
          onStart={(serveAt, hotOvens) => {
            unlockAudio();
            window.scrollTo(0, 0);
            setSession(startSession(plan.tasks, serveAt, menu.kitchen, hotOvens));
          }}
        />
      )}
    </main>
  );
}
