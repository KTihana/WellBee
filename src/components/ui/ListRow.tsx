import type { ReactNode } from 'react';

interface Props { label: ReactNode; value?: ReactNode; trailing?: ReactNode }

/** Label left; muted value and/or a trailing control (e.g. Tick) right. */
export function ListRow({ label, value, trailing }: Props) {
  return (
    <div className="ui-row">
      <span>{label}</span>
      <span className="ui-cluster ui-cluster--inner">
        {value != null && <span className="ui-row__value">{value}</span>}
        {trailing}
      </span>
    </div>
  );
}
