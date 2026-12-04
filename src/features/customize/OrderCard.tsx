import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import '../../components/ui/sortStrings';
import { removedToast } from '../routine/undo';
import { useCardOrders } from '../../store/cardOrder';

/** Customize: the one place to put every page's cards back in their usual order. No confirm; the toast's Undo restores the arrangement she had. */
export function OrderCard() {
  const { t } = useTranslation();
  const reset = () => {
    const before = useCardOrders.getState().orders;
    useCardOrders.getState().resetAll();
    removedToast(t('sort.resetDone'), () => { for (const [k, v] of Object.entries(before)) if (v.length) useCardOrders.getState().setOrder(k, v); });
  };
  return (
    <Card data-testid="customize-order">
      <Button block onClick={reset} data-testid="order-reset-all"><RotateCcw className="nav-icon" aria-hidden="true" />{t('sort.resetAll')}</Button>
    </Card>
  );
}
