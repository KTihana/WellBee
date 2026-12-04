import { useTranslation } from 'react-i18next';
import { PackageX, ShoppingCart } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { ranOut, useRanOutAsk, type RanChoice, type RanKind } from './ranOut.ts';
import './strings.ts';

/** The ONE "Ran out" trigger (same icon and word on every shelf). */
export function RanOutButton({ onClick, testId = 'ranout' }: { onClick: () => void; testId?: string }) {
  const { t } = useTranslation();
  return <Button onClick={onClick} data-testid={testId}><PackageX className="nav-icon" aria-hidden="true" />{t('ranOut.button')}</Button>;
}

/** The ONE choice, in place of a sheet's action row: "Add to shopping list" (primary) or "No thanks". */
export function RanOutChoice({ onChoose, testId = 'ranout' }: { onChoose: (c: RanChoice) => void; testId?: string }) {
  const { t } = useTranslation();
  return (
    <div className="sheet__actions" role="group" aria-label={t('ranOut.button')} data-testid={`${testId}-choice`}>
      <Button onClick={() => onChoose('ignore')} data-testid={`${testId}-no`}>{t('ranOut.noThanks')}</Button>
      <Button variant="primary" className="sheet__save" onClick={() => onChoose('list')} data-testid={`${testId}-list`}><ShoppingCart className="nav-icon" aria-hidden="true" />{t('ranOut.addToList')}</Button>
    </div>
  );
}

/** Offered by itself when a mask's last single use or a supplement pack is gone (mounted once in the app shell). */
export function RanOutPrompt() {
  const { t } = useTranslation();
  const { ask, set } = useRanOutAsk();
  const choose = (kind: RanKind, id: string) => (c: RanChoice) => { set(null); void ranOut(kind, id, c); };
  return (
    <Sheet open={!!ask} onClose={() => set(null)} labelledBy="ranout-title">
      {ask && (
        <div className="sheet__body" data-testid="ranout-prompt">
          <div className="sheet__head">
            <h2 id="ranout-title" className="ui-card__title">{t('ranOut.ask', { name: ask.name })}</h2>
            <CloseButton onClick={() => set(null)} />
          </div>
          <RanOutChoice onChoose={choose(ask.kind, ask.id)} testId="ranout-auto" />
        </div>
      )}
    </Sheet>
  );
}
