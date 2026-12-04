import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BeeMark } from '../../components/brand/BeeMark.tsx';

/** Full-screen branded loading screen shown while the encrypted store boots. */
export function LoadingScreen() {
  const { i18n } = useTranslation();
  const hr = i18n.language === 'hr';
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => setStep(1), 650);
    return () => window.clearTimeout(id);
  }, []);

  const tagline = hr ? 'Živi dugo. Živi dobro.' : 'Live long. Live well.';
  const status = step === 0
    ? (hr ? 'Budimo tvoj dan' : 'Waking up your day')
    : (hr ? 'Skoro gotovo' : 'Almost ready');

  return (
    <div className="wb-splash" role="status" aria-live="polite" data-testid="loading-screen">
      <div className="wb-splash__bee"><BeeMark animated /></div>
      <div className="wb-splash__word">Well<b>Bee</b></div>
      <div className="wb-splash__tag">{tagline}</div>
      <div className="wb-splash__bar" aria-hidden="true"><i /></div>
      <div className="wb-splash__status">{status}</div>
    </div>
  );
}
