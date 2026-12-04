/** Small mood colour dot for a day heading (colour = `moodColour(key)`). */
export function MoodChip({ colour, label }: { colour: string; label: string }) {
  return <span className="mood-chip" style={{ '--mood': colour } as React.CSSProperties} role="img" aria-label={label} data-testid="mood-chip" />;
}
