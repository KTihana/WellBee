import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure, Card, SeeLink } from '../../components/ui';
import type { CycleFlag, CycleFlagKind } from '../../lib/cycleFlags.ts';
import { EvidenceBadge } from '../dna/parts.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import type { Evidence } from './tips.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { dnaForFlag } from './dnaCycle.ts';
import { DnaLines } from './DnaLines.tsx';
import './strings.ts';

/**
 * Where each flag's evidence comes from. `ref` = the docs/evidence entry (id); `level` is that entry's grade shown as a badge.
 */
export const FLAG_EVIDENCE: Record<CycleFlagKind, { level: Evidence; source: string; ref?: string }> = {
  irregular: { level: 'strong', ref: 'res.cycle.figo-normal', source: 'Munro 2018, FIGO systems for normal and abnormal uterine bleeding (2018 revisions), Int J Gynaecol Obstet' },
  missed: { level: 'strong', ref: 'res.cycle.vital-sign', source: 'ACOG Committee Opinion 651, Menstruation in girls and adolescents: using the menstrual cycle as a vital sign (2015)' },
  heavy: { level: 'moderate', ref: 'res.nutr.iron-veg', source: 'Pawlak 2018, Iron status of vegetarian adults, Am J Lifestyle Med; NICE NG88 heavy menstrual bleeding (2018)' },
  pain: { level: 'strong', ref: 'res.cycle.dysmenorrhea', source: 'ACOG Committee Opinion 760, Dysmenorrhea and endometriosis in the adolescent (2018)' },
};

/** One quiet card, only when a flag fires: short wording, Why? with evidence and source, and the lab link for heavy periods. */
export function FlagsCard({ flags }: { flags: CycleFlag[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<CycleFlagKind | null>(null);
  const recs = useDnaRecs('cycle');
  if (!flags.length) return null;
  return (
    <Card className="cycle-flags ui-stack" data-testid="cycle-flags">
      <div className="ui-card__title">{t('cycle.flags.title')}</div>
      <ul className="cycle-flags__list">
        {flags.map((f) => {
          const k = f.kind;
          const isOpen = open === k;
          const base = k === 'irregular' ? `cycle.flags.irregular.${f.reason}` : `cycle.flags.${k}`;
          const title = t(`${base}.title`);
          const text = k === 'heavy' ? t(`cycle.flags.heavy.${f.reason}`, { n: f.facts.periodDays }) : t(`${base}.text`, { min: f.facts.min, max: f.facts.max, n: f.facts.days });
          const ev = FLAG_EVIDENCE[k];
          return (
            <li key={k} className="cycle-flag" data-testid={`flag-${k}`}>
              <div className="cycle-flag__title">{title}</div>
              <p className="cycle-flag__text">{text}</p>
              {f.suggestLab && <SeeLink to="/health/labs" data-testid="flag-labs">{t('cycle.flags.openLabs')}</SeeLink>}
              <Disclosure open={isOpen} onToggle={() => setOpen(isOpen ? null : k)} testId={`flag-why-${k}`}>{t('cycle.why')}</Disclosure>
              {isOpen && (
                <div className="cycle-flag__why">
                  <p className="ui-muted">{t(k === 'irregular' ? 'cycle.flags.irregular.why' : `cycle.flags.${k}.why`)}</p>
                  <EvidenceBadge level={ev.level} />
                  <DnaLines lines={dnaForFlag(recs, k)} />
                  <p className="ui-muted cycle-flag__source">{t('cycle.flags.source')}: {ev.source}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
