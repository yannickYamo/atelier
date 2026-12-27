// tests/atelier-shown-not-discarded.test.ts — WHAT A READER SAW IS SHOWN, NEVER THROWN AWAY (27 Dec 2026).
//
// The reading of a piece against the notes answers three lists. The third, what it hesitated over, was discarded by code.
// On a field piece everything its editor then caught by hand was in that list: "faster" in the notes told as "cheaper", a
// forecast the notes never made, the wrong subject. And a fix delivered its sentences without this reading at all.
// Named before the change: sentences the reader named that the person is shown = all that ground; sentences changed for
// being in the third list = 0. Expected values written out by hand.
import { describe, it, expect } from 'vitest';
import { STRENGTH_READ } from '../core/direct/strength.js';
import { toCheckLine, addedLines } from '../core/eval/wording.js';
import { besideAnchor, FIX_SCOPE } from '../core/loop/surgical-fix.js';

const NOTES = 'Claude Science aims to make biology an order of magnitude faster. The role draws on all my work so far.';
const CHEAPER = 'If we make discovery ten times cheaper, the bar has to stay where it is.';
const LABS = 'Science is moving toward labs where AI proposes and runs its own experiments.';
const PIECE = `Science runs on evidence. ${CHEAPER} ${LABS}`;
const one = (sentence: string, says: string, given: string) => ({ sentence, says, given, how: 'x' });

describe('the third list is kept, grounded like a finding', () => {
  const raw = { found: [], notGiven: [], unsure: [one(CHEAPER, 'ten times cheaper', 'an order of magnitude faster'), one(LABS, 'Science is moving toward labs', ''),
    one('A sentence that is not in the piece at all.', 'not in the piece', ''), one(CHEAPER, 'ten times cheaper', 'an order of magnitude faster'),
    one(LABS.replace('Science', 'Research'), 'Research is moving', ''), one('Science runs on evidence.', 'runs on evidence', 'words the notes never say')] };
  const r = STRENGTH_READ.ground(raw, { piece: PIECE, given: NOTES });
  it('two of six ground: in the piece, quoting the notes or nothing, each once', () => {
    expect(r?.found).toEqual([]);
    expect(r?.unsure).toEqual([{ sentence: CHEAPER, says: 'ten times cheaper', given: 'an order of magnitude faster' }, { sentence: LABS, says: 'Science is moving toward labs', given: '' }]);
  });
  it('a sentence already found is not also listed to check', () => {
    const both = STRENGTH_READ.ground({ found: [one(CHEAPER, 'ten times cheaper', 'an order of magnitude faster')], notGiven: [], unsure: [one(CHEAPER, 'ten times cheaper', 'an order of magnitude faster')] }, { piece: PIECE, given: NOTES });
    expect(both?.found).toHaveLength(1);
    expect(both?.unsure).toBeUndefined();
  });
  it('an answer with no third list reads as before', () => {
    expect(STRENGTH_READ.ground({ found: [], notGiven: [] }, { piece: PIECE, given: NOTES })).toEqual({ found: [] });
  });
  it('the reader is still told no one reads that list (what keeps the first two strict), and the version moved', () => {
    expect(STRENGTH_READ.system).toContain('goes under "unsure", which no one reads.');
    expect(STRENGTH_READ.version).toBe('9');
  });
});

describe('said under the piece, beside what was given', () => {
  it('with the notes\' words, or as not in them', () => {
    expect(toCheckLine({ sentence: CHEAPER, given: 'an order of magnitude faster' })).toBe(`To check: "${CHEAPER}" (you gave: "an order of magnitude faster")`);
    expect(toCheckLine({ sentence: LABS })).toBe(`To check: "${LABS}" (not in what you gave)`);
  });
  it('a finding keeps its own words; one to check has the other line', () => {
    expect(addedLines({ asked: false, answered: false, passed: false, present: null, added: [{ sentence: 'It always works.' }, { sentence: LABS, check: true }] }))
      .toEqual(['Said more than you told me: "It always works."', `To check: "${LABS}" (not in what you gave)`]);
  });
});

describe('an addition asked for as a paragraph of its own is placed as one', () => {
  it('by hand', () => {
    expect(besideAnchor('The mill opens at six.', 'Then the ferry.', 1, true)).toEqual({ text: 'The mill opens at six.\n\nThen the ferry.', added: 'Then the ferry.' });
    expect(besideAnchor('The mill opens at six.', 'Dawn first.', 0, true)?.text).toBe('Dawn first.\n\nThe mill opens at six.');
    expect(besideAnchor('The mill opens at six.', 'Then the ferry.', 1)?.text).toBe('The mill opens at six. Then the ferry.');
  });
  it('the reading says so, and code carries it only on an addition', () => {
    const input = { instruction: 'add a closing paragraph', sentences: ['A.', 'B.'] };
    expect(FIX_SCOPE.ground({ sentences: [], after: 2, ownParagraph: true, whole: false }, input)).toEqual({ kind: 'SPANS', ids: [2], after: 2, ownParagraph: true });
    expect(FIX_SCOPE.ground({ sentences: [1], after: null, ownParagraph: true, whole: false }, input)).toEqual({ kind: 'SPANS', ids: [1] });
    expect(FIX_SCOPE.version).toBe('5');
  });
});
