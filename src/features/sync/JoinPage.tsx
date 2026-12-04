import { useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { JoinForm } from './DevicesCard.tsx';
import './strings.ts';
import './sync.css';

/** Route /join?code=ABCD-EFGH: the QR / link lands here. Starts joining by itself when the code is in the link. */
export default function JoinPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [q] = useSearchParams();
  const code = q.get('s') ?? q.get('code') ?? ''; // `s` = the 128-bit secret from the QR link; `code` = a typed code pre-filled
  return (
    <div className="sync-page">
      <Card className="sync" data-testid="join-page">
        <div className="ui-card__title">{t('sync.joinTitle')}</div>
        <p className="ui-muted">{t('sync.intro')}</p>
        <JoinForm initial={code} autoStart={!!code} onJoined={() => navigate('/settings/settings', { replace: true })} />
      </Card>
    </div>
  );
}
