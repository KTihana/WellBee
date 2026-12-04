import type { TeethProductType } from './db/teeth-entities.ts';

/** Teeth product types, in the order the chips show. */
export const TEETH_TYPES: readonly TeethProductType[] = ['toothpaste', 'brush', 'interdental', 'floss', 'mouthwash', 'scraper'];

/** Interdental brush sizes in mm (the number printed on the pack), offered as one-tap chips; any other text works too. */
export const INTERDENTAL_SIZES: readonly string[] = ['0.4', '0.5', '0.6', '0.7', '0.8', '0.9', '1.1', '1.3'];

export const sizeLabel = (z: string, lang: string): string => (lang === 'hr' ? z.replace('.', ',') : z);

/** A good first guess of the type from the name, so adding a product is one field. */
export function guessTeethType(name: string): TeethProductType {
  const n = name.toLowerCase();
  const has = (...w: string[]) => w.some((x) => n.includes(x));
  if (has('interdental', 'interdentalna', 'interdentalne', 'tepe', 'proxabrush', 'međuzubn', 'meduzubn')) return 'interdental';
  if (has('floss', 'konac', 'tape', 'vrpca')) return 'floss';
  if (has('tongue', 'scraper', 'jezik', 'strugač', 'strugac')) return 'scraper';
  if (has('mouthwash', 'mouth rinse', 'rinse', 'vodica', 'listerine', 'chlorhexidine', 'klorheksidin')) return 'mouthwash';
  if (has('toothbrush', 'brush', 'četkica', 'cetkica', 'head', 'nastavak', 'refill')) return 'brush';
  return 'toothpaste';
}
