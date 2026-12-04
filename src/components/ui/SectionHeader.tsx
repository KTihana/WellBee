import type { ReactNode } from 'react';

interface Props { eyebrow?: ReactNode; title: ReactNode; action?: ReactNode }

/** Page title with a muted date/eyebrow above and an optional action on the right. */
export function SectionHeader({ eyebrow, title, action }: Props) {
  return (
    <header className="ui-header">
      <div>
        <div className="ui-muted ui-eyebrow">{eyebrow}</div>
        <h1 className="ui-title">{title}</h1>
      </div>
      {action}
    </header>
  );
}
