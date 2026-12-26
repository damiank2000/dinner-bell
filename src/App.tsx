import { useLayoutEffect, useMemo, useState } from 'react';
import { KitchenPage } from './components/KitchenPage';
import { CookView } from './components/CookView';
import { MenuEditor } from './components/MenuEditor';
import { MenuPicker } from './components/MenuPicker';
import { PlanView } from './components/PlanView';
import { SettingsPage } from './components/SettingsPage';
import { ThemePicker } from './components/ThemePicker';
import { unlockAudio, type AlertStyle } from './lib/device';
import { buildKitchen, type OldKitchen } from './lib/kitchen';
import { initialLibrary, type Library } from './lib/menus';
import { buildPlan, doneSteps } from './lib/schedule';
import { startSession, upgradeSession, type Session } from './lib/session';
import { readStored, useStored } from './lib/storage';
import { applyTheme, findTheme } from './lib/themes';
import type { Dish, Kitchen, Menu } from './types';

/** Earlier versions kept the kitchen on each menu; start from the Christmas one. */
function savedKitchen(): Kitchen {
  type Old = Menu & { kitchen?: OldKitchen };
  const library = readStored<{ menus: { id: string; menu: Old }[] }>('dinner-bell:menus');
  const menu = library?.menus.find((m) => m.id === 'christmas') ?? library?.menus[0];
  return buildKitchen(menu?.menu.kitchen ?? readStored<Old>('dinner-bell:menu')?.kitchen);
}

export function App() {
  const [library, setLibrary] = useStored<Library>('dinner-bell:menus', () =>
    initialLibrary(readStored<Menu>('dinner-bell:menu')),
  );
  const { menu } = library.menus.find((m) => m.id === library.current) ?? library.menus[0];
  const setMenu = (next: Menu) =>
    setLibrary({ ...library, menus: library.menus.map((m) => (m.menu === menu ? { ...m, menu: next } : m)) });
  const [session, setSession] = useStored<Session | null>('dinner-bell:session', () => null, upgradeSession);
  const [kitchen, setKitchen] = useStored<Kitchen>('dinner-bell:kitchen', savedKitchen);
  const [savedDishes, setSavedDishes] = useStored<Dish[]>('dinner-bell:dishes', () => []);
  const [themeId, setThemeId] = useStored<string>('dinner-bell:theme', () => 'oat');
  const [spoken, setSpoken] = useStored<boolean>('dinner-bell:speak', () => true);
  const [alertStyle, setAlertStyle] = useStored<AlertStyle>('dinner-bell:alerts', () => 'normal');
  useLayoutEffect(() => applyTheme(findTheme(themeId)), [themeId]);
  const [tab, setTab] = useState<'menu' | 'plan' | 'kitchen' | 'settings'>('menu');
  const plan = useMemo(
    () => buildPlan(menu.dishes, kitchen, menu.toTable, doneSteps(menu), menu.prepFirst),
    [menu, kitchen],
  );

  return (
    <main>
      <header>
        <h1>🔔 Dinner Bell</h1>
        {!session && (
          <nav>
            {(['menu', 'plan', 'kitchen', 'settings'] as const).map((t) => (
              <button key={t} aria-current={tab === t} onClick={() => setTab(t)}>
                {{ menu: 'Menu', plan: 'Plan', kitchen: 'Your kitchen', settings: 'Settings' }[t]}
              </button>
            ))}
          </nav>
        )}
      </header>

      {session ? (
        <CookView
          session={session}
          dishes={menu.dishes}
          onChange={setSession}
          onStop={() => setSession(null)}
          spoken={spoken}
          onSpokenChange={setSpoken}
          alertStyle={alertStyle}
          onAlertStyleChange={setAlertStyle}
        />
      ) : tab === 'settings' ? (
        <SettingsPage
          spoken={spoken}
          onSpokenChange={setSpoken}
          alertStyle={alertStyle}
          onAlertStyleChange={setAlertStyle}
          data={{ library, kitchen, savedDishes, theme: themeId }}
          onImport={(data) => {
            setLibrary(data.library);
            setKitchen(data.kitchen);
            setSavedDishes(data.savedDishes);
            setThemeId(data.theme);
          }}
        />
      ) : tab === 'kitchen' ? (
        <>
          <KitchenPage kitchen={kitchen} onChange={setKitchen} />
          <ThemePicker selected={findTheme(themeId).id} onChange={setThemeId} />
        </>
      ) : tab === 'menu' ? (
        <>
          <MenuPicker library={library} onChange={setLibrary} />
          <MenuEditor
            key={library.current}
            menu={menu}
            kitchen={kitchen}
            saved={savedDishes}
            onChange={setMenu}
            onSavedChange={setSavedDishes}
          />
        </>
      ) : (
        <PlanView
          key={library.current}
          menu={menu}
          plan={plan}
          onMenuChange={setMenu}
          kitchen={kitchen}
          onStart={(serveAt, hot) => {
            unlockAudio();
            window.scrollTo(0, 0);
            setSession(startSession(plan.tasks, serveAt, kitchen, hot));
          }}
        />
      )}
    </main>
  );
}
