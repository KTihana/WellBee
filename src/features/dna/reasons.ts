/**
 * Reason sentence of a "What changed" card, chosen by the marker(s) that actually fired: `reasonFor.<target>.<markerId>` first,
 * else the target's general `reason.<target>`. When the firing markers disagree, the general sentence is used.
 * Returns the key path inside changes.<lang>.json (also dna.chg.<path> in i18n), or undefined when there is none.
 */
export function reasonPath(target: string, markerIds: readonly string[], has: (path: string) => boolean): string | undefined {
  const t = target.replace(/\./g, '_');
  const general = has(`reason.${t}`) ? `reason.${t}` : undefined;
  const paths = new Set(markerIds.map((id) => (has(`reasonFor.${t}.${id}`) ? `reasonFor.${t}.${id}` : general)));
  return paths.size === 1 ? [...paths][0] : general;
}
