import type { ComponentType, ReactNode } from 'react';

/** The one small tag: a bordered pill with an optional icon and a word (never colour alone). Gut flags, freshness, supplement notes. */
export function Tag({ icon: Icon, tone, children, testId }: { icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>; tone?: 'soon' | 'today'; children: ReactNode; testId?: string }) {
  return <span className={`fresh${tone ? ` fresh--${tone}` : ''}`} data-testid={testId}>{Icon && <Icon className="nav-icon" aria-hidden="true" />}{children}</span>;
}
