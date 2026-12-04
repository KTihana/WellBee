import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, Disclosure, RemoveButton } from '../../components/ui';
import type { Dream } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { appendDictation } from '../../lib/speech/text.ts';
import { Choice, SwitchRow } from '../calendar/ScheduleFields.tsx';
import { DictationControls, DictationStatus } from './DictationBar.tsx';
import { useDictation } from './useDictation.ts';
import './dreamStrings.ts';
import './strings.ts';

export type DreamInput = Pick<Dream, 'text' | 'lucid' | 'vividness' | 'tags'>;

/** Tags used before, most used first (suggestions in the tag field). */
export function usedTags(dreams: Dream[], limit = 8): string[] {
  const n = new Map<string, number>();
  for (const d of dreams) if (!d.deletedAt) for (const t of d.tags ?? []) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([t]) => t);
}

interface Props {
  onSave: (d: DreamInput) => void;
  /** edit mode: start from this dream; the form keeps its values after saving and shows Remove next to Save */
  initial?: Dream;
  onRemove?: () => void;
  /** start listening as soon as the form opens (the diary's mic button) */
  autoDictate?: boolean;
}

/**
 * The dream input shared by Today's check-in, the Sleep page and the dream diary: text (typed or dictated on this device) and the lucid
 * switch up front; vividness and tags behind "More". Everything is optional.
 */
export function DreamFields({ onSave, initial, onRemove, autoDictate }: Props) {
  const { t } = useTranslation();
  const uid = useId();
  const [text, setText] = useState(initial?.text ?? '');
  const [lucid, setLucid] = useState(initial?.lucid ?? false);
  const [more, setMore] = useState(!!(initial && (initial.vividness || initial.tags?.length)));
  const [vividness, setVividness] = useState<Dream['vividness']>(initial?.vividness);
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [draft, setDraft] = useState('');
  const dictation = useDictation((piece) => setText((cur) => appendDictation(cur, piece)));
  const started = useRef(false);
  useEffect(() => { if (autoDictate && !started.current) { started.current = true; void dictation.toggle(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useLog('dreams');
  const suggestions = useMemo(() => usedTags(all.items, 12).filter((x) => !tags.includes(x)).slice(0, 6), [all.items, tags]);
  const ready = !!text.trim() || lucid;
  const addTag = (raw: string) => {
    const v = raw.trim().replace(/^#/, '').slice(0, 24);
    if (v && !tags.some((x) => x.toLowerCase() === v.toLowerCase())) setTags([...tags, v]);
    setDraft('');
  };
  const reset = () => { setText(''); setLucid(false); setVividness(undefined); setTags([]); setDraft(''); setMore(false); };
  const save = () => {
    const pending = draft.trim() ? [...tags, draft.trim().replace(/^#/, '').slice(0, 24)] : tags;
    onSave({ text: text.trim(), lucid, tags: pending, ...(vividness ? { vividness } : {}) });
    if (!initial) reset();
  };
  return (
    <div className="checkin__dream" data-testid="dream-fields">
      <div className="dream-head">
        <label htmlFor={`${uid}-t`} className="field__label">{t('sleep.dreamFields.text')}</label>
        <DictationControls d={dictation} />
      </div>
      <textarea id={`${uid}-t`} className="ui-input checkin__text" rows={4} placeholder={t('sleep.dreamFields.ph')} value={text} onChange={(e) => setText(e.target.value)} data-testid="dream-text" />
      <DictationStatus d={dictation} />
      <SwitchRow label={t('sleep.dreamFields.lucid')} on={lucid} onToggle={() => setLucid(!lucid)} testId="dream-lucid" />
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="dream-more">{more ? t('sleep.dreamFields.less') : t('sleep.dreamFields.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <span className="field__label">{t('sleep.dreamFields.vividness')}</span>
            <Choice label={t('sleep.dreamFields.vividness')} cols={5} options={([1, 2, 3, 4, 5] as const).map((v) => ({ key: String(v), label: String(v), on: vividness === v, onPick: () => setVividness(vividness === v ? undefined : v), testId: `vivid-${v}` }))} />
          </div>
          <div className="field">
            <label htmlFor={`${uid}-tag`} className="field__label">{t('sleep.dreamDetail.tags')}</label>
            {tags.length > 0 && <div className="ui-chips" data-testid="dream-tags">{tags.map((x) => <Chip key={x} active onClick={() => setTags(tags.filter((y) => y !== x))} aria-label={`${x}, ${t('food.remove')}`}>{x}</Chip>)}</div>}
            <input id={`${uid}-tag`} className="ui-input field__input" value={draft} maxLength={24} placeholder={t('sleep.dreamDetail.tagPh')} enterKeyHint="done" onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(draft); } }} onBlur={() => draft.trim() && addTag(draft)} data-testid="dream-tag-input" />
            {suggestions.length > 0 && <div className="ui-chips" aria-label={t('sleep.dreamDetail.suggested')} data-testid="dream-tag-suggestions">{suggestions.map((x) => <Chip key={x} onClick={() => addTag(x)}>{x}</Chip>)}</div>}
          </div>
        </div>
      )}
      {onRemove ? (
        <div className="sheet__actions">
          <RemoveButton onClick={onRemove} data-testid="dream-remove" />
          <Button variant="primary" className="sheet__save" disabled={!ready} onClick={save} data-testid="dream-save">{t('sleep.dreamFields.saveEdit')}</Button>
        </div>
      ) : (
        <Button variant="primary" disabled={!ready} onClick={save} data-testid="dream-save">{t('sleep.dreamFields.save')}</Button>
      )}
    </div>
  );
}
