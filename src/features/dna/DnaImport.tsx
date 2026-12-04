import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUp, Lock } from 'lucide-react';
import { Button } from '../../components/ui';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { useSettings } from '../../store/settings';
import { importWithPin } from './protectedActions.ts';
import './importStrings.ts';

const fmtN = (n: number, lang: string) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-US');
const ACCEPT = '.csv,.txt,.tsv,.vcf,.zip,.gz,text/csv,text/plain,application/zip,application/gzip';

/** Same page on https: dev maps :3000 -> :3443, otherwise just the protocol changes. */
export function secureUrl(href: string): string {
  const u = new URL(href);
  u.protocol = 'https:';
  if (u.port === '3000') u.port = '3443';
  return u.toString();
}

/** Insecure (plain http) page: a link-button to the https version replaces the import button. */
function OpenSecure({ variant }: { variant: 'primary' | 'secondary' }) {
  const { t } = useTranslation();
  return (
    <>
      <a className={`ui-btn${variant === 'primary' ? ' ui-btn--primary' : ''}`} href={secureUrl(window.location.href)} data-testid="dna-open-secure">
        <Lock className="nav-icon" aria-hidden="true" />{t('dna.import.openSecure')}
      </a>
      <p className="dna-muted">{t('dna.import.certNote')}</p>
    </>
  );
}

/** One tap opens the file picker (no passwords, no forms). Progress, errors and the summary appear under it. */
export function DnaImportButton({ label, variant = 'primary', reason = 'add' }: { label?: string; variant?: 'primary' | 'secondary'; reason?: 'add' | 'replace' }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  const status = useDna((s) => s.import);
  const pregnancy = useSettings((s) => s.pregnancy);
  const busy = status.phase === 'working';
  if (typeof window !== 'undefined' && window.isSecureContext === false) return <OpenSecure variant={variant} />;
  return (
    <>
      <Button variant={variant} disabled={busy} onClick={() => { if (useDna.getState().startImport()) ref.current?.click(); }} data-testid="dna-import-button">
        <FileUp className="nav-icon" aria-hidden="true" />{label ?? t('dna.import.button')}
      </Button>
      <input ref={ref} type="file" hidden accept={ACCEPT} data-testid="dna-import-input" aria-label={t('dna.import.button')}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = ''; // the same file can be picked again
          if (f) void importWithPin(f, { pregnancyMode: pregnancy }, reason);
        }} />
    </>
  );
}

/** Progress line, friendly error, or the counts-only summary. Renders nothing when idle. */
export function DnaImportStatus() {
  const { t, i18n } = useTranslation();
  const s = useDna((s0) => s0.import);
  const dismiss = useDna((s0) => s0.dismissImport);
  if (s.phase === 'idle') return null;
  if (s.phase === 'working') {
    return (
      <div className="dna-import__progress" role="status" data-testid="dna-import-working">
        <span className="dna-import__bar" aria-hidden="true" />
        <span className="dna-muted">{t(`dna.import.${s.stage}`)}</span>
      </div>
    );
  }
  if (s.phase === 'error') {
    const key = s.reason === 'insecure' ? 'insecure' : s.reason === 'unreadable' ? 'unreadable' : s.reason === 'too-large' ? 'tooLarge' : 'failed';
    return <p className="dna-text" role="alert" data-testid={`dna-import-${s.reason}`}>{t(`dna.import.${key}`)}</p>;
  }
  const { summary, markers } = s;
  const name = t(`dna.import.fmt.${summary.format}`, { defaultValue: t('dna.import.fmt.unknown') });
  return (
    <div className="dna-import__done" role="status" data-testid="dna-import-done">
      <h3 className="dna-card-title">{t('dna.import.doneTitle')}</h3>
      <ul className="dna-list">
        <li>{name}{summary.chip ? ` (${t('dna.import.chip', { chip: summary.chip })})` : ''}</li>
        <li>{t('dna.import.read', { n: fmtN(summary.snps, i18n.language) })}</li>
        {markers != null && <li>{t('dna.import.found', { n: fmtN(markers, i18n.language) })}</li>}
      </ul>
      <p className="dna-muted">{t('dna.import.encrypted')}</p>
      <div><Button size="sm" onClick={dismiss}>{t('dna.import.done')}</Button></div>
    </div>
  );
}
