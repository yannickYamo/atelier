// tests/atelier-surgical-fix.test.ts — A FIX CHANGES WHAT WAS NAMED AND KEEPS THE REST WORD FOR WORD (round 3, items 1 and 2).
//
// Metrics named before the change: sentences changed outside the named spans per fix round = 0, and removed phrases
// reintroduced = 0. The reading locates the sentences (closed: numbers of the piece, or whole); only those are written
// again, through the work field, and spliced in by code; what a fix removed is never brought back by the next. Expected
// values are written out by hand from an invented 30-sentence piece.
import { describe, it, expect } from 'vitest';
import { FIX_SCOPE, askedBack, fixSpans, fixTargets, sentenceDiff, unchangedWhy } from '../core/loop/surgical-fix.js';
import { removedStretches, reintroducedRuns } from '../core/loop/corrections.js';
import { readContext } from '../core/inference/reading.js';
import { sentencesOf } from '../core/observers/text.js';
import { checkDraft } from '../core/loop/run-repair.js';
import type { InferenceClient, InferenceRequest } from '../core/inference/client.js';
import type { StandardVersion } from '../core/state/canonical-state.js';
import { anInferenceResult, anInvocation } from './fixtures.js';
import type { InvocationRecord } from '../core/state/canonical-state.js';
import * as store from '../core/state/store.js';
import { earlierOfPiece } from '../cli/fix-in-place.js';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Thirty sentences, three paragraphs of ten, each sentence its own invented fact about a canal town.
const S = Array.from({ length: 30 }, (_, i) => `Lock ${i + 1} on the old canal opens at ${6 + (i % 5)} in the morning for the barges.`);
const PIECE = [S.slice(0, 10).join(' '), S.slice(10, 20).join(' '), S.slice(20).join(' ')].join('\n\n');

/** A writer that answers each passage by what it holds, and says something about the task outside its field. */
const writer = (answers: Record<string, string>, seen: InferenceRequest[] = []): InferenceClient => ({
  complete: async (r) => {
    seen.push(r);
    const key = Object.keys(answers).find((k) => r.userMessage.includes(`THE PASSAGE TO CHANGE\n"""\n${k}`));
    return anInferenceResult({ json: { reply: `Step 1: read the passage. Step 2: change it.\n<work>${key ? answers[key] : 'unchanged'}</work>` } });
  },
});

describe('the reading: which sentences the words are about, or the whole piece', () => {
  const input = { instruction: 'say lock 5 and lock 17 open at noon', sentences: sentencesOf(PIECE).map((s) => s.text) };
  it('the piece is read as thirty sentences', () => { expect(input.sentences).toHaveLength(30); });
  it('numbers inside the piece are kept, sorted and once; a number outside it is dropped', () => {
    expect(FIX_SCOPE.ground({ sentences: [17, 5, 5, 31, 0], whole: false }, input)).toEqual({ kind: 'SPANS', ids: [5, 17] });
  });
  it('whole with no numbers is the whole piece; an answer naming both, or neither, is no answer', () => {
    expect(FIX_SCOPE.ground({ sentences: [], whole: true }, input)).toEqual({ kind: 'WHOLE' });
    expect(FIX_SCOPE.ground({ sentences: [3], whole: true }, input)).toBeNull();
    expect(FIX_SCOPE.ground({ sentences: [], whole: false }, input)).toBeNull();
    expect(FIX_SCOPE.ground({ sentences: [40], whole: false }, input)).toBeNull();
  });
  it('with no model the floor reads no meaning: the piece is written again whole', async () => {
    const r = await readContext(FIX_SCOPE, input, null, null, { spentUsd: 0, capUsd: 1 });
    expect([r.by, r.value]).toEqual(['floor', { kind: 'WHOLE' }]);
    expect(FIX_SCOPE.decide({ ...input, instruction: '  ' })).toEqual({ kind: 'WHOLE' });
  });
});

describe('the fix: exactly the sentences named change', () => {
  it('each later passage is shown the piece with the earlier rewrites in it, so a moved line is not written twice', async () => {
    const seen: InferenceRequest[] = [];
    const moved = 'Lock 17 on the old canal opens at noon, and it leads now.';
    await fixSpans(writer({ [S[0]]: moved, [S[16]]: 'Lock 17 is gone from here.' }, seen), { spentUsd: 0, capUsd: 1 }, PIECE, [1, 17], 'open on lock 17', []);
    expect(seen).toHaveLength(2);
    // the first passage was written against the piece as it was; the second sees the first one's rewrite
    expect(seen[0].userMessage).not.toContain(moved);
    expect(seen[1].userMessage).toContain(`THE PIECE\n"""\n${moved}`);
  });
  it('two sentences named of thirty: those two change, word for word nothing else, and the writer\'s notes are not delivered', async () => {
    const seen: InferenceRequest[] = [];
    const r = await fixSpans(writer({ [S[4]]: 'Lock 5 on the old canal opens at noon for the barges.', [S[16]]: 'Lock 17 on the old canal opens at noon for the barges.' }, seen),
      { spentUsd: 0, capUsd: 1 }, PIECE, [5, 17], 'say lock 5 and lock 17 open at noon', []);
    const after = sentencesOf(r.text).map((s) => s.text);
    expect(after).toHaveLength(30);
    expect(after[4]).toBe('Lock 5 on the old canal opens at noon for the barges.');
    expect(after[16]).toBe('Lock 17 on the old canal opens at noon for the barges.');
    for (let i = 0; i < 30; i++) if (i !== 4 && i !== 16) expect(after[i]).toBe(S[i]);
    expect(r.text).not.toContain('Step 1');
    expect(r.work).toEqual([{ delimited: true, outside: 'Step 1: read the passage. Step 2: change it.' }, { delimited: true, outside: 'Step 1: read the passage. Step 2: change it.' }]);
    expect(sentenceDiff(PIECE, r.text, [5, 17])).toEqual({ total: 30, changed: 2, outside: 0, unchangedNamed: [] });
    // the paragraphs stand where they stood
    expect(r.text.split('\n\n')).toHaveLength(3);
    // one call per span, each shown only its passage to change
    expect(seen.map((x) => x.toolName)).toEqual(['emit_fix', 'emit_fix']);
  });
  it('a change the person named may change a figure: their words are the licence (the meaning guard holds only repairs)', async () => {
    const r = await fixSpans(writer({ [S[0]]: 'Lock 1 opens at 9 now.' }), { spentUsd: 0, capUsd: 1 }, PIECE, [1], 'lock 1 opens at 9', []);
    expect(sentencesOf(r.text)[0].text).toBe('Lock 1 opens at 9 now.');
    expect(r.reverted).toEqual([]);
  });
  it('consecutive sentences make one span; a sentence counted as changed outside the named ones is measured, not assumed', () => {
    expect(fixTargets(PIECE, [3, 4, 9], 'x').map((t) => t.sentenceIds)).toEqual([[3, 4], [9]]);
    const moved = PIECE.replace(S[20], 'Something else entirely happens here.');
    expect(sentenceDiff(PIECE, moved, [5])).toEqual({ total: 30, changed: 1, outside: 1, unchangedNamed: [5] });
  });
  it('a named sentence that came back as it was is said, with why: the span kept, or the rewrite word for word', () => {
    const after = PIECE.replace(S[16], 'Barge 17 now waits at the lock.');
    const diff = sentenceDiff(PIECE, after, [5, 17]);
    expect(diff).toEqual({ total: 30, changed: 1, outside: 0, unchangedNamed: [5] });
    const targets = fixTargets(PIECE, [5, 17], 'x');
    expect(unchangedWhy(diff.unchangedNamed, targets, [])).toEqual([{ id: 5, why: 'the rewrite left it word for word' }]);
    expect(unchangedWhy(diff.unchangedNamed, targets, [{ id: 1, kind: 'MEANING', lost: ['the figure 2'] }])).toEqual([{ id: 5, why: 'the rewrite would have lost the figure 2' }]);
    // a refusal that loses nothing reads as one reason, never "kept as it was: nothing: it added"
    expect(unchangedWhy(diff.unchangedNamed, targets, [{ id: 1, kind: 'MEANING', lost: ['nothing: it added "8", which neither the sentence nor what you gave carries'] }]))
      .toEqual([{ id: 5, why: 'the rewrite added "8", which neither the sentence nor what you gave carries' }]);
    expect(unchangedWhy(diff.unchangedNamed, targets, [{ id: 1, kind: 'CUT', lost: ['nothing: the writer returned no text for it'] }])).toEqual([{ id: 5, why: 'the writer returned no text for it' }]);
  });
});

describe('what a fix removed stays out of the piece', () => {
  const before = S[4]; const after = 'Lock 5 opens at noon.';
  const fixed = PIECE.replace(before, after);
  const removed = removedStretches([{ before, after }], fixed);
  // Locks 10, 15, 20, 25 and 30 still open "on the old canal at 10 in the morning": only what no other sentence carries was taken out.
  it('the stretch the fix took out is recorded, without the wording the piece still carries', () => {
    expect(removed).toEqual(['Lock 5 on the old canal']);
  });
  it('brought back by a later version, it is found; wording the piece still had is never a reintroduction', () => {
    const back = fixed.replace(after, 'Lock 5 on the old canal opens at 7 in the morning for the barges.');
    expect(reintroducedRuns(back, removed, fixed).map((x) => x.text)).toEqual(['Lock 5 on the old canal']);
    expect(reintroducedRuns(fixed, removed, fixed)).toEqual([]);
  });
  it('a later fix whose writer brings it back is written once more without it: removed phrases reintroduced = 0', async () => {
    let n = 0;
    const client: InferenceClient = { complete: async (r) => { n += 1; return anInferenceResult({ json: { reply: n === 1 ? `<work>${before}</work>` : r.userMessage.includes('do not bring back') ? '<work>Lock 5 opens at one.</work>' : '<work>x</work>' } }); } };
    const r = await fixSpans(client, { spentUsd: 0, capUsd: 1 }, fixed, [5], 'make lock 5 sound older', removed);
    expect(sentencesOf(r.text)[4].text).toBe('Lock 5 opens at one.');
    expect(r.reintroduced).toEqual({ found: ['Lock 5 on the old canal'], rewritten: 1, keptAsItWas: 0 });
    expect(reintroducedRuns(r.text, removed, fixed)).toEqual([]);
  });
  it('one that brings it back twice is spliced and said: what the person asks now is the last word (27 Dec 2026)', async () => {
    // It used to be refused: a person asking for a sentence that reused five words an earlier fix took out got nothing.
    const client: InferenceClient = { complete: async () => anInferenceResult({ json: { reply: `<work>${before}</work>` } }) };
    const r = await fixSpans(client, { spentUsd: 0, capUsd: 1 }, fixed, [5], 'make lock 5 sound older', removed);
    expect(sentencesOf(r.text)[4].text).toBe(before);
    expect(r.reverted).toEqual([]);
    expect(r.reintroduced).toEqual({ found: ['Lock 5 on the old canal'], rewritten: 1, keptAsItWas: 0 });
    expect(r.back).toEqual(['Lock 5 on the old canal']);
    expect(unchangedWhy(sentenceDiff(fixed, r.text, [5]).unchangedNamed, r.targets, r.reverted)).toEqual([]);
  });
  it('wording the person asks back by quoting it is theirs again; an instruction that quotes none of it asks nothing back', () => {
    expect(askedBack('put back "Lock 5 on the old canal opens at seven"', removed, fixed)).toEqual(['Lock 5 on the old canal']);
    expect(askedBack('make lock 5 sound older', removed, fixed)).toEqual([]);
  });
  it('on a run that writes the piece again whole, it is a finding the repair rewrites, held on nothing', () => {
    const v = { standardVersionHash: 'h', requirements: [] } as unknown as StandardVersion;
    const back = fixed.replace(after, before);
    const line = checkDraft('s', v, back, { guardClaims: false, removed: { phrases: removed, previous: fixed } }).checked.find((c) => c.requirementId === 'REMOVED');
    expect([line?.result.verdict, line?.materiality, line?.enforced, line?.result.spans.map((x) => x.text)]).toEqual(['VIOLATED', 'PREFERRED', true, ['Lock 5 on the old canal']]);
    expect(checkDraft('s', v, fixed, { guardClaims: false, removed: { phrases: removed, previous: fixed } }).checked.find((c) => c.requirementId === 'REMOVED')?.result.verdict).toBe('MET');
  });
});

// ── WHAT WAS ASKED OF THIS PIECE BEFORE ─────────────────────────────────────────────────────────────────────────────
// A piece fixed in place a second time: the writer saw only the newest words, so it could undo an earlier ask in new
// wording, and a sentence the person came back to was rewritten without knowing it had been rewritten once already. A
// full rewrite was already told everything said of the piece; a fix in place is now told the same, and, for a passage an
// earlier fix wrote, what it read before, what it read after, and what was asked then.
describe('a fix is told what was asked of the piece before, and what was tried on the passage it writes', () => {
  const earlierAfter = S[4];
  const tried = [{ asked: 'say lock 5 opens later', before: 'Lock 5 opened whenever.', after: earlierAfter }];
  it('the earlier asks and the earlier rewrite of that passage reach the writer; the record names the passage', async () => {
    const seen: InferenceRequest[] = [];
    const r = await fixSpans(writer({ [S[4]]: 'Lock 5 on the old canal opens at noon for the barges.' }, seen), { spentUsd: 0, capUsd: 1 }, PIECE, [5, 9], 'make it shorter', [],
      {}, { asked: 'name no barges', tried });
    const of5 = seen.find((q) => q.userMessage.includes(`THE PASSAGE TO CHANGE\n"""\n${S[4]}`))!;
    const of9 = seen.find((q) => q.userMessage.includes(`THE PASSAGE TO CHANGE\n"""\n${S[8]}`))!;
    for (const q of [of5, of9]) expect(q.userMessage).toContain('name no barges');
    expect(of5.userMessage).toContain('say lock 5 opens later');
    expect(of5.userMessage).toContain('Lock 5 opened whenever.');
    expect(of9.userMessage).not.toContain('say lock 5 opens later');
    expect(r.retried).toEqual([5]);
  });
  it('a first fix is told nothing more, and names no passage', async () => {
    const seen: InferenceRequest[] = [];
    const r = await fixSpans(writer({}, seen), { spentUsd: 0, capUsd: 1 }, PIECE, [5], 'make it shorter', []);
    expect(seen[0].userMessage).not.toContain('before');
    expect(r.retried).toEqual([]);
  });
});

describe('what an earlier fix of the piece wrote, read off the record', () => {
  const fixRec = (id: string, at: string, of: string, instruction: string, spans: { before: string; after: string }[]): InvocationRecord =>
    anInvocation({ invocationId: id, at, fix: { of, from: of, instruction, by: 'model', sentences: [1], diff: { total: 3, changed: 1, outside: 0 }, spans, removed: [], reintroduced: { found: [], rewritten: 0, keptAsItWas: 0 } } });
  it('every span earlier fixes of this piece wrote, oldest first, with what was asked; the earlier words without this one', () => {
    const L: store.StoreLayout = { root: mkdtempSync(join(tmpdir(), 'atelier-earlier-')), skillName: 's' };
    store.putInvocation(L, fixRec('i2', '2026-11-23T10:02:00Z', 'i0', 'second ask', [{ before: 'B.', after: 'B2.' }]));
    store.putInvocation(L, fixRec('i1', '2026-11-23T10:01:00Z', 'i0', 'first ask', [{ before: 'A.', after: 'A2.' }]));
    store.putInvocation(L, fixRec('ix', '2026-11-23T10:03:00Z', 'other', 'not this piece', [{ before: 'X.', after: 'X2.' }]));
    expect(earlierOfPiece(L, 'i0', 'third ask', 'first ask Also: second ask Also: third ask')).toEqual({
      asked: 'first ask Also: second ask',
      tried: [{ asked: 'first ask', before: 'A.', after: 'A2.' }, { asked: 'second ask', before: 'B.', after: 'B2.' }] });
    expect(earlierOfPiece(L, 'none', 'third ask', 'third ask')).toEqual({});
  });
});
