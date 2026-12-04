import type { Dream } from '../../lib/db/entities.ts';

export interface DreamTheme {
  id: string;
  label: { en: string; hr: string };
  meaning: { en: string; hr: string };
}

export interface DreamInterpretation {
  tone: { en: string; hr: string };
  themes: DreamTheme[];
  prompts: { en: string[]; hr: string[] };
}

interface Motif {
  id: string;
  re: RegExp;
  label: { en: string; hr: string };
  meaning: { en: string; hr: string };
}

const MOTIFS: Motif[] = [
  {
    id: 'flying',
    re: /\b(fly|flying|flew|float|floating|soar|sky|wings|letim|letjeti|letio|letjela|lebdim|nebo|krila)\b/i,
    label: { en: 'Flying & Elevation', hr: 'Letenje i visina' },
    meaning: {
      en: 'Often reflects a desire for freedom, rising above stress, or a fresh perspective on a situation.',
      hr: 'Često odražava želju za slobodom, odmakom od stresa ili novom perspektivom na situaciju.',
    },
  },
  {
    id: 'falling',
    re: /\b(fall|falling|fell|drop|cliff|pad|padam|padao|padala|litica|ponor)\b/i,
    label: { en: 'Falling or Losing Footing', hr: 'Padanje ili gubitak oslonca' },
    meaning: {
      en: 'Common when feeling ungrounded, overwhelmed, or letting go of control in waking life.',
      hr: 'Često se javlja kad se osjećaš preopterećeno, nesigurno ili kad puštaš kontrolu.',
    },
  },
  {
    id: 'water',
    re: /\b(water|ocean|sea|river|lake|rain|swim|swimming|flood|wave|waves|voda|more|rijeka|jezero|kiša|kisa|plivam|valovi)\b/i,
    label: { en: 'Water & Flow', hr: 'Voda i emocije' },
    meaning: {
      en: 'Water commonly mirrors emotional depth—calm water suggests ease, while turbulent water points to processing strong feelings.',
      hr: 'Voda često odražava dubinu emocija — mirna voda donosi smirenost, a nemirna obradu snažnih osjećaja.',
    },
  },
  {
    id: 'chasing',
    re: /\b(chase|chasing|chased|run|running|escape|escaping|hide|hiding|monster|proganj|bježim|bjezim|trčim|trcim|skrivam)\b/i,
    label: { en: 'Being Chased or Escaping', hr: 'Bijeg ili potjera' },
    meaning: {
      en: 'Frequently appears when avoiding an uncomfortable conversation, decision, or built-up tension.',
      hr: 'Često se pojavljuje kad izbjegavaš neugodnu odluku, razgovor ili nakupljenu napetost.',
    },
  },
  {
    id: 'house',
    re: /\b(house|room|rooms|door|doors|stairs|basement|attic|home|kuća|kuca|soba|sobe|vrata|stepenice|podrum|tavan|dom)\b/i,
    label: { en: 'Houses, Rooms & Doors', hr: 'Kuća, sobe i vrata' },
    meaning: {
      en: 'Spaces and doors often symbolize your inner world, personal boundaries, or new chapters opening up.',
      hr: 'Prostori i vrata često simboliziraju tvoj unutarnji svijet, osobne granice ili nova životna poglavlja.',
    },
  },
  {
    id: 'body',
    re: /\b(teeth|tooth|hair|mirror|hands|eyes|zubi|zub|kosa|ogledalo|ruke|oči|oci)\b/i,
    label: { en: 'Body, Teeth or Mirror', hr: 'Tijelo, zubi ili ogledalo' },
    meaning: {
      en: 'Linked to self-image, confidence, personal transition, or worrying about how things appear.',
      hr: 'Povezano sa slikom o sebi, samopouzdanjem, promjenama ili brigom oko dojma.',
    },
  },
  {
    id: 'travel',
    re: /\b(train|car|bus|plane|road|lost|late|miss|missed|station|vlak|auto|autobus|avion|cesta|izgubljen|kasnim)\b/i,
    label: { en: 'Journeys, Vehicles & Being Late', hr: 'Putovanje, prijevoz i kašnjenje' },
    meaning: {
      en: 'Reflects how in control you feel of your current direction, pace, or upcoming plans.',
      hr: 'Odražava osjećaj kontrole nad vlastitim smjerom, tempom ili nadolazećim planovima.',
    },
  },
  {
    id: 'workSchool',
    re: /\b(school|exam|test|work|office|boss|teacher|class|škola|skola|ispit|posao|ured|šef|sef)\b/i,
    label: { en: 'Work, Exams & Preparation', hr: 'Posao, ispiti i priprema' },
    meaning: {
      en: 'Classic stress-processing dreams about expectations, responsibility, or wanting to feel prepared.',
      hr: 'Klasični snovi obrade stresa vezani uz očekivanja, odgovornost ili želju za spremnošću.',
    },
  },
  {
    id: 'people',
    re: /\b(friend|friends|family|mother|mom|father|dad|partner|stranger|prijatelj|obitelj|mama|tata|stranac)\b/i,
    label: { en: 'Connections & People', hr: 'Ljudi i odnosi' },
    meaning: {
      en: 'People in dreams often represent either your actual relationship with them or qualities they embody for you.',
      hr: 'Ljudi u snovima često predstavljaju vaš stvarni odnos ili osobine koje za tebe simboliziraju.',
    },
  },
  {
    id: 'nature',
    re: /\b(forest|trees|mountain|mountains|sun|moon|stars|animal|dog|cat|bird|šuma|suma|planina|sunce|mjesec|zvijezde|životinja|pas|mačka|macka|ptica)\b/i,
    label: { en: 'Nature & Animals', hr: 'Priroda i životinje' },
    meaning: {
      en: 'Points to intuition, grounding, or natural instincts seeking calm and balance.',
      hr: 'Upućuje na intuiciju, prizemljenje ili prirodne instinkte koji traže mir i ravnotežu.',
    },
  },
];

/**
 * Generates a gentle, reflective, 100% local interpretation of a dream entry
 * based on text motifs, lucid/vivid markers, and vividness score.
 */
export function interpretDream(dream: Pick<Dream, 'text' | 'title' | 'lucid' | 'vivid' | 'vividness' | 'tags'>): DreamInterpretation {
  const full = `${dream.title ?? ''} ${dream.text ?? ''} ${(dream.tags ?? []).join(' ')}`.trim();
  const themes: DreamTheme[] = MOTIFS.filter((m) => m.re.test(full)).map(({ id, label, meaning }) => ({ id, label, meaning }));

  if (dream.lucid) {
    themes.unshift({
      id: 'lucid',
      label: { en: 'Lucid Awareness', hr: 'Lucidna svjesnost' },
      meaning: {
        en: 'You recognized you were dreaming—this shows heightened self-awareness and active agency in REM sleep.',
        hr: 'Prepoznala si da sanjaš — to pokazuje pojačanu samosvijest i aktivnu prisutnost u REM fazi.',
      },
    });
  }

  let tone: { en: string; hr: string };
  if (dream.vivid || (dream.vividness ?? 0) >= 4) {
    tone = {
      en: 'High vividness suggests strong REM sleep activity, often triggered by emotional processing, new experiences, or deep rest.',
      hr: 'Visoka živopisnost upućuje na snažnu REM aktivnost, često potaknutu obradom emocija, novim iskustvima ili dubokim snom.',
    };
  } else if (themes.length > 0) {
    tone = {
      en: 'Your mind is weaving everyday feelings and recent impressions into symbolic imagery to process them overnight.',
      hr: 'Tvoj um povezuje svakodnevne osjećaje i nedavne dojmove u simbolične slike kako bi ih obradio tijekom noći.',
    };
  } else {
    tone = {
      en: 'Even quiet or fragmented dreams reflect your mind sorting through recent memories and emotional undercurrents.',
      hr: 'Čak i tihi ili fragmentirani snovi odražavaju način na koji um slaže nedavna sjećanja i osjećaje.',
    };
  }

  const prompts = {
    en: [
      'What emotion stayed with you most right after waking up?',
      themes.length > 0
        ? `Does "${themes[0].label.en.toLowerCase()}" echo anything you are navigating in your waking life right now?`
        : 'If you gave this dream one short feeling word, what would it be?',
      'Is there a small step today that would bring you more calm around this?',
    ],
    hr: [
      'Koji je osjećaj najjače ostao s tobom odmah nakon buđenja?',
      themes.length > 0
        ? `Odražava li tema "${themes[0].label.hr.toLowerCase()}" nešto s čime se trenutno nosiš?`
        : 'Kad bi ovom snu dala jednu kratku riječ za osjećaj, koja bi to bila?',
      'Postoji li mali korak danas koji bi ti donio više mira oko toga?',
    ],
  };

  return { tone, themes, prompts };
}
