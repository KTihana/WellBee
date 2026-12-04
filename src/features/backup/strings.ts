import i18n from '../../i18n';

/** `backup` and `a11y` string groups (EN/HR). */
const en = {
  more: 'More', less: 'Less', title: 'Backup', doneAgo: 'Backed up {{when}}', justNow: 'Backed up just now', notYet: 'Not backed up yet', intro: 'An encrypted copy of everything, saved automatically once a week.',
  statusTitle: 'Status', last: 'Last backup', never: 'Never', folder: 'Folder', next: 'Next backup', nextNow: 'On next unlock', notSet: 'Not set up',
  downloads: 'Downloads folder (this browser)', due: 'Due now',
  backupNow: 'Back up now', changeFolder: 'Change folder', pickFolder: 'Pick a folder', changeCode: 'Change backup code', setCode: 'Set a backup code',
  saved: 'Backup saved', savedTo: 'Saved as {{file}} in {{where}}', failed: 'Backup failed: {{error}}', working: 'Working...',
  includeDna: 'Include my DNA in backups', includeDnaNote: 'On by default so a restore brings everything back. Backups are always encrypted.',
  history: 'Backup history', historyEmpty: 'No backups yet.',
  codeTitle: 'Backup code', codeHint: 'A separate code, not your PIN. At least 8 characters.', code: 'Backup code', code2: 'Repeat backup code',
  codeWarn: 'Write this code down. Without it, a backup can\'t be opened.',
  codeShort: 'Use at least 8 characters.', codeMismatch: 'The two codes do not match.', codeSave: 'Save code', codeSaved: 'Backup code saved.', codeSet: 'Backup code is set',
  folderPicked: 'Folder: {{name}}',
  fallbackTitle: 'This browser cannot save to a folder', fallbackText: 'Backups download as a file instead, and WellBee reminds you once a week. Move the file somewhere safe. Chrome or Edge on a computer can save to a folder automatically.',
  needsPermission: 'WellBee needs permission to write to your backup folder again.', grant: 'Allow access',
  reminderTitle: 'Time for a backup', reminderText: 'Your last backup is more than a week old.', reminderSetup: 'Set up automatic backups in two taps.', reminderBtn: 'Open backup',
  restore: 'Restore from backup', restoreHint: 'Choose a .wbk file, then enter its backup code.', chooseFile: 'Choose backup file', file: 'File: {{name}}',
  restoreCode: 'Backup code for this file', restoreWarn: 'This replaces ALL data on this device with the backup.', restoreConfirm: 'Yes, replace everything', restoreGo: 'Restore',
  restoreWrong: 'That code does not open this file.', restoreBad: 'This is not a valid WellBee backup.', restored: 'Restored. Your data is back.', restoredSkipped_one: 'Restored. {{count}} item couldn\'t be read and was skipped.', restoredSkipped_other: 'Restored. {{count}} items couldn\'t be read and were skipped.', details: 'Details', detailStores: 'Not recognised: {{names}}', detailRecords: 'Unreadable entries: {{count}}', cancel: 'Cancel',
  otherDevice: 'Copy on another device', otherDeviceYes: 'Yes, synced {{when}}', otherDeviceWaiting: 'Yes, paired', none: 'None', storageKept: 'Storage kept', yes: 'Yes', no: 'No',
  tipPersist: 'Your browser may clear this data when space runs low. Open WellBee the same way every time (an app added to the Home Screen or Dock keeps its own separate data), and save a backup file now and then.',
  tipHome: 'Safari can clear a website\'s data after about a week of not opening it, so open WellBee here now and then and save a backup file. An app added to the Home Screen or Dock starts empty with its own separate data: use only one way of opening WellBee, or move your data with a backup and restore.',
  tipOk: 'Got it',
  setupTitle: 'Keep it safe', setupHint: 'One folder and one code. After that backups run by themselves.', setupFirst: 'First backup saved.',
};
const hr = {
  more: 'Više', less: 'Manje', title: 'Sigurnosna kopija', doneAgo: 'Kopija spremljena {{when}}', justNow: 'Kopija je upravo spremljena', notYet: 'Kopija još nije spremljena', intro: 'Šifrirana kopija svega, sprema se automatski jednom tjedno.',
  statusTitle: 'Stanje', last: 'Zadnja kopija', never: 'Nikad', folder: 'Mapa', next: 'Sljedeća kopija', nextNow: 'Pri sljedećem otključavanju', notSet: 'Nije postavljeno',
  downloads: 'Mapa Preuzimanja (ovaj preglednik)', due: 'Treba odmah',
  backupNow: 'Napravi kopiju sada', changeFolder: 'Promijeni mapu', pickFolder: 'Odaberi mapu', changeCode: 'Promijeni kod za kopije', setCode: 'Postavi kod za kopije',
  saved: 'Kopija spremljena', savedTo: 'Spremljeno kao {{file}} u: {{where}}', failed: 'Kopija nije uspjela: {{error}}', working: 'Radim...',
  includeDna: 'Uključi moju DNK u kopije', includeDnaNote: 'Uključeno je prema zadanom da povrat vrati sve. Kopije su uvijek šifrirane.',
  history: 'Povijest kopija', historyEmpty: 'Još nema kopija.',
  codeTitle: 'Kod za kopije', codeHint: 'Poseban kod, ne tvoj PIN. Najmanje 8 znakova.', code: 'Kod za kopije', code2: 'Ponovi kod za kopije',
  codeWarn: 'Zapiši ovaj kod. Bez njega se kopija ne može otvoriti.',
  codeShort: 'Upiši najmanje 8 znakova.', codeMismatch: 'Dva koda se ne podudaraju.', codeSave: 'Spremi kod', codeSaved: 'Kod za kopije je spremljen.', codeSet: 'Kod za kopije je postavljen',
  folderPicked: 'Mapa: {{name}}',
  fallbackTitle: 'Ovaj preglednik ne može spremati u mapu', fallbackText: 'Kopije se umjesto toga preuzimaju kao datoteka, a WellBee te podsjeća jednom tjedno. Datoteku spremi na sigurno mjesto. Chrome ili Edge na računalu mogu spremati automatski u mapu.',
  needsPermission: 'WellBee ponovno treba dopuštenje za pisanje u mapu za kopije.', grant: 'Dopusti pristup',
  reminderTitle: 'Vrijeme je za kopiju', reminderText: 'Zadnja kopija starija je od tjedan dana.', reminderSetup: 'Postavi automatske kopije u dva dodira.', reminderBtn: 'Otvori kopije',
  restore: 'Vrati iz kopije', restoreHint: 'Odaberi .wbk datoteku, zatim upiši njezin kod.', chooseFile: 'Odaberi datoteku kopije', file: 'Datoteka: {{name}}',
  restoreCode: 'Kod za ovu datoteku', restoreWarn: 'Ovo zamjenjuje SVE podatke na ovom uređaju podacima iz kopije.', restoreConfirm: 'Da, zamijeni sve', restoreGo: 'Vrati',
  restoreWrong: 'Taj kod ne otvara ovu datoteku.', restoreBad: 'Ovo nije valjana WellBee kopija.', restored: 'Vraćeno. Tvoji su podaci natrag.', restoredSkipped_one: 'Vraćeno. {{count}} stavku nije bilo moguće pročitati pa je preskočena.', restoredSkipped_few: 'Vraćeno. {{count}} stavke nije bilo moguće pročitati pa su preskočene.', restoredSkipped_other: 'Vraćeno. {{count}} stavki nije bilo moguće pročitati pa su preskočene.', details: 'Detalji', detailStores: 'Neprepoznato: {{names}}', detailRecords: 'Nečitljivi unosi: {{count}}', cancel: 'Odustani',
  otherDevice: 'Kopija na drugom uređaju', otherDeviceYes: 'Da, usklađeno {{when}}', otherDeviceWaiting: 'Da, povezano', none: 'Nema', storageKept: 'Pohrana zaštićena', yes: 'Da', no: 'Ne',
  tipPersist: 'Preglednik može obrisati ove podatke kad ponestane mjesta. Otvaraj WellBee uvijek na isti način (aplikacija dodana na početni zaslon ili Dock ima svoje odvojene podatke) i povremeno spremi datoteku kopije.',
  tipHome: 'Safari može obrisati podatke stranice nakon otprilike tjedan dana bez otvaranja, zato povremeno otvori WellBee ovdje i spremi datoteku kopije. Aplikacija dodana na početni zaslon ili Dock počinje prazna sa svojim odvojenim podacima: koristi samo jedan način otvaranja WellBee ili prenesi podatke kopijom i vraćanjem.',
  tipOk: 'Razumijem',
  setupTitle: 'Čuvaj sigurno', setupHint: 'Jedna mapa i jedan kod. Poslije se kopije rade same.', setupFirst: 'Prva kopija spremljena.',
};
const a11yEn = {
  title: 'Accessibility', textSize: 'Text size', default: 'Default', large: 'Large', larger: 'Larger', largest: 'Largest',
};
const a11yHr = {
  title: 'Pristupačnost', textSize: 'Veličina teksta', default: 'Zadano', large: 'Veliko', larger: 'Veće', largest: 'Najveće',
};
i18n.addResourceBundle('en', 'translation', { backup: en, a11y: a11yEn }, true, true);
i18n.addResourceBundle('hr', 'translation', { backup: hr, a11y: a11yHr }, true, true);
