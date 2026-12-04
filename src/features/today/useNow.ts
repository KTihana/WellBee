import { useEffect, useState } from 'react';
import { fakeClock } from './scales.ts';

/** The current time, refreshed every minute (so cards appear and disappear on their own). Dev only: `?at=HH:mm` fakes it. */
export function useNow(): Date {
  const read = () => (import.meta.env.DEV ? fakeClock(location.href, new Date()) : new Date());
  const [now, setNow] = useState(read);
  useEffect(() => { const id = window.setInterval(() => setNow(read()), 60_000); return () => window.clearInterval(id); }, []);
  return now;
}
