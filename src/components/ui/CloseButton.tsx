import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

/** Header close control of every sheet: X + "Close" (one string, `common.close`). */
export function CloseButton({ onClick, testId }: { onClick: () => void; testId?: string }) {
  const { t } = useTranslation();
  return <Button size="sm" onClick={onClick} data-testid={testId}><X className="nav-icon" aria-hidden="true" />{t('common.close')}</Button>;
}
