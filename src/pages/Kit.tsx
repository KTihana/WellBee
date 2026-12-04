import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MOOD_ICONS, SLEEP_ICONS } from '../components/ui/FaceIcons.tsx';
import { MoodLegend } from '../features/today/MoodLegend.tsx';
import { MOOD_SCALE } from '../features/today/scales.ts';
import { ActivityCard } from '../features/fitness';
import { ResultLines } from '../features/experiments/ExperimentsPage.tsx';
import type { ExperimentResult } from '../lib/experiments.ts';
import { Button, Card, Tick, Chip, DaySwitcher, ListRow, ProgressRing, SectionHeader, SwitchRow, ConfirmSheet } from '../components/ui';

export function Kit() {
  const { t } = useTranslation();
  const [checked, setChecked] = useState([true, false]);
  const [tab, setTab] = useState(0);
  const [day, setDay] = useState('2026-11-09');
  return (
    <>
      <SectionHeader eyebrow={t('kit.eyebrow')} title={t('kit.title')} />
      <div className="page-grid">
        <Card variant="hero" className="span-2 ui-stack">
          <div className="ui-muted">{t('kit.hero')}</div>
          <div className="ui-cluster">
            <div><div className="ui-stat">1,126</div><div className="ui-stat-label">{t('kit.kcal')}</div></div>
            <div><div className="ui-stat">Day 18</div><div className="ui-stat-label">Luteal</div></div>
          </div>
        </Card>
        <Card variant="fitness"><div className="ui-card__title">Fitness</div></Card>
        <Card variant="sleep"><div className="ui-card__title">Sleep</div></Card>
        <Card variant="skin"><div className="ui-card__title">Skincare</div></Card>
        <Card className="ui-stack">
          <div className="ui-card__title">Buttons</div>
          <div className="ui-chips">
            <Button variant="primary">{t('kit.primary')}</Button>
            <Button>{t('kit.secondary')}</Button>
            <Button variant="add" size="sm">{t('common.add')}</Button>
          </div>
          <div><Button variant="primary" block>{t('kit.logFood')}</Button></div>
        </Card>
        <Card className="ui-stack">
          <div className="ui-card__title">Day switcher</div>
          <DaySwitcher day={day} today="2026-11-09" onChange={setDay} />
        </Card>
        <Card className="ui-stack">
          <div className="ui-card__title">Switch</div>
          <SwitchRow label="On" on onToggle={() => {}} />
          <SwitchRow label="Off" on={false} onToggle={() => {}} />
        </Card>
        <Card className="ui-stack">
          <div className="ui-card__title">Chips</div>
          <div className="ui-chips">
            {['Diary', 'Recipes', 'Pantry'].map((l, i) => (
              <Chip key={l} active={tab === i} onClick={() => setTab(i)}>{l}</Chip>
            ))}
            <Chip>FTO AA</Chip>
          </div>
        </Card>
        <Card>
          <ListRow label={<b>Your plan</b>} value={t('kit.planDone')} />
          <ListRow label={t('kit.water')} trailing={<Tick label={t('kit.water')} checked={checked[0]} onChange={(e) => setChecked([e.target.checked, checked[1]])} />} />
          <ListRow label={t('kit.walk')} trailing={<Tick label={t('kit.walk')} checked={checked[1]} onChange={(e) => setChecked([checked[0], e.target.checked])} />} />
        </Card>
        <Card className="ui-stack">
          <div className="ui-card__title">ProgressRing</div>
          <div className="ui-cluster">
            <ProgressRing value={525} max={1650}>525</ProgressRing>
            <div className="ui-grow"><div className="ui-progress"><span style={{ width: '40%' }} /></div></div>
          </div>
        </Card>
        <Card className="ui-stack">
          <div className="ui-card__title">{t('today.mood.title')}</div>
          <div className="ui-cluster">
            {MOOD_SCALE.map((m) => { const Icon = MOOD_ICONS[m.key]; return <span key={m.key} className="emoji-btn__face" style={{ background: m.colour, color: m.ink, borderRadius: '50%' }}><Icon /></span>; })}
          </div>
          <div className="ui-cluster">{SLEEP_ICONS.map((Icon, i) => <span key={i} className="emoji-btn__face"><Icon /></span>)}</div>
          <MoodLegend />
        </Card>
        <ActivityCard />
        <ConfirmDemo />
        <Card className="ui-stack"><div className="ui-card__title">Experiment result</div><ResultLines result={DEMO_RESULT} /></Card>
      </div>
    </>
  );
}

/** Dev-only: the shared confirm sheet (DNA remove, device unpair); `?confirm=1` opens it for screenshots. */
function ConfirmDemo() {
  const [open, setOpen] = useState(() => typeof location !== 'undefined' && /confirm=1/.test(location.hash));
  return (
    <Card className="ui-stack">
      <div className="ui-card__title">ConfirmSheet</div>
      <Button className="sheet__delete" onClick={() => setOpen(true)} data-testid="kit-confirm">Remove</Button>
      {open && <ConfirmSheet testId="kit-confirm-sheet" title="Remove your DNA?" text="This deletes your DNA results from this device for good and cannot be undone. You can add your file again any time." cancelLabel="Keep it" confirmLabel="Remove" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} />}
    </Card>
  );
}

const span = { from: '2026-11-01', to: '2026-11-14' };
const DEMO_RESULT: ExperimentResult = {
  before: span, during: span, ticked: 9, days: 14, lowAdherence: true,
  metrics: [
    { metric: 'sleep', cmp: { verdict: 'up', before: 3.1, during: 4.0, nBefore: 12, nDuring: 13 } },
    { metric: 'mood', cmp: { verdict: 'same', before: 3.6, during: 3.7, nBefore: 9, nDuring: 11 } },
    { metric: 'skin', cmp: { verdict: 'notEnough', nBefore: 2, nDuring: 6 } },
  ],
};
