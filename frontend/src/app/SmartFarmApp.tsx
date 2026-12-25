import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../types';
import { loadLang, saveLang } from '../i18n';
import { addDays, localToday } from '../lib/farm';
import { isActionId, type ActionId } from './actions';
import { FarmBar } from './FarmBar';
import { buildField, FieldCtx } from './field';
import { Landing } from './Landing';
import { PAGES, Shell, type PageId } from './Shell';
import { defaultFarm, loadFarm, saveFarm } from './store';
import { Today } from './Today';
import { Overview } from './pages/Overview';
import { Warnings } from './pages/Warnings';
import { Irrigation } from './pages/Irrigation';
import { Fertilizer } from './pages/Fertilizer';
import { Planner } from './pages/Planner';
import { Assistant } from './pages/Assistant';
import { Impact } from './pages/Impact';

type Route = { page: 'home' } | { page: PageId; action?: ActionId };

function readHash(): Route {
  const [id, arg] = window.location.hash.replace(/^#\/?/, '').split('/');
  if (!id) return { page: 'home' };
  if (id === 'today') return { page: 'check' };
  if (!PAGES.some((p) => p.id === id)) return { page: 'home' };
  return { page: id as PageId, action: arg && isActionId(arg) ? arg : undefined };
}

export default function SmartFarmApp() {
  const [lang, setLang] = useState<Lang>(() => loadLang() ?? 'bn');
  const [route, setRoute] = useState<Route>(readHash);
  const [farm, setFarm] = useState(loadFarm);
  const [demo, setDemo] = useState(() => new URLSearchParams(window.location.search).has('demo'));

  useEffect(() => {
    const onHash = () => { setRoute(readHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => saveFarm(farm), [farm]);

  const today = localToday();
  const shownFarm = demo ? { ...defaultFarm(today), sownOn: addDays(today, -20) } : farm;
  const state = useMemo(() => buildField(lang, shownFarm, demo, today, setDemo), [lang, shownFarm.placeId, shownFarm.cropId, shownFarm.sownOn, shownFarm.waterSource, shownFarm.area, shownFarm.unit, demo, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleLang = () => { const next: Lang = lang === 'bn' ? 'en' : 'bn'; saveLang(next); setLang(next); };

  useEffect(() => {
    const label = route.page === 'home' ? null : PAGES.find((p) => p.id === route.page)?.label[lang];
    document.title = label ? `${label} · SmartFarm` : 'SmartFarm · Climate-smart farming';
  }, [route.page, lang]);

  if (route.page === 'home') {
    return <Landing lang={lang} onLang={toggleLang} onDemo={() => { setDemo(true); window.location.hash = '#/overview'; }} />;
  }

  return (
    <FieldCtx.Provider value={state}>
      <Shell lang={lang} page={route.page} topbar={<FarmBar lang={lang} farm={shownFarm} demo={demo} onFarm={setFarm} onDemo={setDemo} onLang={toggleLang} />}>
        {route.page === 'overview' && <Overview />}
        {route.page === 'warning' && <Warnings />}
        {route.page === 'check' && <Today key={route.action ?? 'default'} lang={lang} farm={shownFarm} demo={demo} onDemo={setDemo} initial={route.action} />}
        {route.page === 'irrigation' && <Irrigation />}
        {route.page === 'fertilizer' && <Fertilizer />}
        {route.page === 'planner' && <Planner />}
        {route.page === 'assistant' && <Assistant />}
        {route.page === 'impact' && <Impact />}
      </Shell>
    </FieldCtx.Provider>
  );
}
