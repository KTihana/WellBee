import type { Occurrence } from '../../lib/calendar.ts';

const MAX_DOTS = 3;
/** one dot: an occurrence, with 'partial' (half done) as an extra state for views that track it (Fitness Plan) */
export type DotOcc = Pick<Occurrence, 'key' | 'item'> & { status: Occurrence['status'] | 'partial' };

/** Dots for one day: hollow = to do, solid = done, half = partly done, faded = skipped (max 3). The Calendar's month / week grid and Fitness > Plan use this one. */
export function Dots({ occ }: { occ: DotOcc[] }) {
  return (
    <span className="cal-dots" aria-hidden="true">
      {occ.slice(0, MAX_DOTS).map((o) => <span key={o.key} className={`cal-dot cal-dot--${o.status}`} data-kind={o.item.type} />)}
    </span>
  );
}
