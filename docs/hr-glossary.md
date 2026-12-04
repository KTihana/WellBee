# Croatian (HR) glossary and style

Rules for all Croatian copy. The app speaks to one woman in the informal **ti** form, in the feminine where a gender is needed ("Kako si spavala?", "Dobrodošla", "ako si spremna"). Croatian vocabulary only (not Serbian). Short, friendly, no guilt.

## Style
- ti form everywhere: "Dodirni", "Odaberi", "Tvoj plan". Never "Vi", never imperative-plural.
- Croatian words, not Serbian: tjedan (not nedelja), kruh (not hleb), mrkva/mrkve, krumpir (not krompir), tisuća, glazba, kazalište, točno, vlak. Month names in the genitive after a day: "10. studenoga".
- Dates: "utorak, 10. studenoga" (day name first, lower case, no comma before the month). Times 24 h: "23:30". Decimal comma: "7,5 h", "2,8 L". The `t()` helper formats every non-integer interpolated number with a comma when the language is HR (src/i18n/index.ts).
- Plurals: use i18next plural keys `_one` / `_few` / `_other` (1 čaša, 2 čaše, 5 čaša; 1 dan, 2 dana). HR always needs `_few`; EN does not, so the key check ignores plural suffixes.
- Units stay Latin: g, kg, ml, L, cm, kcal, mg, min, h. Spoons and cups: žlica, žličica, šalica.
- DNA is feminine: "tvoja DNK", "moju DNK". Chip is masculine: "tvoj DNK čip".
- Brand and proper names stay as they are: WellBee, EFSA, Open Food Facts, USDA, Zone 2, QR, PIN.
- Ready-made names (starter supplements, usuals, starter recipes and routines) are stored in either language and shown in the app language at display time (`suppLabel`, `itemLabel`, `routineLabel`). Names she typed stay as written.
- Default language: the device language. hr, bs and Latin sr start in Croatian, everything else in English (`detectLang` in src/store/settings.ts). Switch: Me > Customize (first card), also on the lock and setup screens.

## Terms
| English | Hrvatski | Note |
|---|---|---|
| Today | Danas | |
| Calendar | Kalendar | |
| Nutrition | Prehrana | |
| Diary | Dnevnik | food diary |
| Recipes | Recepti | |
| Inventory | Zalihe | fridge = hladnjak, freezer = zamrzivač, pantry = smočnica |
| Shopping list | Popis za kupnju | |
| Supplements | Dodaci prehrani (short: Dodaci) | |
| Fitness | Fitness | |
| Sleep | San / spavanje | "Kako si spavala?"; the page is "San" |
| Dream diary | Dnevnik snova | |
| Skin care / Hair care | Njega kože / Njega kose | |
| Cycle | Ciklus | |
| Period (menstruation) | menstruacija | never "mjesečnica" in app copy |
| Menstrual / follicular / ovulatory / luteal phase | menstrualna / folikularna / ovulacijska / lutealna faza | |
| Ovulation | ovulacija | |
| Fertile days | plodni dani | |
| Flow: light / medium / heavy | lagano / srednje / jako | krvarenje |
| Symptoms | simptomi | cramps = grčevi, bloating = nadutost, headache = glavobolja |
| Mood | raspoloženje | |
| Stress | stres | calm / tense / stressed |
| Check in | brzi unos | |
| Breathe | diši (action), disanje (noun) | |
| Calm (feature) | smirenje | |
| Wind-down | smirivanje (before bed) | |
| Lights out | gašenje svjetla | |
| Quality (sleep) | kvaliteta sna | |
| Nap | drijemanje | |
| Protein / carbs / fat / fibre | bjelančevine / ugljikohidrati / masti / vlakna | |
| Meals | doručak, ručak, večera, međuobrok | |
| Eating window | prozor za jelo | |
| Water, glass | voda, čaša (1 čaša, 2 čaše, 5 čaša) | 250 ml |
| Goal / target | cilj | |
| Backup | sigurnosna kopija | |
| Devices / sync | uređaji / usklađivanje | |
| Settings | postavke | |
| Customize | prilagodi | |
| Connections | veze | short on purpose: the five Me tabs must fit 390 px |
| Labs | nalazi | |
| Check-ups | pregledi | |
| Routine | rutina | |
| Undo | poništi | |
| Remove / delete | ukloni | never "obriši" in one place and "izbriši" in another |
| Save / Cancel | spremi / odustani | |
| Why? | Zašto? | |
| Pregnancy mode | način trudnoće | |
| Reminder | podsjetnik | |
| Barcode | barkod | |
| Estimate | procjena | |
