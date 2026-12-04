/** The seven Bristol stool types as simple drawings (24x24, outline only, thickness from the --border-w token in health.css). */
const SHAPES: Record<number, React.ReactNode> = {
  1: <><circle cx="5.5" cy="13" r="2" /><circle cx="10.5" cy="9" r="2" /><circle cx="14.5" cy="15" r="2" /><circle cx="19" cy="10" r="2" /></>,
  2: <path d="M4 12c0-2.6 2-3.800 3.700-3.400C8.500 7.100 10.700 6.900 12 8.300c1.300-1.400 3.500-1.200 4.300.3C18 8.300 20 9.400 20 12s-2 3.800-3.700 3.400c-.8 1.500-3 1.700-4.300.3-1.300 1.400-3.500 1.200-4.300-.3C6 15.800 4 14.600 4 12z" />,
  3: <><rect x="3" y="8.5" width="18" height="7" rx="3.5" /><path d="M8 8.5v3M12.5 12.5v3M16.5 8.5v3" /></>,
  4: <rect x="3" y="8.5" width="18" height="7" rx="3.5" />,
  5: <><ellipse cx="6.5" cy="12" rx="3" ry="2.6" /><ellipse cx="13" cy="9.5" rx="3" ry="2.6" /><ellipse cx="16.5" cy="15.5" rx="3" ry="2.6" /></>,
  6: <path d="M4 14l1.5-3 2 1 1.5-3.5 2.5 2 2-3 2 3 2.5-1 1.5 3.5-2 3.5-3-1-2.5 1.5-2-1-3 1.5z" />,
  7: <><path d="M3 15c2 1.6 3.500-1.600 6 0s4-1.600 6 0 3.500-1.600 6 0" /><path d="M12 5c1.500 2 2 3 2 4a2 2 0 0 1-4 0c0-1 .5-2 2-4z" /></>,
};
export function Bristol({ n }: { n: number }) {
  return <svg className="bristol" viewBox="0 0 24 24" fill="none" aria-hidden="true">{SHAPES[n]}</svg>;
}
