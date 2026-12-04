/** Where each Guide card comes from. Every statement in strings.ts `teeth.guide.*` is backed by one of these pages; the day it was read is in `teeth.guide.checked`. */
export interface GuideSource { label: string; hr: string; url: string }
export const GUIDE: { id: string; sources: GuideSource[] }[] = [
  { id: 'brushing', sources: [
    { label: 'NHS: How to keep your teeth clean', hr: 'NHS: Kako održavati zube čistima', url: 'https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/' },
    { label: 'Delivering Better Oral Health, ch. 8', hr: 'Engleske smjernice za oralno zdravlje (DBOH), 8. pogl.', url: 'https://www.gov.uk/government/publications/delivering-better-oral-health-an-evidence-based-toolkit-for-prevention/chapter-8-oral-hygiene' }] },
  { id: 'powered', sources: [
    { label: 'Cochrane: Powered versus manual toothbrushing (2014)', hr: 'Cochrane: Električne i obične četkice (2014)', url: 'https://www.cochrane.org/evidence/CD002281' },
    { label: 'NHS: How to keep your teeth clean', hr: 'NHS: Kako održavati zube čistima', url: 'https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/' }] },
  { id: 'paste', sources: [
    { label: 'NHS: How to keep your teeth clean', hr: 'NHS: Kako održavati zube čistima', url: 'https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/' },
    { label: 'Delivering Better Oral Health, ch. 2', hr: 'Engleske smjernice za oralno zdravlje (DBOH), 2. pogl.', url: 'https://www.gov.uk/government/publications/delivering-better-oral-health-an-evidence-based-toolkit-for-prevention/chapter-2-summary-guidance-tables-for-dental-teams' }] },
  { id: 'between', sources: [
    { label: 'NHS: Gum disease', hr: 'NHS: Bolest desni', url: 'https://www.nhs.uk/conditions/gum-disease/' },
    { label: 'Cochrane: Interdental cleaning devices (2019)', hr: 'Cochrane: Pomagala za čišćenje između zubi (2019)', url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD012018.pub2/information' }] },
  { id: 'tongue', sources: [
    { label: 'NHS: Bad breath', hr: 'NHS: Zadah', url: 'https://www.nhs.uk/conditions/bad-breath/' },
    { label: 'Cochrane: Interventions for managing halitosis (2019)', hr: 'Cochrane: Liječenje lošeg zadaha (2019)', url: 'https://www.cochrane.org/evidence/CD012213_interventions-managing-bad-breath' }] },
  { id: 'mouthwash', sources: [
    { label: 'NHS: How to keep your teeth clean', hr: 'NHS: Kako održavati zube čistima', url: 'https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/' },
    { label: 'NIHR Evidence: Chlorhexidine mouthwash (2017)', hr: 'NIHR Evidence: Klorheksidinska vodica (2017)', url: 'https://evidence.nihr.ac.uk/alert/chlorhexidine-mouthwash-is-useful-short-term-for-people-with-mild-gum-disease/' }] },
  { id: 'salt', sources: [
    { label: 'NHS: Mouth ulcers', hr: 'NHS: Afte u ustima', url: 'https://www.nhs.uk/conditions/mouth-ulcers/' },
    { label: 'NHS: Gum disease', hr: 'NHS: Bolest desni', url: 'https://www.nhs.uk/conditions/gum-disease/' }] },
  { id: 'sugar', sources: [{ label: 'Delivering Better Oral Health, ch. 2', hr: 'Engleske smjernice za oralno zdravlje (DBOH), 2. pogl.', url: 'https://www.gov.uk/government/publications/delivering-better-oral-health-an-evidence-based-toolkit-for-prevention/chapter-2-summary-guidance-tables-for-dental-teams' }] },
  { id: 'smoking', sources: [{ label: 'NHS: Gum disease', hr: 'NHS: Bolest desni', url: 'https://www.nhs.uk/conditions/gum-disease/' }] },
  { id: 'dentist', sources: [
    { label: 'NHS: Gum disease', hr: 'NHS: Bolest desni', url: 'https://www.nhs.uk/conditions/gum-disease/' },
    { label: 'Delivering Better Oral Health, ch. 2', hr: 'Engleske smjernice za oralno zdravlje (DBOH), 2. pogl.', url: 'https://www.gov.uk/government/publications/delivering-better-oral-health-an-evidence-based-toolkit-for-prevention/chapter-2-summary-guidance-tables-for-dental-teams' }] },
];
