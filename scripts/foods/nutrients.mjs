// Nutrient keys (order = column order in the compact JSON), units, and USDA nutrient-number fallbacks.
// Keep in sync with src/lib/foods/types.ts (a vitest checks the generated meta against it).
export const NUTRIENTS = [
  { key: 'kcal', unit: 'kcal', usda: ['208', '957', '958'] },
  { key: 'protein', unit: 'g', usda: ['203'] },
  { key: 'carbs', unit: 'g', usda: ['205', '205.2'] },
  { key: 'fibre', unit: 'g', usda: ['291', '293'] },
  { key: 'sugars', unit: 'g', usda: ['269', '269.3'] },
  { key: 'fat', unit: 'g', usda: ['204', '298'] },
  { key: 'satFat', unit: 'g', usda: ['606'] },
  { key: 'ala', unit: 'g', usda: ['851'] }, // fallback to 619 handled in usda.mjs
  { key: 'na', unit: 'mg', usda: ['307'] },
  { key: 'k', unit: 'mg', usda: ['306'] },
  { key: 'ca', unit: 'mg', usda: ['301'] },
  { key: 'fe', unit: 'mg', usda: ['303'] },
  { key: 'zn', unit: 'mg', usda: ['309'] },
  { key: 'mg', unit: 'mg', usda: ['304'] },
  { key: 'i', unit: 'ug', usda: ['314'] },
  { key: 'se', unit: 'ug', usda: ['317'] },
  { key: 'b12', unit: 'ug', usda: ['418'] },
  { key: 'folate', unit: 'ug', usda: ['417', '435'] },
  { key: 'vitD', unit: 'ug', usda: ['328'] },
  { key: 'vitC', unit: 'mg', usda: ['401'] },
  { key: 'vitA', unit: 'ug', usda: ['320'] }, // RAE
  { key: 'vitE', unit: 'mg', usda: ['323'] },
  { key: 'vitK', unit: 'ug', usda: ['430'] },
  { key: 'choline', unit: 'mg', usda: ['421'] },
  { key: 'caffeine', unit: 'mg', usda: ['262'] },
  { key: 'alcohol', unit: 'g', usda: ['221'] },
];
export const KEYS = NUTRIENTS.map((n) => n.key);
