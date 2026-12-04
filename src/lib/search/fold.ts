/** Diacritics-insensitive, case-insensitive text (c/c/s/z/d for č/ć/š/ž/đ). */
export const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
export const words = (s: string): string[] => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
