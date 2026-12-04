import i18n from '../../i18n';

/** TimeField strings (EN + HR). */
const en = { timeField: { bad: 'Use 24-hour time, like 23:30', hint: 'HH:MM', earlier: '{{label}}: {{min}} min earlier', later: '{{label}}: {{min}} min later' } };
const hr = { timeField: { bad: 'Upiši 24-satno vrijeme, npr. 23:30', hint: 'SS:MM', earlier: '{{label}}: {{min}} min ranije', later: '{{label}}: {{min}} min kasnije' } };
i18n.addResourceBundle('en', 'translation', en, true, false);
i18n.addResourceBundle('hr', 'translation', hr, true, false);
