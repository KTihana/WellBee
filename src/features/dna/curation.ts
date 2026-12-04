/**
 * The marker database carries curator and engine notes inside its caveat / interpretation sentences ("counted once per ldGroup",
 * "Hold-out", "effect allele recorded from memory", strand and chip-file remarks). They are for developers, not for the reader.
 * `userSentences` removes them (or rewrites a sentence that also carries real information) for display. Croatian texts in
 * markers.hr.json are already cleaned the same way; a test checks that the sentence counts agree.
 */
export const SENTENCE_SPLIT = /(?<=\.)\s+(?=[\p{Lu}*"'„])/u;

/** Sentences that carry real information next to a developer remark: shown rewritten. Keys are the exact English sentence. */
export const REWRITE: Record<string, { en: string; hr: string }> = {
  'Choline for vegetarians: eggs, soy/edamame, quinoa, broccoli, cruciferous veg, peanuts; see engine doc.': { en: 'Choline for vegetarians: eggs, soy/edamame, quinoa, broccoli, cruciferous veg, peanuts.', hr: 'Kolin za vegetarijance: jaja, soja/edamame, kvinoja, brokula, kupusnjače, kikiriki.' },
  'Seed direction taken from the primary study (C allele = risk, -744G>C).': { en: 'Direction taken from the primary study (C allele = risk, -744G>C).', hr: 'Smjer učinka preuzet je iz glavne studije (alel C = rizik, -744G>C).' },
  'Numbers are engine heuristics layered on guidelines (about 400 mg/day for adults, 200 mg in pregnancy), not values from the paper.': { en: 'Numbers are estimates built on guidelines (about 400 mg/day for adults, 200 mg in pregnancy), not values from the paper.', hr: 'Brojke su procjene nadograđene na smjernice (oko 400 mg/dan za odrasle, 200 mg u trudnoći), a ne vrijednosti iz rada.' },
  'Small, inconsistent studies; engine uses it only to nudge, never alone.': { en: 'Small, inconsistent studies; used only as a gentle nudge, never alone.', hr: 'Male i nedosljedne studije; koristi se samo kao blagi poticaj, nikad samostalno.' },
  'Enzyme activity effect is solid; behavioural/psychological claims are weak and are not surfaced.': { en: 'Enzyme activity effect is solid; behavioural/psychological claims are weak.', hr: 'Učinak na aktivnost enzima je pouzdan; tvrdnje o ponašanju i psihi slabe su.' },
  'Direction (G lowers 25(OH)D) from Wang 2010 / follow-ups; verified against search results.': { en: 'G lowers 25(OH)D (Wang 2010 and follow-ups).', hr: 'G snižava 25(OH)D (Wang 2010 i nastavci).' },
  'Direction verified: G lowers 25(OH)D.': { en: 'G lowers 25(OH)D.', hr: 'G snižava 25(OH)D.' },
  'C282Y/H63D compound heterozygotes carry a small risk; engine combines both HFE markers.': { en: 'C282Y/H63D compound heterozygotes carry a small risk; both HFE markers are combined.', hr: 'Složeni heterozigoti C282Y/H63D nose mali rizik; oba HFE pokazatelja se spajaju.' },
  'Direction (C = risk) confirmed in the GWAS Catalog (Thorleifsson 2009, RAF 0.79).': { en: 'C = risk (GWAS Catalog, Thorleifsson 2009, RAF 0.79).', hr: 'C = rizik (GWAS katalog, Thorleifsson 2009, RAF 0,79).' },
  'Weak, inconsistent evidence; engine gives only a soft nudge toward consistent zone-2 work.': { en: 'Weak, inconsistent evidence; only a soft nudge toward consistent zone-2 work.', hr: 'Slabi i nedosljedni dokazi; samo blagi poticaj prema redovitom radu u zoni 2.' },
  "Chronotype is better asked than inferred; the app should prefer the user's own sleep logs.": { en: 'Chronotype is better asked than inferred; your own sleep log comes first.', hr: 'Kronotip je bolje pitati nego zaključivati; tvoj vlastiti zapis spavanja je na prvom mjestu.' },
  'App uses it only to encourage symptom logging.': { en: 'Used only to encourage symptom logging.', hr: 'Koristi se samo za poticanje bilježenja simptoma.' },
  'Small lab study; allele orientation verified (plus-strand T = 22A, Asn8) but the sleep effect rests on one lab study.': { en: 'Small lab study; the sleep effect rests on one lab study.', hr: 'Mala laboratorijska studija; učinak na san temelji se na jednoj laboratorijskoj studiji.' },
  'Mixed results across populations; 80A on the coding strand is T on the plus strand (gene is on the minus strand).': { en: 'Mixed results across populations.', hr: 'Rezultati se razlikuju među populacijama.' },
  'Lower desaturase activity (in strong LD with rs174537).': { en: 'Lower desaturase activity.', hr: 'Niža aktivnost desaturaze.' },
  'Moderate evidence; effect partly in LD with APOA5.': { en: 'Moderate evidence.', hr: 'Umjereni dokazi.' },
  'Small effects, partly confounded by LD with XbaI (rs9340799).': { en: 'Small effects, partly overlapping with XbaI (rs9340799).', hr: 'Mali učinci, dijelom preklopljeni s XbaI (rs9340799).' },
  'T/T (coding -6A): higher AGT promoter activity; in LD with M235T.': { en: 'T/T (coding -6A): higher AGT promoter activity.', hr: 'T/T (kodirajući -6A): veća aktivnost promotora AGT-a.' },
  'A/A: Met174 (uncommon): weak links to blood pressure; mostly in LD with M235T carriers.': { en: 'A/A: Met174 (uncommon): weak links to blood pressure.', hr: 'A/A: Met174 (neuobičajeno): slabe veze s krvnim tlakom.' },
  'G1 consists of two SNPs in near-complete LD (rs73885319 and rs60910145).': { en: 'G1 consists of two variants inherited together (rs73885319 and rs60910145).', hr: 'G1 čine dvije varijante koje se nasljeđuju zajedno (rs73885319 i rs60910145).' },
  'VDR RFLPs (BsmI, ApaI, TaqI) are in strong LD and effects are inconsistent across meta-analyses.': { en: 'VDR RFLPs (BsmI, ApaI, TaqI) are inherited together and effects are inconsistent across meta-analyses.', hr: 'RFLP-ovi VDR-a (BsmI, ApaI, TaqI) nasljeđuju se zajedno, a učinci su nedosljedni među metaanalizama.' },
  'Engine rule (algal oil suggestion) rests on the unverified DHA effect and should be reviewed.': { en: 'The algal-oil suggestion rests on the unverified DHA effect.', hr: 'Prijedlog ulja iz algi temelji se na neprovjerenom učinku na DHA.' },
  'Interpret with the seed HLA tags rs2187668 (DQ2.5) and rs7454108 (DQ8); celiac disease needs serology/biopsy while eating gluten.': { en: 'Interpret with the HLA tags rs2187668 (DQ2.5) and rs7454108 (DQ8); celiac disease needs serology/biopsy while eating gluten.', hr: 'Tumači se zajedno s HLA oznakama rs2187668 (DQ2.5) i rs7454108 (DQ8); celijakija zahtijeva serologiju/biopsiju dok jedeš gluten.' },
  'Seed ABCG2 Q141K (rs2231142) covers the main gout risk allele.': { en: 'ABCG2 Q141K (rs2231142) covers the main gout risk allele.', hr: 'ABCG2 Q141K (rs2231142) pokriva glavni alel rizika za giht.' },
  'Combine with seed rs28929474 (Z): S + Z = PI*SZ.': { en: 'Combined with rs28929474 (Z): S + Z = PI*SZ.', hr: 'Kombinira se s rs28929474 (Z): S + Z = PI*SZ.' },
  'PI*SZ (with Z, seed rs28929474) carries some lung/liver risk.': { en: 'PI*SZ (with Z, rs28929474) carries some lung/liver risk.', hr: 'PI*SZ (sa Z, rs28929474) nosi neki rizik za pluća i jetru.' },
  "MC1R 'r' variants are weaker than R alleles (R151C, R160W, D294H, in the seed); effects compound across variants.": { en: "MC1R 'r' variants are weaker than R alleles (R151C, R160W, D294H); effects compound across variants.", hr: 'Varijante „r“ gena MC1R slabije su od alela R (R151C, R160W, D294H); učinci se zbrajaju među varijantama.' },
  'Replicated in several studies; A confirmed as the risk allele (reported risk-allele frequency 0.12 matches plus-strand A).': { en: 'Replicated in several studies; A confirmed as the risk allele.', hr: 'Replicirano u nekoliko studija; A je potvrđen kao alel rizika.' },
  'Delayed sleep-wake phase that disrupts life is a clinical question (sleep clinic), not an app one.': { en: 'Delayed sleep-wake phase that disrupts life is a clinical question (sleep clinic).', hr: 'Odgođena faza spavanja i budnosti koja remeti život klinička je tema (ambulanta za poremećaje spavanja).' },
  'Essentially absent in Europeans, so this is only informative for ancestry; stays in the file for completeness.': { en: 'Essentially absent in Europeans, so this is only informative for ancestry.', hr: 'Gotovo odsutan u Europljana, pa je informativan samo za podrijetlo.' },
  'One C allele (plus strand).': { en: 'One C allele.', hr: 'Jedan alel C.' },
  'C/C: Gln27 (plus-strand C), common form.': { en: 'C/C: Gln27, common form.', hr: 'C/C: Gln27, uobičajen oblik.' },
  'C/C (GG on coding strand): usual collagen I alpha-1 ratio.': { en: 'C/C (GG): usual collagen I alpha-1 ratio.', hr: 'C/C (GG): uobičajen omjer kolagena I alfa-1.' },
  'Not on the chip; many menopause loci act via DNA-repair pathways.': { en: 'Many menopause loci act via DNA-repair pathways.', hr: 'Mnogi lokusi menopauze djeluju putem puteva popravka DNK.' },
  'Functional variant with consistent effect on SHBG half-life, but not on the chip.': { en: 'Functional variant with consistent effect on SHBG half-life.', hr: 'Funkcionalna varijanta s dosljednim učinkom na poluvrijeme SHBG-a.' },
  'Indel, not on the chip and not directly callable from SNP arrays; rs1144393 is a proxy but is also not on this chip.': { en: 'Indel, not directly callable from SNP arrays.', hr: 'Indel, ne može se izravno očitati na SNP čipovima.' },
  'Indel; not directly callable from most SNP arrays and not on the chip.': { en: 'Indel; not directly callable from most SNP arrays.', hr: 'Indel; većina SNP čipova ne može ga izravno očitati.' },
  '*28 itself is the rs8175347 TA repeat (A(TA)7TAA); MyHeritage GSA lacks it.': { en: '*28 itself is the rs8175347 TA repeat (A(TA)7TAA), which this test does not read.', hr: 'Sam *28 je TA ponavljanje rs8175347 (A(TA)7TAA), koje ovaj test ne čita.' },
  'Candidate-gene finding; direction not fully curated.': { en: 'Candidate-gene finding.', hr: 'Nalaz iz studija gena kandidata.' },
  'Possible soapy taste of cilantro/coriander; allele direction needs curation.': { en: 'Possible soapy taste of cilantro/coriander.', hr: 'Moguć okus sapuna kod cilantra/korijandera.' },
  'FGF5 locus associated with hair-cycle traits in GWAS; direction not verified.': { en: 'FGF5 locus associated with hair-cycle traits in GWAS.', hr: 'Lokus FGF5 povezan je s osobinama ciklusa kose u GWAS-u.' },
  'Small candidate-gene studies; direction not curated.': { en: 'Small candidate-gene studies.', hr: 'Male studije gena kandidata.' },
  'C/C: haplotype studies linked NPY expression differences to stress-reactivity and emotional resilience; direction should be re-checked.': { en: 'C/C: haplotype studies linked NPY expression differences to stress-reactivity and emotional resilience.', hr: 'C/C: studije haplotipova povezale su razlike u izražavanju NPY s reaktivnošću na stres i emocionalnom otpornošću.' },
  'Weak evidence; counted with the other AOC1 markers once per group.': { en: 'Weak evidence.', hr: 'Slabi dokazi.' },
};

/** Whole sentences that are developer notes only (matched after REWRITE). */
const DROP = [
  /recorded from memory/i, /^Not on (this|the)( GSA)? chip/, /palindromic/i, /strand cannot|letters alone|forward.strand|strand.flip|plus.strand|coding.strand|minus.strand|^Strand:/i,
  /MyHeritage|I\/D polarity|GRCh3|Ensembl transcript/, /\bengine\b|ldGroup|counted once|counts one|counted with|\bseed\b|Hold-out|rules engine|used by rules/i,
  /^Redundant|^Largely redundant|^Same locus(?! also)|^Same (FTO |FADS )?haplotype|^Same LD|^LD partner|^LD proxy|^Co-segregates|^Part of (the|a) /, /In LD with|in LD with|\(in LD/,
  /\bcurat(ed|ion)\b|re-?check|direction not verified|^Same; direction|^Same caveats? as|verify\./i, /^Show |^Do not display|do not display|^App should/i,
  /DO NOT report|Marker kept so|^Used to support, not override|^Not shown as|star-allele framing|^Use only when|^Match by rsID/,
];

/** The sentences of `text` as a reader should see them: developer notes removed, mixed sentences rewritten (`lang` picks the rewrite text). */
export function userSentences(text: string, lang: 'en' | 'hr' = 'en'): string[] {
  const out: string[] = [];
  for (const s of text.split(SENTENCE_SPLIT)) {
    const r = REWRITE[s.trim()];
    const t = r ? r[lang] : s;
    if (!r && DROP.some((re) => re.test(t))) continue;
    out.push(t);
  }
  return out;
}

/** English display text for a caveat / interpretation: `undefined` when nothing but developer notes was in it. */
export function userText(text: string | undefined): string | undefined {
  if (!text) return undefined;
  return userSentences(text).join(' ') || undefined;
}
