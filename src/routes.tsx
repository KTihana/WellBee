import { createHashRouter, Navigate, type RouteObject } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { GroupLayout } from './components/layout/GroupLayout';
import { GROUPS, LEGACY_REDIRECTS } from './components/layout/nav';
import { Placeholder } from './pages/Placeholder';
import { Today } from './pages/Today';
import { Settings } from './pages/Settings';
import CalendarPage from './features/calendar/CalendarPage';
import RoutinesPage from './features/calendar/RoutinesPage';
import { EditProfile } from './features/setup/EditProfile';
import { Kit } from './pages/Kit';
import { ErrorBoundary, RouteError } from './components/layout/ErrorPage';
import { MeRedirect } from './components/layout/MeRedirect';

function Crash(): never { throw new Error('Test crash (dev only)'); }

// Skin care and Hair care tabs: one component per tab.
const SKIN_TABS: Record<string, string> = { today: 'SkinTodayTab', plan: 'SkinPlanTab', products: 'SkinProductsTab', progress: 'SkinProgressTab', massage: 'SkinMassageTab', treatments: 'SkinNeedlingTab' };
const HAIR_TABS: Record<string, string> = { today: 'HairTodayTab', plan: 'HairPlanTab', products: 'HairProductsTab', progress: 'HairProgressTab' };
const careTab = (g: string, s: string): RouteObject | null => {
  const skin = g === 'skincare';
  const name = (skin ? SKIN_TABS : HAIR_TABS)[s];
  if (!(g === 'skincare' || g === 'haircare') || !name) return null;
  return { lazy: async () => ({ Component: ((skin ? await import('./features/skincare/SkinTabs.tsx') : await import('./features/haircare/HairTabs.tsx')) as unknown as Record<string, React.ComponentType>)[name] }) };
};

const TEETH_TABS: Record<string, string> = { today: 'TeethTodayTab', plan: 'TeethPlanTab', products: 'TeethProductsTab', gums: 'TeethGumsTab', guide: 'TeethGuideTab' };
const teethTab = (g: string, s: string): RouteObject | null => g === 'teeth' && TEETH_TABS[s]
  ? { lazy: async () => ({ Component: ((await import('./features/teeth/TeethTabs.tsx')) as unknown as Record<string, React.ComponentType>)[TEETH_TABS[s]] }) } : null;

const MIND_TABS: Record<string, string> = { today: 'MindToday', journal: 'MindJournal', mood: 'MindMood', screen: 'MindScreen', calm: 'MindCalm', meditate: 'MindMeditate', cold: 'MindCold', vision: 'MindVision', memories: 'MindMemories', moodboard: 'MindMoodBoard', bucket: 'MindBucket' };
const mindTab = (g: string, s: string): RouteObject | null => g === 'mind' && MIND_TABS[s]
  ? { lazy: async () => ({ Component: ((await import('./features/mind/MindTabs.tsx')) as unknown as Record<string, React.ComponentType>)[MIND_TABS[s]] }) } : null;

const PEPTIDE_TABS: Record<string, string> = { today: 'PeptidesToday', log: 'PeptidesLog', supplies: 'PeptidesSupplies', guide: 'PeptidesGuide' };
const peptideTab = (g: string, s: string): RouteObject | null => g === 'peptides' && PEPTIDE_TABS[s]
  ? { lazy: async () => ({ Component: ((await import('./features/peptides/PeptideTabs.tsx')) as unknown as Record<string, React.ComponentType>)[PEPTIDE_TABS[s]] }) } : null;

const groupRoutes: RouteObject[] = GROUPS.filter((g) => g.sections.length).map((g) => ({
  path: g.path,
  element: <GroupLayout group={g} />,
  errorElement: <RouteError />,
  children: [
    { index: true, element: <Navigate to={g.sections[0]} replace /> },
    ...(g.key === 'skincare' ? [{ path: 'masks', element: <Navigate to="/skincare/products?masks" replace /> } as RouteObject] : []), // the old Masks tab: now "Face masks" under Products
    ...g.sections.map((s): RouteObject => ({
      path: s,
      ...(careTab(g.key, s) ?? teethTab(g.key, s) ?? mindTab(g.key, s) ?? peptideTab(g.key, s) ?? (s === 'diary'
        ? { lazy: async () => ({ Component: (await import('./features/nutrition/DiaryPage.tsx')).default }) }
        : s === 'recipes'
        ? { lazy: async () => ({ Component: (await import('./features/recipes/RecipesPage.tsx')).default }) }
        : s === 'inventory'
        ? { lazy: async () => ({ Component: (await import('./features/inventory/InventoryPage.tsx')).default }) }
        : s === 'labs'
        ? { lazy: async () => ({ Component: (await import('./features/labs/LabsPage.tsx')).default }) }
        : s === 'checkups'
        ? { lazy: async () => ({ Component: (await import('./features/labs/CheckupsPage.tsx')).default }) }
        : s === 'symptoms'
        ? { lazy: async () => ({ Component: (await import('./features/health/SymptomsPage.tsx')).default }) }
        : s === 'gut'
        ? { lazy: async () => ({ Component: (await import('./features/health/GutPage.tsx')).default }) }
        : s === 'history'
        ? { lazy: async () => ({ Component: (await import('./features/health/HistoryPage.tsx')).default }) }
        : s === 'review'
        ? { lazy: async () => ({ Component: (await import('./features/review/ReviewPage.tsx')).default }) }
        : s === 'experiments'
        ? { lazy: async () => ({ Component: (await import('./features/experiments/ExperimentsPage.tsx')).default }) }
        : s === 'supplements'
        ? { lazy: async () => ({ Component: (await import('./features/supplements/SupplementsPage.tsx')).default }) }
        : { element: s === 'settings' ? <Settings /> : <Placeholder titleKey={`nav.${s}`} bare /> })),
    })),
  ],
}));

const children: RouteObject[] = [
  { index: true, element: <Today /> },
  { path: 'coach', lazy: async () => ({ Component: (await import('./features/coach/CoachPage.tsx')).default }), errorElement: <RouteError /> },
  { path: 'calendar', element: <CalendarPage />, errorElement: <RouteError /> },
  { path: 'sleep', lazy: async () => ({ Component: (await import('./features/sleep/SleepPage.tsx')).default }), errorElement: <RouteError /> },
  { path: 'cycle', lazy: async () => ({ Component: (await import('./features/cycle/CyclePage.tsx')).default }), errorElement: <RouteError /> },
  { path: 'cycle/history', lazy: async () => ({ Component: (await import('./features/cycle/HistoryPage.tsx')).default }), errorElement: <RouteError /> },
  { path: 'mind/doctor', lazy: async () => ({ Component: (await import('./features/mind/MindTabs.tsx')).MindDoctor }), errorElement: <RouteError /> },
  { path: 'sleep/dreams', lazy: async () => ({ Component: (await import('./features/sleep/DreamDiaryPage.tsx')).default }), errorElement: <RouteError /> },
  { path: 'fitness', errorElement: <RouteError />, children: [
    { index: true, lazy: async () => ({ Component: (await import('./features/fitness/FitnessPage.tsx')).default }) },
    { path: 'routine/new', lazy: async () => ({ Component: (await import('./features/fitness/Builder.tsx')).default }) },
    { path: 'routine/:id', lazy: async () => ({ Component: (await import('./features/fitness/Builder.tsx')).RoutineRedirect }) }, // a saved routine is edited on its card in the Plan tab
    { path: ':tab', lazy: async () => ({ Component: (await import('./features/fitness/FitnessPage.tsx')).default }) },
  ] },
  { path: 'calendar/routines', element: <RoutinesPage />, errorElement: <RouteError /> },
  ...GROUPS.filter((g) => g.path && !g.sections.length && g.key !== 'coach' && g.key !== 'calendar' && g.key !== 'sleep' && g.key !== 'cycle' && g.key !== 'fitness' && g.key !== 'skincare' && g.key !== 'haircare' && g.key !== 'dna').map((g): RouteObject => (
    { path: g.path, element: <Placeholder titleKey={`nav.${g.key}`} />, errorElement: <RouteError /> })),
  { path: 'dna', lazy: async () => ({ Component: (await import('./features/dna/DnaPage.tsx')).default }), errorElement: <RouteError /> },
  ...groupRoutes,
  { path: 'me', element: <MeRedirect /> },
  { path: 'me/*', element: <MeRedirect /> },
  { path: 'skincare/:old', element: <Navigate to="/skincare/today" replace /> }, // the first Skin care tabs (routine, extras, insights)
  ...Object.entries(LEGACY_REDIRECTS).map(([from, to]): RouteObject => ({ path: from, element: <Navigate to={to} replace /> })),
];
if (import.meta.env.DEV) children.push({ path: 'kit', element: <Kit /> }, { path: '__crash', element: <Crash /> });
children.push({ path: '*', element: <Navigate to="/" replace /> });

// Full-screen (outside the shell): edit profile = the setup flow again.
const setupRoute: RouteObject = { path: 'setup', element: <EditProfile />, errorElement: <RouteError /> };
// Full-screen join page (QR / link from Settings > Devices on another device).
const joinRoute: RouteObject = { path: 'join', lazy: async () => ({ Component: (await import('./features/sync/JoinPage.tsx')).default }), errorElement: <RouteError /> };
// Full-screen live routine mode (workout session / step by step).
const liveRoute: RouteObject = { path: 'live/:itemId/:date', lazy: async () => ({ Component: (await import('./features/live/LivePage.tsx')).default }), errorElement: <RouteError /> };

// Full-screen guided skincare routine (one step at a time; `?lazy=1` = the Lazy version).
const skinRoute: RouteObject = { path: 'skincare/routine/:when', lazy: async () => ({ Component: (await import('./features/skincare/GuidedPage.tsx')).default }), errorElement: <RouteError /> };

// Full-screen guided face massage (`?min=2|3|5`).
const massageRoute: RouteObject = { path: 'skincare/massage/session', lazy: async () => ({ Component: (await import('./features/skincare/MassagePage.tsx')).default }), errorElement: <RouteError /> };


// Full-screen guided hair routine.
const hairRoute: RouteObject = { path: 'haircare/routine', lazy: async () => ({ Component: (await import('./features/haircare/GuidedPage.tsx')).default }), errorElement: <RouteError /> };

// HashRouter: URLs live after '#', so deep links/reloads work from file:// and Capacitor's
// WebView without any server-side fallback.
export const router = createHashRouter([
  setupRoute,
  joinRoute,
  liveRoute,
  skinRoute,
  massageRoute,
  hairRoute,
  { element: <ErrorBoundary><AppShell /></ErrorBoundary>, errorElement: <RouteError />, children },
]);
