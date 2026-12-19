// tests/atelier-first-shot.test.ts — WHAT A FIRST RUN NEEDS FROM ATELIER, NOT FROM THE PERSON (a field run of 16 Dec 2026).
// The author's rate of "isn't X, it's Y" held on a build with a method too; long prose notes reach the writer as their
// facts, grounded on their figures.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tellOffers, type MethodProposal } from '../core/method/standard.js';
import { NOTES_AS_FACTS, FACTS_MIN_WORDS, figuresIn } from '../core/direct/facts.js';

const FX = resolve('tests/fixtures/reaction-case');
const PIECES = readdirSync(join(FX, 'voice')).sort().map((f) => ({ id: f, reference: readFileSync(join(FX, 'voice', f), 'utf8') }));
const verdictOf = (ps: readonly MethodProposal[]): MethodProposal | undefined => ps.find((p) => ((p.measurement?.params.pattern as readonly string[] | undefined) ?? []).includes('CONTRAST_VERDICT'));

describe('the contrastive verdict on a build with a method', () => {
  it('is held at the author\'s rate, required, and met by every one of their pieces', () => {
    const v = verdictOf(tellOffers(PIECES, 'Write it plainly.'));
    expect(v).toMatchObject({ origin: 'SHOWN_BY_EXAMPLE', obligation: 'DELIVERABLE', required: true, counted: true });
    expect(v?.measurement?.observer).toBe('PATTERN_RATE');
    expect(v?.onExample).toBe(`${PIECES.length} of ${PIECES.length} example(s) hold it`);
  });
  it('an owner who counts it themselves keeps their count, and none is added beside it', () => {
    const own: MethodProposal = { statement: 'No "isn\'t X, it\'s Y".', origin: 'STATED', obligation: 'DELIVERABLE', measurement: { observer: 'PATTERN_RATE', params: { pattern: ['NOT_X_ITS_Y'], maxPer1000: 0 } }, onExample: null, conflict: null };
    expect(verdictOf(tellOffers(PIECES, 'No "isn\'t X, it\'s Y".', [own]))).toBeUndefined();
  });
  it('under three pieces nothing is counted, as on the build without a method', () => {
    expect(verdictOf(tellOffers(PIECES.slice(0, 2)))).toBeUndefined();
  });
});

describe('long prose notes, read into the facts they hold', () => {
  const sentence = (i: number): string => `The second terminal opened in March ${2020 + (i % 3)} and the team measured about ${i * 10} berths that may change next year.`;
  const notes = { name: 'notes', text: Array.from({ length: 20 }, (_, i) => sentence(i)).join(' ') };
  const lines = Array.from({ length: 20 }, (_, i) => `second terminal opened March ${2020 + (i % 3)}; about ${i * 10} berths measured; may change next year`);
  it('notes under the floor are served as written, with no call', () => {
    expect(NOTES_AS_FACTS.decide({ name: 'n', text: 'Short notes. Only a few words here, and nothing more to say.' })).toEqual({ lines: null });
    expect(NOTES_AS_FACTS.decide(notes)).toBeNull();
    expect(notes.text.split(/\s+/).length).toBeGreaterThanOrEqual(FACTS_MIN_WORDS);
  });
  it('lines holding every figure of the notes and no other are taken', () => {
    expect(NOTES_AS_FACTS.ground({ lines }, notes)).toEqual({ lines });
  });
  it('a figure dropped, or a figure the notes lack, and the notes are served as written', () => {
    expect(NOTES_AS_FACTS.ground({ lines: lines.slice(1) }, notes)).toBeNull();
    expect(NOTES_AS_FACTS.ground({ lines: [...lines, 'about 7,500 visitors'] }, notes)).toBeNull();
  });
  it('lines that keep under a fifth of the words dropped facts, and are not taken', () => {
    expect(NOTES_AS_FACTS.ground({ lines: [[...figuresIn(notes.text)].join(' ')] }, notes)).toBeNull();
  });
  it('figures are read as written: a thousands comma is the same figure', () => {
    expect([...figuresIn('7,500 and 7500 and 3.5%')]).toEqual(['7500', '3.5']);
  });
});
