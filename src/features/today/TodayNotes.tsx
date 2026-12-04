import type { ReactNode } from 'react';
import { UseSoonNote } from '../inventory/UseSoonNote';
import { EatingStatus } from '../nutrition/EatingStatus';

/**
 * "Today notes": the one place for quiet one-liners (eating hours, "Use tofu today" from Inventory). At most 2 show (CSS); a line that renders nothing takes no room.
 * Add another line by passing it as `children` (a component that returns one quiet element or null).
 */
export function TodayNotes({ children }: { children?: ReactNode }) {
  return <div className="today-notes" data-testid="today-notes"><EatingStatus /><UseSoonNote />{children}</div>;
}
