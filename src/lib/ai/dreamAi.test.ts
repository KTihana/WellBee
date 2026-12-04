import { describe, expect, it } from 'vitest';
import {
  buildInterpretPrompt,
  buildTidyPrompt,
  parseDigest,
  parseInterpretation,
  parseSymbols,
  parseTidy,
} from './dreamAi.ts';

describe('dreamAi', () => {
  it('parses a Jungian interpretation with symbols and waking-life link', () => {
    const raw = '```json\n' + JSON.stringify({
      headline: 'Threshold of an unspoken change',
      summary: 'The locked house often mirrors a part of your inner life ready to be opened.',
      symbols: [
        { symbol: 'Locked house', meaning: 'A boundary or untapped inner resource.' },
        { symbol: 'Rising tide', meaning: 'Strong unspoken emotions asking for space.' },
      ],
      wakingLink: 'Luteal phase days often amplify vivid, emotionally charged REM dreams.',
      reflectionQuestion: 'What part of your waking week feels like it is waiting for a key?',
    }) + '\n```';

    const res = parseInterpretation(raw, 'jungian');
    expect(res.lens).toBe('jungian');
    expect(res.headline).toBe('Threshold of an unspoken change');
    expect(res.symbols).toHaveLength(2);
    expect(res.wakingLink).toContain('Luteal');
    expect(res.reflectionQuestion).toContain('key');
  });

  it('parses tidy result and normalizes hashtags out of tags', () => {
    const res = parseTidy(JSON.stringify({
      title: 'The Glass Train',
      cleanedText: 'I was riding a glass train over a quiet sea.',
      tags: ['#Train', 'Ocean', 'glass'],
    }), 'raw');
    expect(res.title).toBe('The Glass Train');
    expect(res.tags).toEqual(['train', 'ocean', 'glass']);
  });

  it('parses personal symbol dictionary and monthly digest', () => {
    const syms = parseSymbols(JSON.stringify({
      symbols: [{ symbol: 'Water', occurrences: 4, personalPattern: 'Appears before big weeks', jungianNote: 'Unconscious emotion' }],
    }));
    expect(syms).toHaveLength(1);
    expect(syms[0].occurrences).toBe(4);

    const dig = parseDigest(JSON.stringify({
      headline: 'A month of transitions',
      emotionalArc: 'Started restless, softened toward calm curiosity.',
      recurringThemes: ['Travel', 'Water', 'Old friends'],
      wakingParallels: 'Vivid dreams clustered on late-luteal nights.',
      gentlePrompt: 'Where in waking life are you ready to move forward?',
    }));
    expect(dig.recurringThemes).toEqual(['Travel', 'Water', 'Old friends']);
  });

  it('includes waking context and language instructions in interpret prompt', () => {
    const p = buildInterpretPrompt(
      { date: '2026-12-04', title: 'Sea', text: 'Swimming at night', lucid: false, vivid: true, tags: ['sea'] },
      'neuroscience',
      'hr',
      { cyclePhase: 'luteal (cycle day 23)', sleepAvgHours: '6.5 h' },
    );
    expect(p).toContain('Croatian');
    expect(p).toContain('luteal');
    expect(p).toContain('Matthew Walker');
    expect(buildTidyPrompt('uh i saw a train', '', 'en')).toContain('voice-dictated');
  });
});
