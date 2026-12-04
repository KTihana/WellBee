import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import './strings.ts';

/** The quiet heat line: heat tools on and no protectant on the shelf. */
export function HeatNote() {
  const { t } = useTranslation();
  return <p className="hair-note" data-testid="hair-heat"><TriangleAlert className="nav-icon" aria-hidden="true" /><span>{t('hair.hero.heat')}</span></p>;
}
