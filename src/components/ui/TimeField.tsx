import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTyping, isBadTime, parseTime } from './timeText.ts';
import './timeStrings.ts';

interface Props {
  /** "HH:MM" (24 h) or '' when empty. */
  value: string;
  /** Called with a valid "HH:MM" only. An empty box clears only when allowEmpty is set (then ''). */
  onChange: (v: string) => void;
  id?: string;
  label?: string;
  allowEmpty?: boolean;
  /** Enter / Next: move on (e.g. focus the next field). Without it Enter submits the form. */
  onNext?: () => void;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
  testId?: string;
}

/** One way to enter a time of day everywhere: type digits, the colon appears ("2330" -> 23:30, "730" -> 07:30). No wheels or clock pickers. */
export function TimeField({ value, onChange, id, label, allowEmpty, onNext, inputRef, className, testId }: Props) {
  const { t } = useTranslation();
  const uid = useId();
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(value); }, [value, focused]);
  const start = useRef(value); // the last valid value before editing began
  const bad = isBadTime(draft);

  const commit = () => {
    const p = parseTime(draft);
    if (p) { setDraft(p); if (p !== value) onChange(p); }
    else if (allowEmpty && !draft.trim()) { setDraft(''); if (value) onChange(''); }
    else { setDraft(start.current); if (start.current !== value) onChange(start.current); } // keep the last valid value
  };

  return (
    <>
      <input
        id={id} ref={inputRef} type="text" inputMode="numeric" enterKeyHint={onNext ? 'next' : 'done'}
        autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={5} placeholder={t('timeField.hint')} aria-label={id ? undefined : label}
        aria-invalid={bad || undefined} aria-describedby={bad ? `${uid}-bad` : undefined}
        className={`ui-input field__input time-field${bad ? ' time-field--bad' : ''}${className ? ` ${className}` : ''}`}
        value={draft} data-testid={testId}
        onFocus={(e) => { const el = e.currentTarget; start.current = value; setFocused(true); el.select(); setTimeout(() => el.select(), 0); }}
        onMouseUp={(e) => e.preventDefault()}
        onChange={(e) => {
          const prev = draft;
          let next = e.target.value;
          if (next.length < prev.length) next = next.replace(/:$/, ''); // backspace over the colon removes a digit too
          next = formatTyping(next);
          setDraft(next);
          const p = parseTime(next);
          if (p && /^\d{1,2}:\d{2}$/.test(next) && p !== value) onChange(p); // live: duration follows while typing
        }}
        onBlur={() => { setFocused(false); commit(); }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          commit();
          if (onNext) { e.preventDefault(); onNext(); }
        }}
      />
      {bad && <span id={`${uid}-bad`} className="time-field__note" data-testid="time-bad">{t('timeField.bad')}</span>}
    </>
  );
}
