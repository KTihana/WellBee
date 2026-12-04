// Flags raw spacing in src/: literal px/rem/em lengths in margin/padding/gap/inset/top/right/bottom/left/scroll-padding
// declarations, Tailwind spacing utilities (p-4, mt-[13px], gap-2 ...) and inline style spacing with literals.
// All spacing must come from the tokens in src/styles/tokens.css (--space-*, --page-x, --card-pad, --gap-stack ...).
// Also flags raw border widths (border: 1px, border-width: 1.5px, Tailwind border / border-2 / border-[..]); use --border / --border-w / --hairline-w.
// And raw outline widths, SVG stroke widths and strokeWidth literals (lucide too); see docs/ui-consistency.md > Thickness.
// Usage: npm run check:spacing   (exit 1 on findings)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const TOKENS = path.join(SRC, 'styles', 'tokens.css'); // the only file allowed to hold raw values
// Explicit allowlist: "relative/path:substring of the offending line". Keep empty unless truly needed.
const ALLOW = [];

const PROPS = '(?:margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left|scroll-padding|scroll-margin)(?:-[a-z]+)*';
const RAW_LEN = /(?<![\w.-])-?(?!0+\.?0*(?:px|rem|em))\d*\.?\d+(?:px|rem|em)\b/;      // 12px, .5rem (0px is fine)
const CSS_DECL = new RegExp(`(?<![\\w-])(${PROPS})\\s*:\\s*([^;}]*)`, 'g');
const TW = /(?<![\w-])-?(?:p|m|px|py|pt|pb|pl|pr|ps|pe|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|top|right|bottom|left)-(?:\[[^\]]+\]|\d+(?:\.\d+)?)(?![\w-])/;
const STYLE_PROP = new RegExp(`(?<![\\w-])(?:margin|padding|gap|rowGap|columnGap|inset|top|right|bottom|left|marginTop|marginBottom|marginLeft|marginRight|paddingTop|paddingBottom|paddingLeft|paddingRight)\\s*:\\s*(?:-?\\d|['"\`]-?\\d)`);

const BORDER_DECL = /(?<![\w-])(border(?:-(?:top|right|bottom|left|inline|block))?(?:-width)?)\s*:\s*([^;}]*)/g;
const RAW_BORDER_W = /(?<![\w.-])\d*\.?\d+(?:px|rem|em)\b|\b(?:thin|medium|thick)\b/;
const TW_BORDER = /(?<![\w-])border(?:-[trblxyse])?(?:-(?:\d+|\[[^\]]+\]))?(?![\w-])(?!\s*:)/;
const TW_BORDER_CTX = /class(?:Name)?\s*=|clsx|cn\(|`|['"][^'"]*\bborder/;

const OUTLINE_DECL = /(?<![\w-])outline(?:-width)?\s*:\s*([^;}]*)/g;
const RAW_OUTLINE_W = /(?<![\w.-])(?!0+(?:px)?(?![\w.]))\d*\.?\d+(?:px|rem|em)\b|\b(?:thin|medium|thick)\b/;
const STROKE_CSS = /(?<![\w-])stroke-width\s*:\s*([^;}]*)/g;
const RAW_NUM = /(?<![\w.(-])\d*\.?\d+(?:px)?(?![\w.(])/;
const STROKE_TSX = /strokeWidth\s*=\s*(?:"[\d.]+"|\{\s*[\d.]+\s*\})|strokeWidth\s*:\s*['"]?[\d.]+['"]?\s*[,}]/;

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else if (/\.(css|tsx?|jsx?)$/.test(f)) out.push(p);
  }
  return out;
}

const bad = [];
const flag = (file, i, line, why) => {
  const rel = path.relative(SRC, file);
  if (ALLOW.some((a) => { const [f, s] = a.split(':'); return f === rel && line.includes(s); })) return;
  bad.push(`src/${rel}:${i + 1}  ${why}  ->  ${line.trim().slice(0, 110)}`);
};

// src/lib/pdf holds PDF page geometry in points (margins, line heights, rule widths), not screen CSS: the screen tokens do not apply there.
const PDF_DIR = path.join(SRC, 'lib', 'pdf') + path.sep;
for (const file of walk(SRC)) {
  if (file === TOKENS || file.startsWith(PDF_DIR)) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  const isCss = file.endsWith('.css');
  lines.forEach((line, i) => {
    if (isCss) {
      for (const m of line.matchAll(CSS_DECL)) if (RAW_LEN.test(m[2])) flag(file, i, line, `raw length in ${m[1]}`);
      for (const m of line.matchAll(BORDER_DECL)) if (RAW_BORDER_W.test(m[2])) flag(file, i, line, `raw border width in ${m[1]}`);
      for (const m of line.matchAll(OUTLINE_DECL)) if (RAW_OUTLINE_W.test(m[1])) flag(file, i, line, 'raw outline width (use --focus-w / --border-w)');
      for (const m of line.matchAll(STROKE_CSS)) if (RAW_NUM.test(m[1])) flag(file, i, line, 'raw stroke-width (use --stroke-icon / --stroke-strong / --border-w)');
    } else {
      if (STROKE_TSX.test(line)) flag(file, i, line, 'raw strokeWidth (use style strokeWidth var(--stroke-icon|--stroke-strong))');
      if (/class(?:Name)?\s*=|clsx\(|cn\(/.test(line) && /(?<![\w-])border(?:-[trblxyse])?(?:-(?:\d+|\[[^\]]+\]))?(?=[\s'"`}])/.test(line.replace(/border-(?:border|ink|[a-z]+-\d+|\w+-\w+)/g, ''))) flag(file, i, line, 'Tailwind border width utility');
      for (const m of line.matchAll(BORDER_DECL)) if (RAW_BORDER_W.test(m[2]) && /style|['"`]/.test(line)) flag(file, i, line, `raw border width in ${m[1]}`);
      if (TW.test(line)) flag(file, i, line, 'Tailwind spacing utility');
      if (STYLE_PROP.test(line)) flag(file, i, line, 'inline style spacing literal');
      for (const m of line.matchAll(CSS_DECL)) if (RAW_LEN.test(m[2]) && /style|['"`]/.test(line)) flag(file, i, line, `raw length in ${m[1]}`);
    }
  });
}

if (bad.length) { console.error(`Spacing check failed (${bad.length}). Use tokens from src/styles/tokens.css:\n` + bad.join('\n')); process.exit(1); }
console.log('Spacing check passed: no raw spacing outside tokens.css.');
