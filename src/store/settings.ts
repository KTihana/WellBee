import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { appStorage } from './storage';
import { DEFAULT_BLUE_LIGHT, type BlueLightPref } from '../lib/theme/blueLight';

export type { BlueLightPref };

export type Lang = 'en' | 'hr';

/** First launch: Croatian, Bosnian and Latin-script Serbian devices start in Croatian, everything else in English. */
export function detectLang(langs: readonly string[] = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : []): Lang {
  for (const l of langs) {
    const [base, ...rest] = String(l ?? '').toLowerCase().split('-');
    if (base === 'hr' || base === 'bs') return 'hr';
    if (base === 'sr' && !rest.includes('cyrl')) return 'hr';
    if (base) return 'en';
  }
  return 'en';
}

/** 'light' is the default for fresh starts. A saved 'dark', 'sky', 'auto' or 'cycle' from older versions becomes 'light' (see migrate). */
export type ThemeChoice = 'light' | 'lavender' | 'meadow' | 'mono';
export const THEME_CHOICES: ThemeChoice[] = ['light', 'lavender', 'meadow', 'mono'];
/** Anything that is not a current theme (old dark / Sky) falls back to Light. */
export function normalizeTheme(t: unknown): ThemeChoice { return THEME_CHOICES.includes(t as ThemeChoice) ? (t as ThemeChoice) : 'light'; }

/** Text size steps (scale the type tokens, see tokens.css). `textSize` is mirrored to plain localStorage so the lock screen respects it. */
export type TextSize = 'default' | 'large' | 'larger' | 'largest';

export type PregnancyMode = 'off' | 'trying' | 'pregnant';

/** The recommended eating window, once she taps "Use this". `start`/`end` are set only when she edited that time; otherwise it follows the recommendation. */
export interface EatingWindowPref { on: boolean; start?: string; end?: string }

interface SettingsState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Appearance. `theme` is mirrored to plain localStorage so the lock screen renders in the right theme. */
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
  textSize: TextSize;
  setTextSize: (v: TextSize) => void;
  /** Stored only; not wired to any logic yet. */
  pregnancy: PregnancyMode;
  setPregnancy: (m: PregnancyMode) => void;
  /** Sections switched off in Customize (synced as `pref:sections`). Empty = everything on, so new sections start on. */
  hiddenSections: string[];
  setHiddenSections: (v: string[]) => void;
  eatingWindow: EatingWindowPref;
  setEatingWindow: (v: EatingWindowPref) => void;
  /** Master switch for reminders (off by default; turned on when the user first switches on a reminder and allows notifications). */
  remindersOn: boolean;
  setRemindersOn: (v: boolean) => void;
  /** Daily water goal in glasses of 250 ml; null = the EFSA-based default (see features/water/glasses.ts). */
  waterGoalGlasses: number | null;
  setWaterGoalGlasses: (n: number | null) => void;
  /** Daily calorie goal she set herself (1000-4500, Nutrition > Daily calories); null = automatic (EFSA figure for her age). Synced as `pref:calorieGoal`. */
  calorieGoal: number | null;
  setCalorieGoal: (n: number | null) => void;
  /** What the Nutrition calorie ring shows when tapped: calories eaten, or calories left (over by N once past the goal). Synced as `pref:calorieView`. */
  calorieView: CalorieView;
  setCalorieView: (v: CalorieView) => void;
  /** Macro preset (Daily calories > More > Macros): null = Balanced (EFSA ranges). Synced as `pref:macroPref`; see features/nutrition/macroPreset.ts. */
  macroPref: { preset: 'balanced' | 'higherProtein' | 'lowerCarb' | 'custom'; mode?: 'pct' | 'g'; p?: number; c?: number; f?: number } | null;
  setMacroPref: (v: SettingsState['macroPref']) => void;
  /** Sleep goal in minutes (6-10 h, 15-min steps); null = the 8 h default. */
  sleepGoalMin: number | null;
  setSleepGoalMin: (n: number | null) => void;
  /** Opt-in online features (off by default; not wired yet). */
  onlineBarcode: boolean;
  setOnlineBarcode: (v: boolean) => void;
  /** Automatic warm low-blue-light night mode after a chosen hour (off by default). */
  blueLight: BlueLightPref;
  setBlueLight: (v: BlueLightPref) => void;
}

export type CalorieView = 'eaten' | 'left';

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      lang: detectLang(), setLang: (lang) => set({ lang }),
      theme: 'light', setTheme: (theme) => set({ theme }),
      textSize: 'default', setTextSize: (textSize) => set({ textSize }),
      pregnancy: 'off', setPregnancy: (pregnancy) => set({ pregnancy }),
      hiddenSections: [], setHiddenSections: (hiddenSections) => set({ hiddenSections }),
      eatingWindow: { on: false }, setEatingWindow: (eatingWindow) => set({ eatingWindow }),
      remindersOn: false, setRemindersOn: (remindersOn) => set({ remindersOn }),
      waterGoalGlasses: null, setWaterGoalGlasses: (waterGoalGlasses) => set({ waterGoalGlasses }),
      calorieGoal: null, setCalorieGoal: (calorieGoal) => set({ calorieGoal }),
      calorieView: 'eaten', setCalorieView: (calorieView) => set({ calorieView }),
      macroPref: null, setMacroPref: (macroPref) => set({ macroPref }),
      sleepGoalMin: null, setSleepGoalMin: (sleepGoalMin) => set({ sleepGoalMin }),
      onlineBarcode: false,
      setOnlineBarcode: (onlineBarcode) => set({ onlineBarcode }),
      blueLight: DEFAULT_BLUE_LIGHT,
      setBlueLight: (blueLight) => set({ blueLight }),
    }),
    {
      name: 'wellbee-settings', storage: createJSONStorage(() => appStorage),
      version: 3,
      // v2 -> v3: Dark and Sky are gone; they (and anything unknown) become Light.
      migrate: (persisted) => {
        const st = { ...(persisted as Record<string, unknown>) };
        st.theme = normalizeTheme(st.theme);
        delete st.motion; delete st.phaseColors; // the cycle phase colours feature is gone; a saved value is ignored
        delete st.autoDarkAt; delete st.autoLightAt;
        return st as unknown as SettingsState;
      },
    },
  ),
);
