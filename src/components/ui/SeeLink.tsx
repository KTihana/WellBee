import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { ChevronRight } from 'lucide-react';

/** The one "go there" link: muted text + right chevron ("See in calendar", "See all", "Open ..."). */
export function SeeLink({ children, className = '', ...rest }: LinkProps & { children: ReactNode }) {
  return <Link className={`ui-link ${className}`.trim()} {...rest}>{children}<ChevronRight className="nav-icon" aria-hidden="true" /></Link>;
}
