import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Info, TriangleAlert } from 'lucide-react';
import { Disclosure } from '../../components/ui';
import type { Clash } from '../../lib/skin/clash.ts';
import './strings.ts';

/** Quiet clash lines: icon + one sentence, with "Why?" (evidence and source). A note (the plan already keeps the pair apart) gets the info icon. */
export function ClashLines({ clashes }: { clashes: readonly Clash[] }) {
  if (!clashes.length) return null;
  return <ul className="skin-clash" data-testid="skin-clash">{clashes.map((c) => <ClashLine key={c.id} c={c} />)}</ul>;
}

function ClashLine({ c }: { c: Clash }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const Icon = c.level === 'warn' ? TriangleAlert : Info;
  return (
    <li className="skin-clash__item" data-testid="skin-clash-line" data-clash={c.id} data-level={c.level}>
      <span className="skin-clash__row"><Icon className="nav-icon" aria-hidden="true" /><span>{t(`skin.clash.${c.id}`)}</span></span>
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="skin-clash-why">{t('skin.clash.why')}</Disclosure>
      {open && <p className="ui-muted skin-clash__why" data-testid="skin-clash-why-text">{t(`skin.clash.${c.id}Why`)}</p>}
    </li>
  );
}
