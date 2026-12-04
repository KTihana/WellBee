// Fails when a square tick appears: ticks are always the round Tick/TickMark component (src/components/ui/Tick.tsx).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const bad = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!/\.(tsx|css)$/.test(f)) continue;
    const src = readFileSync(p, 'utf8');
    src.split('\n').forEach((line, i) => {
      const at = `${p}:${i + 1}`;
      if (p.endsWith('.tsx') && !p.endsWith('ui/Tick.tsx') && /type=["']checkbox["']/.test(line)) bad.push(`${at} native checkbox outside Tick.tsx`);
      if (p.endsWith('.tsx') && /\bCheckbox\b/.test(line)) bad.push(`${at} "Checkbox": use Tick`);
      const rule = p.endsWith('.css') && line.match(/(?:ui-check__box|cal-occ__box)\s*\{([^}]*)\}/);
      if (rule && /border-radius/.test(rule[1]) && !/border-radius:\s*50%/.test(rule[1])) bad.push(`${at} tick box with a non-round border-radius`);
    });
  }
};
walk('src');
if (bad.length) { console.error('Square tick found (use the round Tick component):\n' + bad.join('\n')); process.exit(1); }
console.log('check:ticks ok');
