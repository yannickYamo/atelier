// tests/atelier-fix-respects-the-ask.test.ts — IN A FIX, WHAT THE PERSON ASKED FOR WINS (27 Dec 2026).
//
// A field session took seven fixes and a hand edit to finish one 400-word answer. Each failure was a guard, added after
// an earlier review, overruling the person: a reading deleted sentences they had asked for; the memory of earlier fixes
// refused a sentence that reused five of its words; a repeated word at a join threw a paragraph away; "put that sentence
// back" named no sentence and rewrote the piece; a change that was not made was reported as made.
//
// Named before the change, per fix: asked changes made = all; sentences a reading deleted that the person gave or asked
// for = 0; changes reported that the text does not carry = 0. Every expected value is written out by hand.
import { describe, it, expect } from 'vitest';
import { OWN_WORDS, applyOwnWords, withOwnWords, GIVEN_HOLDS, listable } from '../core/loop/own-words.js';
import { FIX_SCOPE, besideAnchor, fixSpans, sentenceDiff } from '../core/loop/surgical-fix.js';
import { removedStretches } from '../core/loop/corrections.js';
import { sentencesOf } from '../core/observers/text.js';
import type { InferenceClient, InferenceRequest } from '../core/inference/client.js';
import { anInferenceResult } from './fixtures.js';

const making = (sentence: string, rewrite: string | null = null) => ({ kind: 'making', sentence, about: 'own process', name: null, rewrite });

describe('a reading alone never deletes what the person gave', () => {
  const CAREER = 'Two years ago, AI generated code, and I still validated it and wrote the PRD by hand.';
  const CONFESSION = 'The brief does not say when the change began.';
  const PIECE = `I run a small team. ${CAREER} ${CONFESSION} Now agents build whole systems.`;
  const NOTES = 'notes: two years ago, AI generated code, and I still validated it and wrote the PRD by hand. now agents build systems.';

  it('a drop of a sentence carrying five words of the notes is not made, and is listed with why', () => {
    const r = OWN_WORDS.ground({ found: [making(CAREER)] }, { text: PIECE, given: NOTES });
    expect(r?.fixes).toEqual([]);
    expect(r?.dropped).toEqual([{ sentence: CAREER, why: GIVEN_HOLDS }]);
    expect(listable(r?.dropped ?? [])).toHaveLength(1);
  });
  it('a confession the notes do not hold is still dropped: the reading keeps what it was built for', () => {
    const r = OWN_WORDS.ground({ found: [making(CONFESSION)] }, { text: PIECE, given: NOTES });
    expect(r?.fixes.map((f) => [f.sentence, f.rewrite])).toEqual([[CONFESSION, null]]);
    expect(withOwnWords(PIECE, r?.fixes ?? [])).toBe(`I run a small team. ${CAREER} Now agents build whole systems.`);
  });
  it('the same sentence with nothing given is the reading\'s to drop, as before', () => {
    expect(OWN_WORDS.ground({ found: [making(CAREER)] }, { text: PIECE, given: 'Write about my work.' })?.fixes).toHaveLength(1);
  });
  it('the prompt says the author\'s own work as the subject is not the piece\'s making, and the version moved', () => {
    expect(OWN_WORDS.version).toBe('4');
    expect(OWN_WORDS.system).toContain('A sentence about the author\'s own work, career, tools or way of working');
  });
});

describe('only a change that was made is said as made', () => {
  const SPAN = 'The brief does not say when. We are inside the curve.';
  const TEXT = `Intro stays. ${SPAN} Outro stays.`;
  const A = { sentence: 'The brief does not say when.', about: 'brief', rewrite: null };
  const B = { sentence: 'We are inside the curve.', about: 'curve', rewrite: 'The curve is already under us.' };
  it('two findings inside one passage a fix wrote are both made (the second used to be lost once the first changed the passage)', () => {
    const r = applyOwnWords(TEXT, [A, B], [SPAN]);
    expect(r.text).toBe('Intro stays. The curve is already under us. Outro stays.');
    expect(r.applied).toEqual([A, B]);
  });
  it('a finding that stands outside the passages open to it is not made and not in `applied`', () => {
    const OUT = { sentence: 'Outro stays.', about: 'x', rewrite: null };
    const r = applyOwnWords(TEXT, [A, OUT], [SPAN]);
    expect(r.text).toBe('Intro stays. We are inside the curve. Outro stays.');
    expect(r.applied).toEqual([A]);
  });
  it('with nothing closed off, every place a sentence stands is changed, as before', () => {
    expect(withOwnWords('A. I will not invent one.\n\nB. I will not invent one.\n', [{ sentence: 'I will not invent one.', about: 'x', rewrite: null }])).toBe('A.\n\nB.\n');
  });
});

// Six sentences on one line each, so each is its own passage.
const S = ['The mill opens at six.', 'The baker comes at seven.', 'The barge leaves at eight.', 'The bell rings at nine.', 'The market fills by ten.', 'The square empties at noon.'];
const PIECE = S.join('\n');
const scripted = (replies: (r: InferenceRequest, n: number) => string, seen: InferenceRequest[] = []): InferenceClient => ({
  complete: async (r) => { seen.push(r); return anInferenceResult({ json: { reply: `<work>${replies(r, seen.length)}</work>` } }); },
});
const budget = () => ({ spentUsd: 0, capUsd: 1 });

describe('an addition has a place: "put that sentence back" no longer rewrites the piece', () => {
  const input = { instruction: 'put the sentence about the ferry back after the barge', sentences: S };
  it('the reading places an addition after a sentence; code anchors it there', () => {
    expect(FIX_SCOPE.ground({ sentences: [], after: 3, whole: false }, input)).toEqual({ kind: 'SPANS', ids: [3], after: 3 });
    expect(FIX_SCOPE.ground({ sentences: [], after: 0, whole: false }, input)).toEqual({ kind: 'SPANS', ids: [1], after: 0 });
  });
  it('a place outside the piece is no answer; named sentences are a change, never an addition; whole is whole', () => {
    expect(FIX_SCOPE.ground({ sentences: [], after: 7, whole: false }, input)).toBeNull();
    expect(FIX_SCOPE.ground({ sentences: [], after: null, whole: false }, input)).toBeNull();
    expect(FIX_SCOPE.ground({ sentences: [2], after: 3, whole: false }, input)).toEqual({ kind: 'SPANS', ids: [2] });
    expect(FIX_SCOPE.ground({ sentences: [], after: null, whole: true }, input)).toEqual({ kind: 'WHOLE' });
    // an answer from before `after` existed still grounds
    expect(FIX_SCOPE.ground({ sentences: [4], whole: false }, input)).toEqual({ kind: 'SPANS', ids: [4] });
  });
  it('the writer writes only the addition; code puts it beside the sentence, which stays word for word: 0 of 6 changed, 7 sentences', async () => {
    const seen: InferenceRequest[] = [];
    const r = await fixSpans(scripted(() => 'The ferry follows at half past.', seen), budget(), PIECE, [3], 'put the ferry sentence back', [], { after: 3 });
    expect(sentencesOf(r.text).map((x) => x.text)).toEqual([S[0], S[1], S[2], 'The ferry follows at half past.', S[3], S[4], S[5]]);
    expect(sentenceDiff(PIECE, r.text, [3])).toEqual({ total: 6, changed: 0, outside: 0, unchangedNamed: [3] });
    expect(r.added).toBe('The ferry follows at half past.');
    expect(seen[0].userMessage).toContain('Write only what is added: the new sentence or sentences, nothing else.');
  });
  it('a writer that writes the sentence beside it again as well has the echo taken off, never doubled', async () => {
    const r = await fixSpans(scripted(() => `${S[2]} The ferry follows at half past.`), budget(), PIECE, [3], 'put the ferry sentence back', [], { after: 3 });
    expect(sentencesOf(r.text).map((x) => x.text)).toEqual([S[0], S[1], S[2], 'The ferry follows at half past.', S[3], S[4], S[5]]);
  });
  it('a writer that answers with something else entirely cannot remove the sentence beside it: it stands, with the addition after it', async () => {
    const r = await fixSpans(scripted(() => 'The barge and the ferry leave at eight.'), budget(), PIECE, [3], 'put the ferry sentence back', [], { after: 3 });
    expect(sentencesOf(r.text).map((x) => x.text)).toEqual([S[0], S[1], S[2], 'The barge and the ferry leave at eight.', S[3], S[4], S[5]]);
  });
  it('a writer that adds nothing (empty, or only the sentence itself) leaves the piece as it was, and it is said', async () => {
    for (const reply of ['', S[2]]) {
      const r = await fixSpans(scripted(() => reply), budget(), PIECE, [3], 'put the ferry sentence back', [], { after: 3 });
      expect(r.text).toBe(PIECE);
      expect(r.added).toBeUndefined();
      expect(r.reverted).toEqual([{ id: r.targets[0].id, kind: 'CUT', lost: ['nothing: the writer wrote no sentence to add'] }]);
    }
  });
  it('before the first sentence, and the placing itself, by hand', () => {
    expect(besideAnchor('The mill opens at six.', 'Dawn comes first.', 0)).toEqual({ text: 'Dawn comes first. The mill opens at six.', added: 'Dawn comes first.' });
    expect(besideAnchor('The mill opens at six.\n', 'The ferry follows.', 1)).toEqual({ text: 'The mill opens at six. The ferry follows.\n', added: 'The ferry follows.' });
    expect(besideAnchor('The mill opens at six.', 'The mill opens at six.', 1)).toBeNull();
    expect(besideAnchor('The mill opens at six.', '  ', 1)).toBeNull();
  });
});

describe('a stutter at the join gets one more try; a passage is never thrown away for one word', () => {
  // sentence 3 is followed by "The bell rings at nine.": a rewrite ending on "bell" repeats it across the join
  it('the second try, told what repeats, is spliced', async () => {
    const seen: InferenceRequest[] = [];
    const r = await fixSpans(scripted((_, n) => (n === 1 ? 'The barge leaves before the bell' : 'The barge leaves before the ringing.'), seen), budget(), PIECE, [3], 'say when the barge leaves', []);
    expect(seen).toHaveLength(2);
    expect(seen[1].userMessage).toContain('already has "the bell" at the join');
    expect(sentencesOf(r.text)[2].text).toBe('The barge leaves before the ringing.');
    expect(r.reverted).toEqual([]);
  });
  it('an empty second try is not taken: the first reply stands or falls on its own, and nothing is cut', async () => {
    const r = await fixSpans(scripted((_, n) => (n === 1 ? 'The barge leaves before the bell' : '')), budget(), PIECE, [3], 'say when the barge leaves', []);
    expect(sentencesOf(r.text)).toHaveLength(6);
    expect(sentencesOf(r.text)[2].text).toBe(S[2]);
  });
  it('a rewrite with no stutter is written once', async () => {
    const seen: InferenceRequest[] = [];
    await fixSpans(scripted(() => 'The barge leaves late.', seen), budget(), PIECE, [3], 'say when the barge leaves', []);
    expect(seen).toHaveLength(1);
  });
});

describe('the memory of earlier fixes advises and never vetoes', () => {
  const OLD = 'In the end there is only a claim and the shaft that turns.';
  const NOW = 'It turns.';
  const piece = `${S[0]}\n${NOW}\n${S[2]}`;
  const removed = removedStretches([{ before: OLD, after: NOW }], piece);
  it('what an earlier fix took out is one stretch, by hand', () => { expect(removed).toEqual(['In the end there is only a claim and the shaft that turns']); });
  it('a new sentence that reuses its words is asked for once more without them, then spliced as written, and named', async () => {
    const WANTED = 'What matters is that there is only a claim and the shaft, nothing else.';
    const seen: InferenceRequest[] = [];
    const r = await fixSpans(scripted(() => WANTED, seen), budget(), piece, [2], 'say there is only a claim and the shaft', removed);
    expect(seen).toHaveLength(2);
    expect(seen[1].userMessage).toContain('do not bring back');
    expect(sentencesOf(r.text)[1].text).toBe(WANTED);
    expect(r.reverted).toEqual([]);
    expect(r.back).toEqual(['there is only a claim and the shaft']);
    expect(r.reintroduced.keptAsItWas).toBe(0);
  });
});
