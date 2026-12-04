import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { exerciseByName } from '../../lib/fitness/library.ts';
import { chipText } from './dnaTips.ts';
import { useFitDna } from './TipsCard.tsx';
import './strings.ts';

const COMPOUND = new Set(['squat', 'hinge', 'lunge', 'push', 'pull']);
const LOWER = new Set(['squat', 'hinge', 'lunge']);

/** Gene cue cards in the live workout: a gene chip and one short cue for the exercise on screen. Only what the DNA engine backs; nothing without DNA. */
export function GeneCues({ name }: { name: string }) {
  const { t } = useTranslation();
  const dna = useFitDna();
  const e = exerciseByName(name);
  if (!dna || !e) return null;
  const cues: { key: string; chip: string; text: string }[] = [];
  const rep = dna.repRange?.markers[0];
  if (rep && (COMPOUND.has(e.pattern) || e.id === 'hip-thrust')) cues.push({ key: 'rep', chip: chipText(rep), text: t('fit.cue.rep', { min: dna.repRange!.min, max: dna.repRange!.max }) });
  const joint = dna.warmUp?.markers[0];
  if (joint && (LOWER.has(e.pattern) || e.muscles.includes('quads') || e.id === 'hip-thrust')) cues.push({ key: 'joint', chip: chipText(joint), text: t('fit.cue.joint') });
  if (!cues.length) return null;
  return (
    <Card className="ui-stack live-cues" data-testid="live-gene-cues">
      <ul className="fit-tips">
        {cues.map((c) => (
          <li key={c.key} className="fit-tip fit-tip--cue"><span className="ui-chip fit-tip__gene">{c.chip}</span><span className="fit-tip__text">{c.text}</span></li>
        ))}
      </ul>
    </Card>
  );
}
