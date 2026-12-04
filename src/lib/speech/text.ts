/** Dictated text handling: clean what Whisper returns and append it to the box so it reads naturally. Pure. */

/** Phrases Whisper makes up from silence or noise (EN + HR); a piece that is only this is dropped. */
const PHANTOM = /^(thank you( so much)?( for watching)?|thanks for watching|bye|you|hvala( vam)?( na pažnji)?( što ste gledali)?|hvala što pratite|titlovi[\w .]*|\.+)$/i;

export function cleanPiece(raw: string): string {
  const t = raw.replace(/\[[^\]]*\]|\([^)]*\)|♪+/g, ' ').replace(/\s+/g, ' ').trim();
  return PHANTOM.test(t.replace(/[.!?,\s]+$/g, '')) ? '' : t;
}

/** `current` is what is in the box (she may have edited it); the new piece goes on the end with one space. */
export function appendDictation(current: string, raw: string): string {
  const piece = cleanPiece(raw);
  if (!piece) return current;
  if (!current.trim()) return piece;
  return /\s$/.test(current) ? current + piece : `${current} ${piece}`;
}
