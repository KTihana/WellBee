import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/ui';
import { BLEED_GROUPS, bleedingTrend, gumSymptoms, persistentBleeding } from '../../lib/teeth.ts';
import { CHECKUP_KINDS } from '../../lib/checkups.ts';
import { useLog } from '../../lib/log';
import { addKind } from '../labs/actions.ts';
import { CheckupCard } from '../labs/CheckupCard.tsx';
import { CheckupSheet } from '../labs/CheckupSheet.tsx';
import type { Checkup } from '../../lib/db/entities.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import type { Teeth } from './data.ts';
import './strings.ts';
import './teeth.css';

/** Bleeding over six weeks, per kind of cleaning (morning brushing, evening brushing, between the teeth): a bar per week (the share of answers with bleeding), a word, and one plain sentence. No score. A calm line when it keeps showing up. */
export function TrendCard({ teeth, today }: { teeth: Teeth; today?: DateKey }) {
  const { t, i18n } = useTranslation();
  const d = today ?? teeth.today;
  const all = bleedingTrend(teeth.ticks, d);
  const persistent = persistentBleeding(teeth.ticks, d);
  const lang = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const x = (dateStr: string) => new Date(`${dateStr}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'numeric' });
  const groups = BLEED_GROUPS.map((g) => ({ g, bt: bleedingTrend(teeth.ticks, d, g) })).filter(({ bt }) => bt.weeks.some((w) => w.answered > 0));
  return (
    <Card className="teeth-trend" data-testid="teeth-trend" data-card="teeth-trend">
      <h2 className="ui-card__title">{t('teeth.gums.trend')}</h2>
      {groups.map(({ g, bt }) => {
        const share = (w: { bleeding: number; answered: number }) => (w.answered ? w.bleeding / w.answered : 0);
        const top = Math.max(...bt.weeks.map(share));
        return (
        <div key={g} className="teeth-group" data-testid="teeth-group" data-id={g} data-trend={bt.trend ?? 'few'}>
          <div className="teeth-dentist__row"><b>{t(`teeth.gums.g.${g}`)}</b><span className="ui-muted" data-testid="teeth-group-times">{t('teeth.gums.times', { n: bt.weeks.slice(-2).reduce((a, w) => a + w.bleeding, 0), total: bt.weeks.slice(-2).reduce((a, w) => a + w.answered, 0) })}</span></div>
          <ol className="teeth-bars" role="img" aria-label={t(`teeth.gums.g.${g}`)}>
            {bt.weeks.map((w) => (
              <li key={w.from} aria-label={`${t('teeth.gums.week', { day: x(w.from) })}: ${w.bleeding}/${w.answered}`}>
                <span className="teeth-bars__col"><span className="teeth-bars__bar" data-empty={!w.bleeding || undefined} style={{ height: !w.answered ? 0 : w.bleeding ? `${Math.max(20, (share(w) / top) * 100)}%` : undefined }} /></span>
                <span className="teeth-bars__x" aria-hidden="true">{x(w.from)}</span>
              </li>
            ))}
          </ol>
        </div>
        );
      })}
      <p className="teeth-trend__word" data-testid="teeth-trend-word" data-trend={all.trend ?? 'few'}>{t(`teeth.gums.${all.trend ?? 'few'}`)}</p>
      {all.cleaned && <p className="ui-muted teeth-trend__line">{t('teeth.gums.between')}</p>}
      {persistent && <p className="teeth-trend__word" data-testid="teeth-persistent">{t('teeth.gums.persistent')} <a className="ui-link" href="https://www.nhs.uk/conditions/gum-disease/" target="_blank" rel="noopener noreferrer">{t('teeth.gums.persistentSrc')}</a></p>}
    </Card>
  );
}

/** The gum chips ticked on Today ("Gums today"), summarised for the last two weeks. Nothing ticked: nothing shown. */
export function GumsLatelyCard({ teeth, today }: { teeth: Teeth; today?: DateKey }) {
  const { t } = useTranslation();
  const d = today ?? teeth.today;
  const rows = gumSymptoms(teeth.checks, d);
  if (!rows.length) return null;
  return (
    <Card className="teeth-trend" data-testid="teeth-lately" data-card="teeth-lately">
      <h2 className="ui-card__title">{t('teeth.gums.lately')}</h2>
      {rows.map((r) => <div key={r.chip} className="teeth-dentist__row" data-testid="teeth-lately-row" data-id={r.chip}><b>{t(`teeth.gum.${r.chip}`)}</b><span className="ui-muted">{t('teeth.gums.latelyDays', { count: r.days })}</span></div>)}
    </Card>
  );
}

/** Dentist visits are the Check-ups entry for the dentist (one source of truth), shown with the same card as Health > Check-ups. */
export function DentistCard({ teeth }: { teeth: Teeth }) {
  const { t } = useTranslation();
  const { items } = useLog('checkups');
  const c = items.find((x) => x.specialty === 'dentist' && !x.deletedAt);
  const [edit, setEdit] = useState<Checkup | null>(null);
  return (
    <>
      {c ? <CheckupCard c={c} today={teeth.today} onEdit={setEdit} title={t('teeth.gums.dentist')} /> : (
        <Card className="teeth-dentist" data-testid="teeth-dentist" data-card="teeth-dentist">
          <h2 className="ui-card__title">{t('teeth.gums.dentist')}</h2>
          <div className="teeth-dentist__actions">
            <Button variant="primary" onClick={() => { const k = CHECKUP_KINDS.find((x) => x.specialty === 'dentist'); if (k) void addKind(k, teeth.today); }} data-testid="teeth-dentist-add">{t('teeth.gums.set')}</Button>
          </div>
        </Card>
      )}
      <CheckupSheet checkup={edit} onClose={() => setEdit(null)} />
    </>
  );
}
