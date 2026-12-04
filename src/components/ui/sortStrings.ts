import i18n from '../../i18n';

const en = { sort: { moved: '{{name}} moved to position {{n}} of {{total}}', card: 'Card', lifted: '{{name}} lifted. Drag up or down, then let go.', dropped: '{{name}} placed at position {{n}} of {{total}}',
  resetAll: 'Reset all card placement', resetDone: 'Card placement reset' } };
const hr = { sort: { moved: '{{name}}: pozicija {{n}} od {{total}}', card: 'Kartica', lifted: '{{name}} podignuta. Povuci gore ili dolje, pa pusti.', dropped: '{{name}} spuštena na poziciju {{n}} od {{total}}',
  resetAll: 'Vrati raspored svih kartica', resetDone: 'Raspored kartica vraćen' } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
