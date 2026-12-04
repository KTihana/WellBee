import type { SVGProps } from 'react';

/** ONE face set for every rating scale (same word = same face): Great, Good, Okay, Low, Rough. Sleep quality uses it too (Great, Good, Okay, Poor = Low, Awful = Rough). Calm line faces in the nav icon style (24px grid, 2px round strokes, currentColor). Stress keeps its own expressions in the same drawing style. */
type P = Omit<SVGProps<SVGSVGElement>, 'children'>;
const Base = ({ children, ...p }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style={{ strokeWidth: 'var(--stroke-icon)' }} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    <circle cx="12" cy="12" r="9.5" />
    {children}
  </svg>
);
const dots = <path d="M8.75 10h.01M15.25 10h.01" style={{ strokeWidth: 'var(--stroke-strong)' }} />;
const sleepy = <path d="M7 10.2q1.75 1.6 3.5 0M13.5 10.2q1.75 1.6 3.5 0" />;

export const MoodGreat = (p: P) => <Base {...p}><path d="M7.5 10.5q1.5-2 3 0M13.5 10.5q1.5-2 3 0M7.5 14.5h9a4.5 4.5 0 0 1-9 0z" /></Base>;
export const MoodGood = (p: P) => <Base {...p}>{dots}<path d="M8 14.5q4 3.5 8 0" /></Base>;
export const MoodOkay = (p: P) => <Base {...p}>{dots}<path d="M8.5 15.5h7" /></Base>;
export const MoodLow = (p: P) => <Base {...p}>{dots}<path d="M8.5 16.5q3.5-2.5 7 0" /></Base>;
export const MoodRough = (p: P) => <Base {...p}><path d="M7.5 9l2.5 1.2M16.5 9L14 10.2M8.75 12.5h.01M15.25 12.5h.01" style={{ strokeWidth: 'var(--stroke-strong)' }} /><path d="M8.5 17q3.5-3 7 0" /></Base>;



export const MOOD_ICONS = { great: MoodGreat, good: MoodGood, okay: MoodOkay, low: MoodLow, rough: MoodRough } as const;
/** Sleep quality 1-5 (Awful, Poor, Okay, Good, Great) -> the mood faces by meaning. */
export const SLEEP_ICONS = [MoodRough, MoodLow, MoodOkay, MoodGood, MoodGreat] as const;

/** One face by word, for any rating scale. */
export function FaceIcon({ name, ...p }: P & { name: keyof typeof MOOD_ICONS }) {
  const Icon = MOOD_ICONS[name];
  return <Icon {...p} />;
}

