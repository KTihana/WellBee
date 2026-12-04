import type { Occurrence } from './calendar.ts';
import { addDays } from './recurrence.ts';

/** iCalendar (.ics) export of calendar occurrences. Pure; the file is built and saved on the device, nothing is uploaded. */

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Fold a content line at 75 octets (RFC 5545 3.1): continuation lines start with one space. Never splits a UTF-8 character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = ''; bytes = 0; limit = 74; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const stamp = (d: string) => d.replace(/-/g, '');
const clock = (t: string) => `${t.replace(':', '')}00`;
function utcStamp(now: Date): string { return now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }

/** Local (floating) end time = start + minutes, possibly on the next day. */
function endOf(date: string, time: string, min: number): string {
  const total = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + min;
  const days = Math.floor(total / 1440);
  const m = total % 1440;
  return `${stamp(days ? addDays(date, days) : date)}T${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
}

/** Skipped occurrences are left out (they are not happening). Done ones stay: the calendar app shows what was planned. */
export function buildIcs(occ: Occurrence[], title: (o: Occurrence) => string, now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WellBee//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const o of occ) {
    if (o.status === 'skipped') continue;
    lines.push('BEGIN:VEVENT', `UID:${o.key}@wellbee.local`, `DTSTAMP:${utcStamp(now)}`);
    if (o.time) {
      lines.push(`DTSTART:${stamp(o.date)}T${clock(o.time)}`);
      lines.push(`DTEND:${endOf(o.date, o.time, o.item.durationMin ?? 30)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${stamp(o.date)}`, `DTEND;VALUE=DATE:${stamp(addDays(o.date, 1))}`);
    }
    lines.push(`SUMMARY:${esc(title(o))}`);
    if (o.item.note) lines.push(`DESCRIPTION:${esc(o.item.note)}`);
    if (o.item.remindMin !== undefined && o.time) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title(o))}`, `TRIGGER:-PT${o.item.remindMin}M`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
