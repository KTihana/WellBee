/**
 * What the Learn lists show. Every claim about benefit is limited to what the page it cites says (docs/mind-sources.md, verified 2026-11-13); a type without a
 * verified source says so honestly. Dr K links are real public HealthyGamerGG videos whose titles were confirmed through YouTube's own oEmbed. A type without a
 * verified Dr K video has no link.
 */
export const SRC = {
  nhsMind: { label: 'NHS: mindfulness', url: 'https://www.nhs.uk/mental-health/self-help/tips-and-support/mindfulness/' },
  nccih: { label: 'NCCIH: meditation and mindfulness', url: 'https://www.nccih.nih.gov/health/meditation-and-mindfulness-what-you-need-to-know' },
  buijze: { label: 'Buijze et al. 2016, PLOS ONE (Cool Challenge)', url: 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0161749' },
  raynaud: { label: 'NHS: Raynaud\'s', url: 'https://www.nhs.uk/conditions/raynauds/' },
  metOffice: { label: 'Met Office: cold water shock', url: 'https://www.metoffice.gov.uk/blog/2025/cold-water-shock-how-to-stay-safe' },
} as const;

export interface DrK { url: string; title: string }
export const DRK: Record<string, DrK> = {
  nidra: { url: 'https://www.youtube.com/watch?v=b2RhXCugEW4', title: 'Do This Meditation Before Bed' },
  metta: { url: 'https://www.youtube.com/watch?v=FQ1d5rC062c', title: 'How To Love Yourself | Meditation' },
  trataka: { url: 'https://www.youtube.com/watch?v=vBdgpxqYkQ0', title: 'Meditation to Improve Focus' },
  open: { url: 'https://www.youtube.com/watch?v=dvq48pfJa9w', title: 'What Even is Meditation?' },
};

export interface LearnType { id: string; minutes: number; sources: (keyof typeof SRC)[] }
/** Box breathing is not here: it already lives in Calm (the Box pattern). */
export const LEARN_TYPES: readonly LearnType[] = [
  { id: 'breath', minutes: 10, sources: ['nhsMind', 'nccih'] },
  { id: 'bodyScan', minutes: 10, sources: ['nhsMind'] },
  { id: 'metta', minutes: 10, sources: [] },
  { id: 'noting', minutes: 10, sources: ['nhsMind'] },
  { id: 'open', minutes: 10, sources: ['nhsMind', 'nccih'] },
  { id: 'trataka', minutes: 5, sources: ['nccih'] },
  { id: 'mantra', minutes: 10, sources: ['nccih'] },
  { id: 'walking', minutes: 10, sources: ['nhsMind'] },
  { id: 'nidra', minutes: 20, sources: [] },
];
/** The few quick types shown as chips when starting the timer or adding a session by hand. */
export const MEDITATION_CHIPS = ['breath', 'bodyScan', 'guided', 'silent'] as const;
export const COLD_TYPES = ['shower', 'plunge', 'swim'] as const;
export const PRESETS = { meditation: [300, 600, 900, 1200], cold: [30, 60, 120, 180] } as const;
