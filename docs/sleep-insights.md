# Sleep insights ("What seems to help or hurt")

Pure functions in `src/lib/sleep-insights.ts` (tests next to it); card `features/sleep/InsightsCard.tsx`; hidden when there is nothing to say.

For each logged night the evening before (date minus one day) is checked for: alcohol (alcohol drinks or the Alcohol disturbance tag), screens, noise, heat (disturbance tags, only when that night's tags were saved), late caffeine (last caffeine within 8 h of bedtime, needs `caffeineLastTime`), a late meal (last food-log time within 3 h of bedtime), a low mood (latest mood that evening is low/rough), a workout that day, and the second half of the cycle (estimated from two or more logged periods: median cycle length minus 14 days; absent without periods). Unknown is not "no": nights without that information are left out of that comparison.

Rules: both groups need at least 5 nights; the difference of averages (sleep length in minutes, quality 1-5) is scaled by the pooled spread (Cohen's d); weak from 0.2, moderate from 0.5, clear from 0.8; below weak, or under 15 minutes / 0.3 points, nothing is shown. Per thing only the stronger of length / quality, at most 3 shown, strongest first. Each line shows the strength word, the difference and both counts. "Why?" says it is a pattern in her data, not proof.

The dream detail shows read-only chips for that night (sleep length and quality, late meal, evening mood, estimated cycle day and phase, disturbances), from `nightContext`.

## Dream links
`src/lib/dream-links.ts`: outcome = a dream was noted for a logged night. Things: a late last meal, a low mood that evening, a night under her sleep goal, the second half of the cycle (only nights with cycle data; nothing without periods). Both groups need at least 5 nights, the noted-dream rates must differ by at least 20 points, and the size is Cohen's h (weak 0.2, moderate 0.5, clear 0.8); below that nothing is shown. At most 2, strongest first. They appear as a "Dreams" group in the insights card and the strongest one is the desktop dream diary "Pattern" note (it replaced the old long-night rule).

## DNA chronotype nudge
The `sleep.chronotypeShiftMin` target is weak evidence: the window moves at most 30 min, multiplied by (1 - logged nights / 5), rounded to 5 min, so it is full with no nights and gone from the 5th logged night, when the window follows her nights. "Why?" shows a Weak evidence badge.
