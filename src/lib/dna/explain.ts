/**
 * Plain-language "what is this gene" and "why does this variant do that" lines for every "Why?".
 * Gene explainers: src/data/dna/genes.json, ONE entry per gene key as shown on the DNA page, EN + HR, written from the NCBI Gene
 * summary of each gene (https://www.ncbi.nlm.nih.gov/gene). Mechanisms: src/data/dna/mechanisms.json, per marker, only where the
 * mechanism is established. Everywhere else a GWAS-found marker gets the honest "scientists don't know exactly why" line;
 * markers that are neither authored nor GWAS-found get no mechanism line at all (nothing is invented).
 */
import genes from '../../data/dna/genes.json';
import mechanisms from '../../data/dna/mechanisms.json';

type Lang = 'en' | 'hr';
type Bi = { en: string; hr: string };
const GENES = genes as unknown as Record<string, Bi>;
const MECH = mechanisms as unknown as Record<string, Bi>;
const lang = (l: string): Lang => (l === 'hr' ? 'hr' : 'en');

export const NO_MECHANISM: Bi = {
  en: "Large studies link this variant to the result, but scientists don't yet know exactly why.",
  hr: 'Velike studije povezuju ovu varijantu s rezultatom, ali znanstvenici još ne znaju točno zašto.',
};

/** one line on what the gene does in the body; undefined only for a gene key without an entry (a test keeps that empty) */
export const geneExplainer = (gene: string, l: string): string | undefined => GENES[gene]?.[lang(l)];
export const hasGeneExplainer = (gene: string): boolean => !!GENES[gene];

/** NCBI Gene search link for a gene key (first gene symbol in it) */
export function geneSourceUrl(gene: string): string {
  const sym = gene.match(/[A-Z][A-Z0-9-]{1,}[A-Z0-9]/)?.[0] ?? gene;
  return `https://www.ncbi.nlm.nih.gov/gene/?term=${encodeURIComponent(sym)}%5Bsym%5D+AND+human%5Borgn%5D`;
}

export interface MechanismMarker { id: string; tier?: string; sources?: { label: string; url?: string | null }[] }

/** why this variant leads to the result: authored, else the honest default for GWAS-found markers, else nothing */
export function mechanismFor(m: MechanismMarker, l: string): string | undefined {
  const own = MECH[m.id];
  if (own) return own[lang(l)];
  const gwas = (m.sources ?? []).some((s) => /GWAS Catalog/i.test(s.label));
  return gwas && (m.tier === 'trait' || m.tier === 'health') ? NO_MECHANISM[lang(l)] : undefined;
}
