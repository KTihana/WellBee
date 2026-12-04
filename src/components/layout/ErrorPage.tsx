import { Component, type ReactNode } from 'react';
import { useRouteError } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';

const messageOf = (e: unknown) =>
  e instanceof Error ? e.message : typeof e === 'string' ? e : JSON.stringify(e) ?? String(e);

/** Themed fallback. The stack is never shown; the message only in dev. */
export function ErrorView({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return (
    <div className="error-page">
      <div className="error-card" role="alert">
        <h1 className="error-card__title">{t('error.title')}</h1>
        <p className="error-card__text">{t('error.text')}</p>
        <div className="error-card__actions">
          <Button variant="primary" onClick={() => window.location.reload()}>{t('error.reload')}</Button>
          <Button onClick={() => { window.location.hash = '#/'; window.location.reload(); }}>{t('error.today')}</Button>
        </div>
        {import.meta.env.DEV && (
          <details className="error-card__details">
            <summary>{t('error.details')}</summary>
            <pre>{messageOf(error)}</pre>
          </details>
        )}
      </div>
    </div>
  );
}

/** Router errorElement (root and group layouts). */
export function RouteError() {
  return <ErrorView error={useRouteError()} />;
}

/** Top-level React error boundary for anything outside the router's reach. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown; failed: boolean }> {
  state = { error: null as unknown, failed: false };
  static getDerivedStateFromError(error: unknown) { return { error, failed: true }; }
  render() { return this.state.failed ? <ErrorView error={this.state.error} /> : this.props.children; }
}
