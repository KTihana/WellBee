import i18n from '../../i18n';

/** Strings for the Daily calories sheet and the goal row on the Nutrition summary / Today, EN + HR. */
const en = { cal: {
  ringLeft: 'kcal left', ringOver: 'kcal over', ringEatenName: '{{eaten}} of {{goal}} kcal eaten. Tap to see what is left', ringLeftName: '{{n}} kcal left. Tap to see what you ate', ringOverName: 'Over by {{n}} kcal. Tap to see what you ate',
  title: 'Daily calories', row: 'Daily calories', rowCustom: 'Your daily calories',
  bonus: '{{base}} + {{bonus}} from workout',
  amount: 'Calories per day', less: 'Less', more: 'More',
  suggested: 'Suggested for you: {{kcal}} kcal', useSuggested: 'Use suggested', backAuto: 'Back to automatic', backDone: 'Back to automatic goal', save: 'Save', saved: 'Daily calories set',
  range: 'You can choose between {{min}} and {{max}} kcal.',
  low: 'Under 1,200 kcal is low for most adults. It is worth checking with a doctor or dietitian.', lowSource: 'NHS',
  why: 'Why?',
  whyBody: 'Based on {{cm}} cm, {{kg}} kg, age {{age}}, light activity: about {{kcal}} kcal.',
  whyLose: 'Your fat loss goal takes off about 15%, never below your resting energy or 1,200 kcal.',
  whyAge: 'Suggested from the EFSA average energy need for a woman your age. It gets more personal once it knows your height and weight.',
  whySource: 'Resting energy by Mifflin-St Jeor (1990) times 1.375 for light activity; EFSA 2013 for the age figure.',
  addBody: 'Add your height and weight for a better suggestion', addCm: 'Height (cm)', addKg: 'Weight (kg)', add: 'Add',
  workoutText: 'Workout estimates often run high, so about half is added.',
  stepsText: 'Steps and workouts are not part of the light activity level. Steps are not added; logged workouts add about half of their estimated burn.',
} };
const hr = { cal: {
  ringLeft: 'kcal preostalo', ringOver: 'kcal iznad cilja', ringEatenName: 'pojedeno {{eaten}} od {{goal}} kcal. Dodirni za preostalo', ringLeftName: 'Preostalo {{n}} kcal. Dodirni za pojedeno', ringOverName: 'Iznad cilja za {{n}} kcal. Dodirni za pojedeno',
  title: 'Dnevne kalorije', row: 'Dnevne kalorije', rowCustom: 'Tvoje dnevne kalorije',
  bonus: '{{base}} + {{bonus}} od treninga',
  amount: 'Kalorija na dan', less: 'Manje', more: 'Više',
  suggested: 'Predloženo za tebe: {{kcal}} kcal', useSuggested: 'Koristi prijedlog', backAuto: 'Vrati na automatski', backDone: 'Vraćeno na automatski cilj', save: 'Spremi', saved: 'Dnevne kalorije postavljene',
  range: 'Možeš odabrati između {{min}} i {{max}} kcal.',
  low: 'Manje od 1.200 kcal je malo za većinu odraslih. Vrijedi provjeriti s liječnikom ili nutricionistom.', lowSource: 'NHS',
  why: 'Zašto?',
  whyBody: 'Na temelju {{cm}} cm, {{kg}} kg, {{age}} godina i lagane aktivnosti: oko {{kcal}} kcal.',
  whyLose: 'Tvoj cilj smanjenja masnoće oduzima oko 15 %, nikad ispod tvoje bazalne potrošnje ni 1.200 kcal.',
  whyAge: 'Prijedlog dolazi iz EFSA prosječne energetske potrebe za ženu tvojih godina. Postaje osobniji čim zna tvoju visinu i težinu.',
  whySource: 'Bazalna potrošnja po Mifflin-St Jeoru (1990) puta 1,375 za laganu aktivnost; EFSA 2013 za prijedlog prema godinama.',
  addBody: 'Dodaj visinu i težinu za bolji prijedlog', addCm: 'Visina (cm)', addKg: 'Težina (kg)', add: 'Dodaj',
  workoutText: 'Procjene potrošnje na treningu često su previsoke, pa se dodaje otprilike polovica.',
  stepsText: 'Koraci i treninzi nisu dio razine lagane aktivnosti. Koraci se ne dodaju; zabilježeni treninzi dodaju otprilike polovicu procijenjene potrošnje.',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);

/** 2,000 (English) / 2.000 (Croatian), always grouped. */
export const fmtKcal = (n: number): string => n.toLocaleString(i18n.language === 'hr' ? 'de-DE' : 'en-GB');
