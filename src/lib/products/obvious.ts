import i18n from '../../i18n';

const strip = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * True when the product's name already says what it is, so a type sub-label would only repeat it ("Moisturiser" / Moisturiser, "SPF 50" / SPF,
 * "Gentle cleanser" / Cleanser, "Zaštita od sunca SPF 50" / SPF). The type's words are compared in both languages, by their first six letters.
 */
export function typeIsObvious(name: string, labelKey: string): boolean {
  const n = strip(name);
  if (!n) return false;
  for (const lng of ['en', 'hr']) {
    const label = i18n.getFixedT(lng)(labelKey) as string;
    if (!label || label === labelKey) continue;
    for (const w of strip(label).split(/[^a-z0-9]+/)) {
      if (w.length < 3) continue;
      if (n.includes(w.slice(0, 6))) return true;
    }
  }
  return false;
}

/** The product's own SPF text ("SPF 50"), or '' when its name already shows it. */
export function spfNote(name: string, text: string | null): string {
  if (!text) return '';
  const k = (x: string) => strip(x).replace(/\s+/g, '');
  return k(name).includes(k(text)) ? '' : text;
}
