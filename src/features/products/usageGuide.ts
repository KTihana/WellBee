import type { CatalogKind } from '../../lib/products/types.ts';

const SKIN_EN: Record<string, string> = {
  cleanser: 'Massage onto damp skin for 30–60 seconds, then rinse with lukewarm water. Use AM and/or PM as your first step.',
  toner: 'Apply to clean, dry or slightly damp skin with hands or a cotton pad before serums.',
  serum: 'Apply 2–4 drops to clean skin before moisturiser. Pat gently until absorbed.',
  retinoid: 'Use at night only on clean, dry skin (pea-sized amount). Follow with moisturiser and wear SPF the next morning.',
  exfoliant: 'Apply to clean, dry skin in the evening (1–3× per week). Avoid layering with retinoids on the same night; wear SPF daily.',
  azelaic: 'Apply a thin layer to clean, dry skin AM or PM before moisturiser. Pair with SPF during the day.',
  vitc: 'Apply in the morning to clean skin before moisturiser and SPF for antioxidant protection.',
  moisturiser: 'Apply evenly to face and neck after serums to lock in hydration (AM and PM).',
  spf: 'Apply generously (about two finger-lengths for face & neck) as the final morning step. Reapply every 2 hours in direct sun.',
  mask: 'Apply evenly to clean skin, leave on for 10–15 minutes (or as directed on pack), then rinse or gently pat in excess.',
  eye: 'Gently tap a rice-grain amount around the orbital bone with your ring finger before moisturiser.',
  oil: 'Press 2–3 drops onto skin as the last evening step, over moisturiser, to seal in moisture.',
  other: 'Apply to clean skin following your routine order (thinnest to thickest texture). Check the pack for specific timing.',
};

const SKIN_HR: Record<string, string> = {
  cleanser: 'Umasiraj na vlažnu kožu 30–60 sekundi, zatim isperi mlakom vodom. Koristi ujutro i/ili navečer kao prvi korak.',
  toner: 'Nanesi na čistu kožu dlanovima ili blazinicom prije seruma.',
  serum: 'Nanesi 2–4 kapi na čistu kožu prije kreme i nježno utapkaj.',
  retinoid: 'Koristi samo navečer na čistu, suhu kožu (veličina graška). Zatim nanesi kremu, a ujutro SPF.',
  exfoliant: 'Nanesi navečer na čistu, suhu kožu (1–3× tjedno). Nemoj kombinirati s retinoidima istu večer; danju koristi SPF.',
  azelaic: 'Nanesi tanak sloj na čistu, suhu kožu ujutro ili navečer prije kreme. Danju koristi SPF.',
  vitc: 'Nanesi ujutro na čistu kožu prije kreme i SPF-a.',
  moisturiser: 'Ravnomjerno nanesi na lice i vrat nakon seruma (ujutro i navečer).',
  spf: 'Nanesi obilno (oko dvije duljine prsta za lice i vrat) kao zadnji jutarnji korak. Ponovi svaka 2 sata na suncu.',
  mask: 'Nanesi na čistu kožu, ostavi 10–15 minuta (ili prema uputi na pakiranju), zatim isperi ili nježno utapkaj višak.',
  eye: 'Nježno utapkaj malu količinu oko očiju prstenjakom prije kreme.',
  oil: 'Utisni 2–3 kapi kao zadnji večernji korak preko kreme za zaključavanje vlage.',
  other: 'Nanesi na čistu kožu redoslijedom od najrjeđe do najgušće teksture. Provjeri upute na pakiranju.',
};

const HAIR_EN: Record<string, string> = {
  shampoo: 'Apply to wet hair, massage gently into the scalp for 1–2 minutes, then rinse thoroughly.',
  conditioner: 'Apply to mid-lengths and ends on wet hair after shampooing. Leave 2–3 minutes, then rinse well.',
  mask: 'Apply to damp mid-lengths and ends after shampooing. Leave 5–10 minutes, then rinse thoroughly.',
  leavein: 'Apply a small amount to damp lengths and ends after towel-drying. Do not rinse.',
  oil: 'Smooth 1–3 drops through damp or dry ends to add shine and reduce frizz.',
  heat: 'Spray or distribute evenly through damp or dry hair before using any heat tools.',
  scalp: 'Apply directly to the scalp (damp or dry, per label) and massage gently. Leave in unless the pack says to rinse.',
  other: 'Apply according to your wash-day order and check the pack label for exact timing.',
};

const HAIR_HR: Record<string, string> = {
  shampoo: 'Nanesi na mokru kosu, nježno umasiraj u vlasište 1–2 minute, zatim temeljito isperi.',
  conditioner: 'Nanesi na dužinu i vrhove mokre kose nakon šamponiranja. Ostavi 2–3 minute i dobro isperi.',
  mask: 'Nanesi na vlažnu dužinu i vrhove nakon šamponiranja. Ostavi 5–10 minuta, zatim temeljito isperi.',
  leavein: 'Nanesi malu količinu na vlažnu kosu nakon ručnika. Ne ispiri.',
  oil: 'Rasporedi 1–3 kapi po vlažnim ili suhim vrhovima za sjaj i zaštitu.',
  heat: 'Ravnomjerno nanesi na vlažnu ili suhu kosu prije korištenja topline.',
  scalp: 'Nanesi izravno na vlasište i nježno umasiraj. Ne ispiri osim ako na pakiranju ne piše drugačije.',
  other: 'Koristi prema redoslijedu njege kose i provjeri točne upute na pakiranju.',
};

const TEETH_EN: Record<string, string> = {
  brush: 'Brush gently for 2 minutes twice daily at a 45° angle along the gumline. Replace head/brush every 3 months.',
  toothpaste: 'Use a pea-sized amount, brush for 2 minutes, spit out excess foam and avoid rinsing right away so fluoride stays on teeth.',
  interdental: 'Slide gently between teeth once daily before brushing — never force. Rinse brush after use.',
  floss: 'Curve gently around each tooth in a C-shape and slide below the gumline once daily before brushing.',
  mouthwash: 'Use at a different time than brushing (e.g. after lunch) so you do not wash away concentrated toothpaste fluoride.',
  tongue: 'Gently scrape from back to front 2–3 times in the morning and rinse.',
  other: 'Use as part of your daily oral care routine and follow the pack directions.',
};

const TEETH_HR: Record<string, string> = {
  brush: 'Četkaj nježno 2 minute dvaput dnevno pod kutem od 45° uz rub desni. Mijenjaj četkicu svaka 3 mjeseca.',
  toothpaste: 'Koristi količinu veličine graška, četkaj 2 minute, ispljuni višak pjene i nemoj odmah ispirati vodom.',
  interdental: 'Nježno provuci između zubi jednom dnevno prije četkanja — bez sile. Isperi nakon upotrebe.',
  floss: 'Nježno obavij oko svakog zuba u obliku slova C jednom dnevno prije četkanja.',
  mouthwash: 'Koristi u drugo doba dana (npr. nakon ručka) kako ne bi isprala fluorid iz paste.',
  tongue: 'Nježno očisti jezik od stražnjeg dijela prema naprijed 2–3 puta ujutro i isperi.',
  other: 'Koristi u sklopu dnevne njege zubi i prati upute na pakiranju.',
};

/** Return saved label directions if present, otherwise a sensible default how-to-use guide for this product type. */
export function usageInstructionsFor(
  kind: CatalogKind,
  type: string | undefined,
  directions: string | undefined,
  lang: string,
): string {
  const own = directions?.trim();
  if (own) return own;
  const hr = lang.startsWith('hr');
  const key = (type || 'other').toLowerCase();
  if (kind === 'skin') {
    const map = hr ? SKIN_HR : SKIN_EN;
    return map[key] ?? map.other;
  }
  if (kind === 'hair') {
    const map = hr ? HAIR_HR : HAIR_EN;
    return map[key] ?? map.other;
  }
  const map = hr ? TEETH_HR : TEETH_EN;
  return map[key] ?? map.other;
}
