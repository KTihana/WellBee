import i18n from '../../i18n';

/**
 * i18n keys for the lock feature, registered as the `lock` namespace key group of the default
 * translation bundle (kept here so the lock screen can be localised before the app shell loads and
 * to avoid edit conflicts in en.json / hr.json).
 */
const en = {
  title: 'WellBee is locked', create: 'Create your PIN', createHint: 'Choose 6 to 12 digits. It protects everything on this device.',
  confirm: 'Repeat your PIN', confirmHint: 'Enter the same PIN once more.', mismatch: 'The PINs do not match. Start again.',
  enter: 'Enter your PIN', ok: 'OK', delete: 'Remove', digits: '{{count}} digits entered', wrong: 'Wrong PIN.',
  attemptsLeft: 'Failed attempts: {{count}}', wait: 'Too many attempts. Try again in {{seconds}} s.',
  noRecover: 'There is no PIN recovery. If you forget it, the data cannot be opened.', working: 'Working...',
  devBanner: 'Lock & encryption are off on http. Use', dismiss: 'Dismiss',
  insecureTitle: 'Secure connection needed',
  insecureBody: 'Encryption only works on a secure (https) connection. Open {{url}} and accept the certificate warning once.',
  lockNow: 'Lock now', changePin: 'Change PIN', oldPin: 'Current PIN', newPin: 'New PIN', newPin2: 'Repeat new PIN',
  save: 'Save PIN', changed: 'PIN changed.', wrongOld: 'Current PIN is wrong.', invalidNew: 'New PIN needs 6 to 12 digits.',
  autoLock: 'Auto-lock', inactivity: 'Lock after inactivity', never: 'Never', minutes: '{{count}} min',
  lockOnHidden: 'Lock when the app is hidden', grace: 'Grace period when hidden', seconds: '{{count}} s', now: 'Immediately',
  dnaTitle: 'Unlock your DNA data', dnaBody: 'This app ships with your encrypted DNA data. Enter the provisioning PIN you typed when you built it.',
  dnaWrong: 'That PIN does not open the DNA data.', dnaError: 'The DNA data could not be installed.', dnaLater: 'You can skip this. You will not be asked again; you can add your DNA file in Settings.', dnaSkip: 'Not now',
};
const hr = {
  title: 'WellBee je zaključan', create: 'Postavi svoj PIN', createHint: 'Odaberi 6 do 12 znamenki. Štiti sve podatke na ovom uređaju.',
  confirm: 'Ponovi PIN', confirmHint: 'Upiši isti PIN još jednom.', mismatch: 'PIN-ovi se ne podudaraju. Počni ispočetka.',
  enter: 'Upiši PIN', ok: 'U redu', delete: 'Ukloni', digits: 'Unesenih znamenki: {{count}}', wrong: 'Pogrešan PIN.',
  attemptsLeft: 'Neuspjeli pokušaji: {{count}}', wait: 'Previše pokušaja. Pokušaj ponovno za {{seconds}} s.',
  noRecover: 'Oporavak PIN-a ne postoji. Ako ga zaboraviš, podaci se ne mogu otvoriti.', working: 'Radim...',
  devBanner: 'Zaključavanje i šifriranje su isključeni na http-u. Koristi', dismiss: 'Zatvori',
  insecureTitle: 'Potrebna je sigurna veza',
  insecureBody: 'Šifriranje radi samo preko sigurne (https) veze. Otvori {{url}} i jednom prihvati upozorenje o certifikatu.',
  lockNow: 'Zaključaj sada', changePin: 'Promijeni PIN', oldPin: 'Trenutni PIN', newPin: 'Novi PIN', newPin2: 'Ponovi novi PIN',
  save: 'Spremi PIN', changed: 'PIN je promijenjen.', wrongOld: 'Trenutni PIN nije točan.', invalidNew: 'Novi PIN mora imati 6 do 12 znamenki.',
  autoLock: 'Automatsko zaključavanje', inactivity: 'Zaključaj nakon neaktivnosti', never: 'Nikad', minutes: '{{count}} min',
  lockOnHidden: 'Zaključaj kad je aplikacija skrivena', grace: 'Odgoda kad je skrivena', seconds: '{{count}} s', now: 'Odmah',
  dnaTitle: 'Otključaj svoje DNK podatke', dnaBody: 'Aplikacija sadrži tvoje šifrirane DNK podatke. Upiši PIN za pripremu koji si upisala kad si ih izradila.',
  dnaWrong: 'Taj PIN ne otvara DNK podatke.', dnaError: 'DNK podaci nisu mogli biti instalirani.', dnaLater: 'Možeš preskočiti. Nećemo te ponovno pitati; DNK datoteku možeš dodati u Postavkama.', dnaSkip: 'Ne sada',
};

i18n.addResourceBundle('en', 'translation', { lock: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { lock: hr }, true, true);
