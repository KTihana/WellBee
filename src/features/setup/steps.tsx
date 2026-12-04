import { useTranslation } from 'react-i18next';
import { Chip, Segmented, TimeRange } from '../../components/ui';
import type { Equipment, Goal, PregnancyMode, Profile, SkinConcern, SkinType } from '../../lib/db/entities.ts';
import { DIETS, dietOf } from '../../lib/diet.ts';
import { SALT, saltChoice, saltPatch } from '../../lib/saltChoice.ts';
import { FolderPicker, type CodeDraft } from '../backup/BackupParts.tsx';
import './strings.ts';
import '../sleep/strings.ts';

export type Draft = Partial<Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>>;
interface StepProps { draft: Draft; set: (patch: Draft) => void }

export const GOALS: Goal[] = ['longevity', 'skin', 'strength', 'fatLoss', 'energy', 'sleep', 'cycle'];
const SKIN: SkinType[] = ['dry', 'normal', 'oily', 'combination', 'sensitive'];
const CONCERNS: SkinConcern[] = ['acne', 'pigmentation', 'aging', 'redness', 'dryness', 'dullness'];
const EQUIP: Equipment[] = ['none', 'dumbbells', 'bands', 'barbell', 'machines', 'kettlebell', 'bench'];
const PREG: { v: PregnancyMode; k: string }[] = [{ v: 'off', k: 'pregOff' }, { v: 'trying', k: 'pregTrying' }, { v: 'pregnant', k: 'pregPregnant' }];

const toggle = <T,>(list: T[] | undefined, v: T): T[] => ((list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]);
const num = (s: string): number | undefined => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined; };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="su-field"><span>{label}</span>{children}</label>;
}

export function GoalsStep({ draft, set }: StepProps) {
  const { t } = useTranslation();
  return (
    <div className="ui-chips su-chips" role="group" aria-label={t('setup.goalsTitle')}>
      {GOALS.map((g) => (
        <Chip key={g} active={draft.goals?.includes(g)} onClick={() => set({ goals: toggle(draft.goals, g) })}>{t(`setup.goal.${g}`)}</Chip>
      ))}
    </div>
  );
}

export function BodyStep({ draft, set }: StepProps) {
  const { t } = useTranslation();
  return (
    <div className="su-fields">
      <div className="su-row">
        <Field label={t('setup.height')}>
          <input className="ui-input" inputMode="decimal" value={draft.heightCm ?? ''} onChange={(e) => set({ heightCm: num(e.target.value) })} />
        </Field>
        <Field label={t('setup.weight')}>
          <input className="ui-input" inputMode="decimal" value={draft.weightKg ?? ''} onChange={(e) => set({ weightKg: num(e.target.value) })} />
        </Field>
      </div>
      <div className="su-row su-row--single">
        <Field label={t('setup.age')}>
          <input className="ui-input" inputMode="numeric" value={draft.ageYears ?? ''} onChange={(e) => set({ ageYears: num(e.target.value) })} />
        </Field>
        <Field label={t('setup.birth')}>
          <input type="date" className="ui-input" value={draft.birthDate ?? ''} onChange={(e) => set({ birthDate: e.target.value || undefined })} />
        </Field>
      </div>
    </div>
  );
}

export function CycleStep({ draft, set }: StepProps) {
  const { t } = useTranslation();
  const unknown = !!draft.cycleUnknown;
  return (
    <div className="su-fields">
      <Field label={t('setup.lastPeriod')}>
        <input type="date" className="ui-input" disabled={unknown} value={draft.lastPeriodStart ?? ''} onChange={(e) => set({ lastPeriodStart: e.target.value || undefined })} />
      </Field>
      <Field label={t('setup.cycleLen')}>
        <input className="ui-input" inputMode="numeric" placeholder="28" disabled={unknown} value={draft.cycleLengthDays ?? ''} onChange={(e) => set({ cycleLengthDays: num(e.target.value) })} />
      </Field>
      <div className="ui-chips">
        <Chip active={unknown} onClick={() => set({ cycleUnknown: !unknown, ...(unknown ? {} : { lastPeriodStart: undefined, cycleLengthDays: undefined }) })}>{t('setup.cycleUnknown')}</Chip>
      </div>
    </div>
  );
}

export function BackupStep(_props: { code?: CodeDraft; onCode?: (c: CodeDraft) => void; error?: string }) {
  return (
    <div className="su-fields">
      <FolderPicker />
    </div>
  );
}

/** Questions that are normally asked later, in context (askOnce). Shown together only in "Edit my profile". */
export function MoreStep({ draft, set }: StepProps) {
  const { t } = useTranslation();
  return (
    <div className="su-fields">
      <TimeRange start={draft.bedTime ?? '23:00'} end={draft.wakeTime ?? '07:00'} onStart={(v) => set({ bedTime: v })} onEnd={(v) => set({ wakeTime: v })}
        startLabel={t('setup.bed')} endLabel={t('setup.wake')} startShort={t('sleep.bedShort')} endShort={t('sleep.wakeShort')} />
      <div className="su-group"><span className="su-label">{t('setup.skinType')}</span>
        <div className="ui-chips">{SKIN.map((s) => <Chip key={s} active={draft.skinType === s} onClick={() => set({ skinType: draft.skinType === s ? undefined : s })}>{t(`setup.skin.${s}`)}</Chip>)}</div></div>
      <div className="su-group"><span className="su-label">{t('setup.concerns')}</span>
        <div className="ui-chips">{CONCERNS.map((c) => <Chip key={c} active={draft.skinConcerns?.includes(c)} onClick={() => set({ skinConcerns: toggle(draft.skinConcerns, c) })}>{t(`setup.concern.${c}`)}</Chip>)}</div></div>
      <div className="su-group"><span className="su-label">{t('setup.place')}</span>
        <Segmented label={t('setup.place')} value={draft.trainingPlace as 'home' | 'gym'} onChange={(p) => set({ trainingPlace: p })} options={(['home', 'gym'] as const).map((p) => ({ value: p, label: t(`setup.${p}`) }))} /></div>
      <div className="su-group"><span className="su-label">{t('setup.equipment')}</span>
        <div className="ui-chips">{EQUIP.map((q) => <Chip key={q} active={draft.equipment?.includes(q)} onClick={() => set({ equipment: toggle(draft.equipment, q) })}>{t(`setup.equip.${q}`)}</Chip>)}</div></div>
      <div className="su-group"><span className="su-label">{t('setup.diet')}</span>
        <div className="ui-chips" role="group" aria-label={t('setup.diet')}>{DIETS.map((d) => <Chip key={d} active={dietOf(draft) === d} onClick={() => set({ diet: d, dietChosen: true })}>{t(`setup.dietKind.${d}`)}</Chip>)}</div></div>
      <div className="su-group"><span className="su-label">{t('setup.salt')}</span>
        <Segmented label={t('setup.salt')} value={saltChoice(draft)} onChange={(v) => set(saltPatch(v))} options={SALT.map((v) => ({ value: v, label: t(`setup.salt_${v}`) }))} testId="setup-salt" /></div>
      <Field label={t('setup.allergies')}>
        <input className="ui-input" value={(draft.allergies ?? []).join(', ')} onChange={(e) => set({ allergies: e.target.value.split(',').map((x) => x.trimStart()) })} />
      </Field>
      <div className="su-group"><span className="su-label">{t('setup.pregnancy')}</span>
        <Segmented label={t('setup.pregnancy')} value={draft.pregnancyMode ?? 'off'} onChange={(m) => set({ pregnancyMode: m })} options={PREG.map((m) => ({ value: m.v, label: t(`setup.${m.k}`) }))} /></div>
    </div>
  );
}
