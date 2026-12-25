import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AppTab,
  BoundarySource,
  ClimateScenario,
  FieldConstraints,
  FieldRealityCheck,
  Lang,
  MapPoint,
  PriorityWeights,
  SampleField,
} from './types';
import { loadLang, saveLang } from './i18n';
import { DEFAULT_FIELD_ID, SAMPLE_FIELDS, getSampleField } from './data/sampleFields';
import { runRotationEngine } from './lib/rotationEngine';
import { LanguageGate } from './components/LanguageGate';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { FieldSetupScreen } from './components/FieldSetupScreen';
import { ExploreScreen } from './components/ExploreScreen';
import { RotationsScreen } from './components/RotationsScreen';
import { BriefScreen } from './components/BriefScreen';
import { GuideScreen } from './components/GuideScreen';
import { AdvisorScreen } from './components/AdvisorScreen';
import { TodayScreen, type PlanChoice } from './components/TodayScreen';
import { PlanScreen } from './components/PlanScreen';
import { FarmScreen } from './components/FarmScreen';
import { ExpertHub } from './components/ExpertHub';
import type { Advisory, FieldCrop, Goal, WaterSource } from './api/types';
import {
  defaultFieldCrops,
  forDateOf,
  isFieldCropList,
  loadOutcomes,
  localToday,
  outcomeKey,
  saveOutcomes,
  type OutcomeEntry,
} from './lib/farm';

const CommandCenter = lazy(() =>
  import('./components/CommandCenter').then((module) => ({ default: module.CommandCenter })),
);

const WORKSPACE_KEY = 'soilsync-workspace-v2';
const LEGACY_WORKSPACE_KEY = 'soilsync-workspace-v1';

export const DEFAULT_PRIORITIES: PriorityWeights = {
  water: 85,
  soil: 75,
  erosion: 70,
  nitrogen: 65,
  forage: 35,
  income: 55,
};

export const DEFAULT_CONSTRAINTS: FieldConstraints = {
  irrigation: 'limited',
  equipment: ['seed-drill', 'sprayer', 'thresher', 'shallow-pump'],
  marketAccess: 'district',
};

export const DEFAULT_SCENARIO: ClimateScenario = {
  rainfallDeltaPct: 0,
  tempDeltaC: 0,
};

interface WorkspaceConfig {
  fieldId: string;
  acre: number;
  boundary: MapPoint[];
  boundarySource: BoundarySource;
  priorities: PriorityWeights;
  constraints: FieldConstraints;
  scenario: ClimateScenario;
  farmerName: string;
  farmerPhone: string;
  checks: Record<string, boolean>;
  realityChecks: FieldRealityCheck | null;
  waterSource: WaterSource;
  fieldCrops: FieldCrop[];
  planGoal: Goal;
  chosenPlan: { id: string; choice: PlanChoice } | null;
}

const WATER_SOURCE_IDS: WaterSource[] = ['rainfed', 'pond', 'shallow-tube', 'deep-tube', 'canal'];
const GOAL_IDS: Goal[] = ['water', 'soil', 'risk', 'more-crops'];

function defaultConfig(): WorkspaceConfig {
  const field = getSampleField(DEFAULT_FIELD_ID);
  return {
    fieldId: field.id,
    acre: field.acre,
    boundary: field.boundary,
    boundarySource: 'sample',
    priorities: DEFAULT_PRIORITIES,
    constraints: DEFAULT_CONSTRAINTS,
    scenario: DEFAULT_SCENARIO,
    farmerName: '',
    farmerPhone: '',
    checks: {},
    realityChecks: null,
    waterSource: 'deep-tube',
    fieldCrops: defaultFieldCrops(),
    planGoal: 'water',
    chosenPlan: null,
  };
}

const WORKSPACE_TABS: AppTab[] = ['today', 'advisor', 'plan', 'farm', 'expert', 'field', 'explore', 'rotations', 'brief', 'guide'];

function queryLang(): Lang | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('lang');
  if (value === 'bn' || value === 'en') {
    saveLang(value);
    return value;
  }
  return null;
}

function queryTab(): AppTab {
  if (typeof window === 'undefined') return 'today';
  const value = new URLSearchParams(window.location.search).get('tab') as AppTab | null;
  return value && WORKSPACE_TABS.includes(value) ? value : 'today';
}

function validateRealityChecks(raw: unknown): FieldRealityCheck | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const elevOptions = ['low', 'medium', 'high'];
  const moistOptions = ['dry', 'moist', 'wet'];
  const waterOptions = ['rainfed', 'pond', 'shallow-tube', 'deep-tube', 'canal'];
  if (
    !elevOptions.includes(r.elevationPosition as string) ||
    !moistOptions.includes(r.moistureFeel as string) ||
    !waterOptions.includes(r.waterSource as string)
  ) return null;
  return {
    elevationPosition: r.elevationPosition as FieldRealityCheck['elevationPosition'],
    moistureFeel: r.moistureFeel as FieldRealityCheck['moistureFeel'],
    waterSource: r.waterSource as FieldRealityCheck['waterSource'],
  };
}

function loadWorkspace(): WorkspaceConfig {
  try {
    // Try v2 first, fall back to v1 (migration)
    const rawV2 = localStorage.getItem(WORKSPACE_KEY);
    const rawV1 = localStorage.getItem(LEGACY_WORKSPACE_KEY);
    const raw = rawV2 ?? rawV1;
    if (!raw) return defaultConfig();
    const parsed = JSON.parse(raw) as Partial<WorkspaceConfig>;
    const field = getSampleField(parsed.fieldId ?? DEFAULT_FIELD_ID);
    return {
      ...defaultConfig(),
      ...parsed,
      fieldId: field.id,
      acre: typeof parsed.acre === 'number' ? parsed.acre : field.acre,
      boundary:
        Array.isArray(parsed.boundary) && parsed.boundary.length >= 3
          ? parsed.boundary
          : field.boundary,
      priorities: { ...DEFAULT_PRIORITIES, ...(parsed.priorities ?? {}) },
      constraints: { ...DEFAULT_CONSTRAINTS, ...(parsed.constraints ?? {}) },
      scenario: { ...DEFAULT_SCENARIO, ...(parsed.scenario ?? {}) },
      farmerName: parsed.farmerName ?? '',
      farmerPhone: parsed.farmerPhone ?? '',
      checks: parsed.checks ?? {},
      realityChecks: validateRealityChecks(parsed.realityChecks),
      waterSource: WATER_SOURCE_IDS.includes(parsed.waterSource as WaterSource)
        ? (parsed.waterSource as WaterSource)
        : validateRealityChecks(parsed.realityChecks)?.waterSource ?? 'deep-tube',
      fieldCrops: isFieldCropList(parsed.fieldCrops) ? parsed.fieldCrops : defaultFieldCrops(),
      planGoal: GOAL_IDS.includes(parsed.planGoal as Goal) ? (parsed.planGoal as Goal) : 'water',
      chosenPlan:
        parsed.chosenPlan && typeof parsed.chosenPlan.id === 'string' && parsed.chosenPlan.choice
          ? parsed.chosenPlan
          : null,
    };
  } catch {
    return defaultConfig();
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang | null>(() => queryLang() ?? loadLang());
  const [view, setView] = useState<'workspace' | 'hud'>('workspace');
  const [activeTab, setActiveTab] = useState<AppTab>(() => queryTab());
  const [workspace, setWorkspace] = useState<WorkspaceConfig>(() => loadWorkspace());
  const [selectedStrategyId, setSelectedStrategyId] = useState('');
  const [outcomes, setOutcomes] = useState<OutcomeEntry[]>(() => loadOutcomes());
  const [advisorAction, setAdvisorAction] = useState<string | null>(null);

  useEffect(() => saveOutcomes(outcomes), [outcomes]);

  const toggleOutcome = (a: Advisory) => {
    const today = localToday();
    const forDate = forDateOf(a, today);
    const key = outcomeKey(a.id, forDate);
    setOutcomes((prev) =>
      prev.some((o) => outcomeKey(o.advisoryId, o.forDate) === key)
        ? prev.filter((o) => outcomeKey(o.advisoryId, o.forDate) !== key)
        : [...prev, { advisoryId: a.id, kind: a.kind, title: a.title, cropId: a.cropId, doneOn: today, forDate }],
    );
  };

  const openTab = (tab: AppTab) => {
    setView('workspace');
    setActiveTab(tab);
  };

  const field: SampleField = getSampleField(workspace.fieldId);

  const analysis = useMemo(
    () =>
      runRotationEngine(
        field,
        workspace.priorities,
        workspace.constraints,
        workspace.scenario,
      ),
    [field, workspace.priorities, workspace.constraints, workspace.scenario],
  );

  const selectedStrategy =
    analysis.strategies.find((s) => s.id === selectedStrategyId)?.id ??
    analysis.recommendedId;

  useEffect(() => {
    document.documentElement.lang = lang ?? 'bn';
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
    } catch {
      // Private browsing or quota — keep the in-memory workspace.
    }
  }, [workspace]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, view]);

  const handlePickLang = (next: Lang) => {
    saveLang(next);
    setLang(next);
  };

  const handleToggleLang = () => {
    setLang((prev) => {
      const next: Lang = prev === 'bn' ? 'en' : 'bn';
      saveLang(next);
      return next;
    });
  };

  const updateWorkspace = (patch: Partial<WorkspaceConfig>) =>
    setWorkspace((prev) => ({ ...prev, ...patch }));

  const handleSelectField = (next: SampleField) => {
    setSelectedStrategyId('');
    updateWorkspace({
      fieldId: next.id,
      acre: next.acre,
      boundary: next.boundary,
      boundarySource: 'sample',
    });
  };

  const handleBoundaryChange = (points: MapPoint[], source: BoundarySource) => {
    updateWorkspace({ boundary: points, boundarySource: source });
  };

  const handlePriorityChange = (key: keyof PriorityWeights, value: number) => {
    updateWorkspace({ priorities: { ...workspace.priorities, [key]: value } });
  };

  const handleCheckChange = (id: string, value: boolean) => {
    updateWorkspace({ checks: { ...workspace.checks, [id]: value } });
  };

  const handleRealityChecksChange = (rc: Partial<FieldRealityCheck>) => {
    const complete =
      rc.elevationPosition && rc.moistureFeel && rc.waterSource
        ? (rc as FieldRealityCheck)
        : null;
    updateWorkspace({ realityChecks: complete });
  };

  if (lang === null) {
    return <LanguageGate onPick={handlePickLang} />;
  }

  const isHud = view === 'hud';

  return (
    <div className={isHud ? 'min-h-screen bg-[#030712]' : 'farmer-app min-h-screen bg-[#f6faff] text-[#00172d]'}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-[#00172d] focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        {lang === 'bn' ? 'মূল বিষয়বস্তুতে যান' : 'Skip to content'}
      </a>

      <Header
        lang={lang}
        onToggleLang={handleToggleLang}
        field={field}
        activeTab={activeTab}
        onSelectTab={openTab}
        expertActive={isHud}
      />

      {/* Expert HUD — rendered inside the unified shell */}
      {isHud && (
        <div className="pt-[92px] sm:pt-[102px]">
          <Suspense
            fallback={
              <div className="hud-grid flex min-h-[80vh] items-center justify-center bg-[#030712] text-cyan-200">
                <div className="text-center">
                  <div className="mx-auto h-12 w-12 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                  <p className="mt-3 font-mono-hud text-xs tracking-widest">LOADING EXPERT HUD…</p>
                </div>
              </div>
            }
          >
            <CommandCenter
              lang={lang}
              onToggleLang={handleToggleLang}
              onExit={() => setView('workspace')}
              initialFieldId={field.id}
            />
          </Suspense>
        </div>
      )}

      {/* Farmer workspace screens */}
      {!isHud && (
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl px-3 pb-28 pt-[92px] sm:px-5 sm:pt-[102px]"
        >
        {activeTab === 'today' && (
          <TodayScreen
            lang={lang}
            field={field}
            waterSource={workspace.waterSource}
            fieldCrops={workspace.fieldCrops}
            outcomes={outcomes}
            planChoice={workspace.chosenPlan?.choice ?? null}
            onToggleOutcome={toggleOutcome}
            onOpenCheck={(actionId) => { setAdvisorAction(actionId); openTab('advisor'); }}
            onGoToFarm={() => openTab('farm')}
            onGoToPlan={() => openTab('plan')}
          />
        )}

        {activeTab === 'plan' && (
          <PlanScreen
            lang={lang}
            field={field}
            waterSource={workspace.waterSource}
            goal={workspace.planGoal}
            onGoalChange={(planGoal) => updateWorkspace({ planGoal })}
            chosenPlanId={workspace.chosenPlan?.id ?? null}
            onChoosePlan={(id, choice) => updateWorkspace({ chosenPlan: { id, choice } })}
          />
        )}

        {activeTab === 'farm' && (
          <FarmScreen
            lang={lang}
            fields={SAMPLE_FIELDS}
            field={field}
            onSelectField={handleSelectField}
            waterSource={workspace.waterSource}
            onWaterSourceChange={(waterSource) => updateWorkspace({ waterSource })}
            fieldCrops={workspace.fieldCrops}
            onFieldCropsChange={(fieldCrops) => updateWorkspace({ fieldCrops })}
            onOpenExpertField={() => openTab('field')}
            onDone={() => openTab('today')}
          />
        )}

        {activeTab === 'expert' && (
          <ExpertHub lang={lang} onOpen={openTab} onOpenHud={() => setView('hud')} />
        )}

        {activeTab === 'field' && (
          <FieldSetupScreen
            lang={lang}
            fields={SAMPLE_FIELDS}
            field={field}
            boundary={workspace.boundary}
            boundarySource={workspace.boundarySource}
            onSelectField={handleSelectField}
            onBoundaryChange={handleBoundaryChange}
            acre={workspace.acre}
            onAcreChange={(acre) => updateWorkspace({ acre })}
            farmerName={workspace.farmerName}
            farmerPhone={workspace.farmerPhone}
            onFarmerNameChange={(farmerName) => updateWorkspace({ farmerName })}
            onFarmerPhoneChange={(farmerPhone) => updateWorkspace({ farmerPhone })}
            priorities={workspace.priorities}
            onPriorityChange={handlePriorityChange}
            constraints={workspace.constraints}
            onConstraintsChange={(constraints) => updateWorkspace({ constraints })}
            onContinue={() => setActiveTab('explore')}
            realityChecks={workspace.realityChecks}
            onRealityChecksChange={handleRealityChecksChange}
          />
        )}

        {activeTab === 'explore' && (
          <ExploreScreen
            lang={lang}
            field={field}
            boundary={workspace.boundary}
            analysis={analysis}
            scenario={workspace.scenario}
            onScenarioChange={(scenario) => updateWorkspace({ scenario })}
            onGoToRotations={() => setActiveTab('rotations')}
          />
        )}

        {activeTab === 'rotations' && (
          <RotationsScreen
            lang={lang}
            analysis={analysis}
            acre={workspace.acre}
            priorities={workspace.priorities}
            scenario={workspace.scenario}
            selectedStrategyId={selectedStrategy}
            onSelectStrategy={setSelectedStrategyId}
            onGoToBrief={() => setActiveTab('brief')}
          />
        )}

        {activeTab === 'advisor' && (
          <AdvisorScreen
            lang={lang}
            field={field}
            realityChecks={workspace.realityChecks}
            waterSource={workspace.waterSource}
            initialActionId={advisorAction}
            onGoToField={() => openTab('farm')}
            onGoToRotations={() => openTab('plan')}
          />
        )}

        {activeTab === 'brief' && (
          <BriefScreen
            lang={lang}
            field={field}
            acre={workspace.acre}
            farmerName={workspace.farmerName}
            farmerPhone={workspace.farmerPhone}
            analysis={analysis}
            selectedStrategyId={selectedStrategy}
            onSelectStrategy={setSelectedStrategyId}
            checks={workspace.checks}
            onCheckChange={handleCheckChange}
            onBackToRotations={() => setActiveTab('rotations')}
          />
        )}

        {activeTab === 'guide' && (
          <GuideScreen
            lang={lang}
            field={field}
            onOpenHud={() => setView('hud')}
          />
        )}

        <footer className="no-print mt-8 border-t border-[#d8ebfa] pt-4 text-center text-[10px] leading-relaxed text-[#73777e]">
          <p>
            SoilSync · Arekta Team · AI Builders Congress 2026 ·{' '}
            {lang === 'bn'
              ? 'সহায়ক সিদ্ধান্ত সহায়তা, কোনো প্রেসক্রিপশন নয়।'
              : 'Assistive decision support, not a prescription.'}
          </p>
          <p className="mt-1">
            {lang === 'bn'
              ? 'লাইভ: Open-Meteo পূর্বাভাস, NASA POWER ২০০১–২০২০ গড়, SoilGrids · RAG: ৩৫টি উৎসসহ BRRI/BARI/BINA/IRRI/ICRISAT/FAO/DAE তথ্য · বিশেষজ্ঞ অংশের স্যাটেলাইট স্তর নমুনা (২০১৯–২০২৫)।'
              : 'Live: Open-Meteo forecast, NASA POWER 2001–2020 normal, SoilGrids · RAG: 35 cited BRRI/BARI/BINA/IRRI/ICRISAT/FAO/DAE chunks · Satellite layers in the expert view are sample (2019–2025).'}
          </p>
        </footer>
      </main>
      )}

      <BottomNav
        activeTab={activeTab}
        onSelectTab={openTab}
        lang={lang}
        expertActive={isHud}
      />
    </div>
  );
}
