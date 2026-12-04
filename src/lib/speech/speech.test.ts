import { describe, expect, it } from 'vitest';
import { Chunker, hasSpeech, RATE, resample16k, rms } from './chunker.ts';
import { appendDictation, cleanPiece } from './text.ts';

const tone = (sec: number, amp = 0.2) => Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => amp * Math.sin(i / 7));
const quiet = (sec: number) => new Float32Array(Math.round(sec * RATE));
const cat = (...a: Float32Array[]) => { const o = new Float32Array(a.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };

describe('chunker', () => {
  it('waits for enough speech and cuts at a pause', () => {
    const c = new Chunker();
    expect(c.push(tone(2))).toEqual([]);
    expect(c.push(tone(3))).toEqual([]); // 5 s but still talking
    const out = c.push(quiet(0.7));
    expect(out).toHaveLength(1);
    expect(out[0].length).toBeCloseTo(5.7 * RATE, -1);
  });
  it('cuts at the maximum even without a pause', () => {
    const c = new Chunker();
    expect(c.push(tone(11))).toEqual([]);
    expect(c.push(tone(2))).toHaveLength(1);
  });
  it('drops silence and keeps the tail on flush', () => {
    const c = new Chunker();
    expect(c.push(quiet(5))).toEqual([]);
    expect(c.flush()).toBeNull();
    c.push(tone(1));
    expect(c.flush()?.length).toBe(RATE);
  });
  it('ignores a click shorter than 0.4 s', () => { expect(hasSpeech(tone(0.2))).toBe(false); expect(hasSpeech(tone(1))).toBe(true); });
  it('rms and resample', () => {
    expect(rms(tone(1, 0.5))).toBeCloseTo(0.5 / Math.SQRT2, 2);
    expect(resample16k(tone(1), 48000).length).toBe(Math.floor(RATE / 3));
    expect(resample16k(cat(tone(1)), RATE).length).toBe(RATE);
  });
});

describe('dictated text', () => {
  it('appends with one space and keeps her edits', () => {
    expect(appendDictation('', 'I was flying.')).toBe('I was flying.');
    expect(appendDictation('I was flying.', ' Over the sea. ')).toBe('I was flying. Over the sea.');
    expect(appendDictation('I was flying. ', 'Then I woke up.')).toBe('I was flying. Then I woke up.');
  });
  it('drops noise tags and phantom phrases', () => {
    expect(cleanPiece('[BLANK_AUDIO]')).toBe('');
    expect(cleanPiece('Thank you.')).toBe('');
    expect(cleanPiece('Hvala što pratite.')).toBe('');
    expect(cleanPiece('Sanjala sam more (music)')).toBe('Sanjala sam more');
    expect(appendDictation('abc', 'Thank you.')).toBe('abc');
  });
});
