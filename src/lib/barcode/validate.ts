/** Retail barcode validation (EAN-13, EAN-8, UPC-A, UPC-E). Pure: no camera, no network. */

/** GS1 mod-10 check: the last digit balances the weighted sum of the others (weights 3,1,3,1... from the right, check digit excluded). */
export function gs1CheckOk(digits: string): boolean {
  if (!/^\d{2,}$/.test(digits)) return false;
  let sum = 0;
  for (let i = digits.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += Number(digits[i]) * w;
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

/** Expand a UPC-E code (8 digits, number system 0 or 1) to its 12-digit UPC-A form, or null when it does not expand. */
export function upcEToUpcA(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const ns = code[0], d = code.slice(1, 7), check = code[7];
  const last = d[5];
  let body: string;
  if (last === '0' || last === '1' || last === '2') body = `${d.slice(0, 2)}${last}0000${d.slice(2, 5)}`;
  else if (last === '3') body = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (last === '4') body = `${d.slice(0, 4)}00000${d[4]}`;
  else body = `${d.slice(0, 5)}0000${last}`;
  return `${ns}${body}${check}`;
}

export type BarcodeKind = 'ean13' | 'ean8' | 'upca' | 'upce';

/**
 * Normalise a scanned or typed code: digits only, checksum verified, UPC-A as 13 digits with a leading zero (how Open Food Facts
 * stores it), UPC-E expanded to that form. EAN-8 stays 8 digits. Returns null for anything that is not a valid retail barcode.
 */
export function normalizeBarcode(raw: string): { code: string; kind: BarcodeKind } | null {
  const s = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(s)) return null;
  if (s.length === 13) return gs1CheckOk(s) ? { code: s, kind: s[0] === '0' ? 'upca' : 'ean13' } : null;
  if (s.length === 12) return gs1CheckOk(s) ? { code: `0${s}`, kind: 'upca' } : null;
  if (s.length === 8) {
    if (gs1CheckOk(s)) return { code: s, kind: 'ean8' };
    const a = upcEToUpcA(s);
    return a && gs1CheckOk(a) ? { code: `0${a}`, kind: 'upce' } : null;
  }
  return null;
}
