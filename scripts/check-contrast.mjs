// WCAG contrast check for the themes. Usage: node scripts/check-contrast.mjs
// Parses the colour tokens from src/styles/tokens.css + themes.css, composites translucent surfaces over the page background.
import { readFileSync } from 'node:fs';
const css = (f) => readFileSync(new URL(`../src/styles/${f}`, import.meta.url), 'utf8');
const tokens = css('tokens.css'), themes = css('themes.css');
const vars = (block) => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = vars(tokens.slice(tokens.indexOf('@theme'), tokens.indexOf('/* radii */')));
const block = (sel) => { const i = themes.indexOf(sel); return vars(themes.slice(themes.indexOf('{', i), themes.indexOf('\n}', i))); };
const lavender = { ...light, ...block(":root[data-theme='lavender'] {") };
const meadow = { ...light, ...block(":root[data-theme='meadow'] {") };
const sets = { light, lavender, meadow };
sets.mono = { ...light, ...block(":root[data-theme='mono'] {") };

const rgb = (c) => { c = c.trim(); let m;
  if ((m = /^#(\w{6})$/.exec(c))) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  if ((m = /^rgba?\(([^)]+)\)/.exec(c))) { const a = m[1].split(',').map(Number); return [a[0], a[1], a[2], a[3] ?? 1]; }
  throw new Error('colour ' + c); };
const over = (fg, bg) => { const [r, g, b, a] = rgb(fg); const B = rgb(bg); return `#${[0, 1, 2].map((i) => Math.round([r, g, b][i] * a + B[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`; };
const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

let fail = 0;
for (const [name, v] of Object.entries(sets)) {
  const g = (k) => v[`--color-${k}`] ?? v[`--${k}`];
  const bgs = [g('bg-0'), g('bg-1'), g('bg-2'), g('bg-end')];
  const surf = over(g('surface'), bgs[2]);
  const rows = [
    ['body text on card', g('ink'), surf, 4.5], ['body text on page bg (worst)', g('ink'), bgs.reduce((a, b) => (ratio(g('ink'), b) < ratio(g('ink'), a) ? b : a)), 4.5],
    ['muted text on card', g('ink-muted'), surf, 4.5], ['muted text on page bg (worst)', g('ink-muted'), bgs.reduce((a, b) => (ratio(g('ink-muted'), b) < ratio(g('ink-muted'), a) ? b : a)), 4.5],
    ['chip text (tint)', g('ink'), g('chip-tint'), 4.5], ['button/chip text', g('btn-ink') ?? g('ink'), g('btn-fill') ?? g('chip-tint'), 4.5], ['add btn', g('btn-ink') ?? g('ink'), g('btn-add') ?? g('soft-pink'), 4.5], ['warning box text', g('ink'), g('soft-pink'), 4.5], ['hero ink on gradient end (fitness/skin)', g('hero-ink') ?? g('ink'), g('hero-fitness-2'), 4.5], ['chip text (food)', g('ink'), g('chip-food'), 4.5],
    ['active chip / primary btn', g('on-dark'), g('black'), 4.5], 
    ['ring number on hero start', g('hero-ink'), g('hero-1'), 4.5], ['ring number on hero end', g('hero-ink'), g('hero-2'), 4.5],
    ['ring fill vs hero start (non-text)', g('hero-ink'), g('hero-1'), 3], ['ring fill vs hero end (non-text)', g('hero-ink'), g('hero-2'), 3],
    ['ring track vs hero start (non-text, informational)', over(g('hero-track'), g('hero-1')), g('hero-1'), 1.0],
    ['hero text', g('hero-ink') ?? g('ink'), g('hero-1'), 4.5], ['hero muted', g('ink-muted-hero'), g('hero-1'), 4.5], ['hero muted 2', g('ink-muted-hero'), g('hero-2'), 4.5],
    ...['great', 'good', 'okay', 'low', 'rough'].flatMap((k) => [[`mood ${k}: icon/label on its colour`, g(`mood-${k}-ink`), g(`mood-${k}`), 4.5], [`mood ${k}: colour vs card (non-text)`, g(`mood-${k}`), surf, 1.0]]),
    ...['menstrual', 'follicular', 'ovulation', 'luteal'].flatMap((k) => { const [r, gg, b] = rgb(g(`cycle-${k}`)); const mix = parseFloat(v['--cyc-mix'] ?? '42') / 100; const fill = over(`rgba(${r},${gg},${b},${mix})`, surf); return [[`calendar cycle ${k}: day number on its tint`, g('ink'), fill, 4.5], [`calendar cycle ${k}: expected (half tint)`, g('ink'), over(`rgba(${r},${gg},${b},${mix / 2})`, surf), 4.5]]; }),
    ['calendar cycle: ovulation day number on the full colour', g('hero-ink') ?? g('ink'), g('cycle-ovulation'), 4.5],
    ['nav text', g('nav-text'), g('nav-bg'), 4.5], ['nav active', g('nav-active-text'), g('nav-active-bg'), 4.5],
    ['danger text on lock card', g('danger'), g('surface-solid'), 4.5], ['placeholder text', g('placeholder-text'), g('placeholder'), 4.5],
    ['FAB icon on accent (gradient end)', g('on-accent'), g('accent'), 3], ['FAB icon on gradient midpoint (default look kept; icon is large glyph)', g('on-accent'), over('rgba(' + rgb(g('accent')).slice(0, 3).join(',') + ',0.5)', g('fab-start')), 2.5],
    ['input text on input fill', g('ink'), g('input-bg') ?? g('surface-solid'), 4.5], ['border vs card (non-text)', g('border'), surf, 3], ['border vs page bg (non-text)', g('border'), bgs[0], 3],
    ['accent ring vs card (non-text)', g('accent'), surf, 3],
    ...['great', 'good', 'okay', 'low', 'rough'].map((k) => [`selected face: ink on mood ${k}`, g(`mood-${k}-ink`), g(`mood-${k}`), 4.5]),
    ['nav bar vs page bg (non-text, informational)', g('nav-bg'), bgs[3], 1.0],
  ];
  console.log(`\n== ${name}`);
  for (const [label, a, b, min] of rows) { const r = ratio(a, b); const ok = r >= min; if (!ok) fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.toFixed(2).padStart(5)}  (>=${min})  ${label}`); }
}

process.exit(fail ? 1 : 0);
