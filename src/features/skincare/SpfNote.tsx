import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sun } from 'lucide-react';
import { useSectionOn } from '../../lib/sections.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { skinDna } from '../../lib/skin/dna.ts';
import { addDays } from '../../lib/recurrence.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import { shouldNudge, spfNumber, summarise, uvCategory, uvLevel } from '../../lib/uv.ts';
import { useSkin, useTicks } from './hooks.ts';
import { UvSheet } from './UvSheet.tsx';
import { useUv, useUvSync } from './uvStore.ts';
import './strings.ts';
import './uvStrings.ts';

/**
 * Today header chip (right of the title). With a UV forecast (Live UV, rough location) it shows all day: "UV 1 · Low" when quiet, "UV 4 · SPF 30+"
 * (or the DNA minimum when higher) once UV now or later today is 3+, or an active (retinoid / AHA) is on the skin. Without a location or data it
 * keeps the old morning "SPF today" (until midday, gone once the morning routine is ticked). Tap opens the UV sheet. Hidden when Skincare is hidden.
 */
export function SpfNote() {
  const { t } = useTranslation();
  const on = useSectionOn('skincare');
  const now = useNow();
  const today = dayKeyOf(now);
  const ticks = useTicks(today, today);
  const profile = useDnaTargetProfile();
  const min = useMemo(() => skinDna(profile).spfMin, [profile]);
  const skin = useSkin();
  useUvSync();
  const data = useUv((s) => s.data);
  const liveOn = useUv((s) => s.on);
  const [open, setOpen] = useState(false);
  const summary = useMemo(() => (data && liveOn ? summarise(data.f, now) : null), [data, liveOn, now]);
  // retinoid or AHA last night or tonight: skin is more sun-sensitive
  const activeDay = useMemo(() => skin.nights(addDays(today, -1), 2).some((n) => n.night === 'R' || n.night === 'G'), [skin, today]);
  const fallback = now.getHours() < 12 && !ticks.am.has(today);
  if (!on || (!summary && !fallback)) return null;
  const nudge = !!summary && shouldNudge(summary, activeDay);
  const n = summary ? uvLevel(summary.now) : 0;
  const spf = spfNumber(min);
  const line = summary
    ? (nudge ? t('uv.chipSpf', { n, spf }) : t('uv.chip', { n, cat: t(`uv.cat.${uvCategory(summary.now)}`) }))
    : min ? t('skin.spf.min', { n: min }) : t('skin.spf.today');
  const aria = summary ? (nudge ? t('uv.ariaSpf', { n, spf }) : t('uv.aria', { n, cat: t(`uv.cat.${uvCategory(summary.now)}`) })) : t('skin.spf.aria');
  return (
    <>
      <button type="button" className="skin-spf" data-nudge={nudge ? '' : undefined} data-testid="spf-note" aria-label={aria} onClick={() => setOpen(true)}>
        <Sun className="nav-icon" aria-hidden="true" /><span>{line}</span>
      </button>
      <UvSheet open={open} onClose={() => setOpen(false)} summary={summary} />
    </>
  );
}
