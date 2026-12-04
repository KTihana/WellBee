import { useTranslation } from 'react-i18next';
import type { MoodEntry } from '../../lib/db/entities.ts';
import { Segmented } from '../../components/ui';
import { stressOf } from '../../lib/stress.ts';
import './stressStrings.ts';

type StressBand = 'low' | 'medium' | 'high';
const BAND_TO_LEVEL: Record<StressBand, NonNullable<MoodEntry['stressLevel']>> = { low: 2, medium: 3, high: 4 };
const levelToBand = (v?: number): StressBand | '' => (!v ? '' : v <= 2 ? 'low' : v === 3 ? 'medium' : 'high');

/**
 * Optional stress level (clean 3-step Low / Medium / High Segmented bar) saved on the SAME mood entry with one tap (Undo toast).
 * Tap the chosen level again to clear it. Nothing is required.
 */
export function StressRow({ entry, update, bare }: { entry?: MoodEntry; update: (patch: Partial<MoodEntry>, message: string) => void; bare?: boolean }) {
  const { t } = useTranslation();
  const current = levelToBand(stressOf(entry));
  const pick = (band: StressBand) => {
    if (!entry) return;
    if (band === current) {
      update({ stress: undefined, stressLevel: undefined }, t('today.stress.clearMsg'));
      return;
    }
    const level = BAND_TO_LEVEL[band];
    update({ stress: undefined, stressLevel: level }, t('today.stress.saveMsg', { level: t(`today.stress.seg.${band}`) }));
  };
  const seg = (
    <Segmented
      className="checkin-card__seg"
      label={t('today.stress.title')}
      disabled={!entry}
      value={current as StressBand}
      onChange={pick}
      options={(['low', 'medium', 'high'] as const).map((b) => ({
        value: b,
        label: t(`today.stress.seg.${b}`),
        testId: `stress-${b}`,
      }))}
    />
  );
  if (bare) return seg;
  return (
    <div className="daylog" data-testid="stress-row">
      <div className="daylog__group">
        <div className="daylog__label">{t('today.stress.title')}</div>
        {seg}
      </div>
    </div>
  );
}
