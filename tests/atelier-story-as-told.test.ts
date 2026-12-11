// tests/atelier-story-as-told.test.ts — THE AUTHOR'S STORY, AS THEY TOLD IT.
//
// Given a story, the writer dressed it with what the author never said (10 of 11 pieces, 9 Dec). The writer and the review
// are told to add nothing to what happened, and where the author gave their story the piece is read against all they
// gave: each sentence that says more is listed under the piece. Expected values are written out by hand.
import { describe, it, expect } from 'vitest';
import { STORY_AS_TOLD_NOTE, storyGiven } from '../core/direct/questions.js';
import { reviewAsk } from '../core/direct/prompt.js';
import { STRENGTH_READ } from '../core/direct/strength.js';
import { afterPieceLines, addedLines, STORY_SAID, AFTER_PIECE_MAX } from '../core/eval/wording.js';

describe('the story as told: the writer and the review', () => {
  it('only where the author gave their story', () => {
    expect(storyGiven([{ id: 'record', answer: 'It took three sprints.' }])).toBe(true);
    expect(storyGiven([{ id: 'record', answer: '  ' }, { id: 'point', answer: 'x' }])).toBe(false);
    expect(storyGiven([])).toBe(false);
  });
  it('the writer may place and tell it, and add nothing to what happened', () => {
    expect(STORY_AS_TOLD_NOTE).toContain('Choose where it goes and how it is told, but add nothing to it they did not say: no event, person, number, result, reaction, feeling or habit of theirs beyond their words.');
    // and any sentence about their own past, anywhere in the piece, with somewhere else to go
    expect(STORY_AS_TOLD_NOTE).toContain('what they or their team did, saw, heard, thought, felt, used to do or have often seen is written only where their story, their draft, their notes or the task says it.');
    expect(STORY_AS_TOLD_NOTE).toContain('write it as the general case or as the reader\'s ("you"), never as something the author lived.');
  });
  it('the review takes out what was added to it, only on such a run', () => {
    const clause = 'any other sentence saying what the author or their team did, saw, heard, thought, felt, used to do or have often seen that is not given is put as the general case or as the reader\'s, or taken out)';
    expect(reviewAsk('D', { material: [], storyGiven: true })).toContain(clause);
    expect(reviewAsk('D', { material: [] })).not.toContain(clause);
  });
});

describe('said more than you told me, under the piece', () => {
  const story = { asked: true, answered: true, passed: false, present: true, added: [{ sentence: 'Every one of my promotions followed this pattern.' }, { sentence: 'We did this for three sprints before anyone said out loud what was wrong.' }] };
  it('each sentence quoted, one line each, before the names and figures, inside the four lines', () => {
    expect(addedLines(story)).toEqual([`${STORY_SAID.added}"Every one of my promotions followed this pattern."`, `${STORY_SAID.added}"We did this for three sprints before anyone said out loud what was wrong."`]);
    const specifics = { id: 'specifics', reason: 'PARTLY_CHECKED', required: true, statement: 's', observation: { toConfirm: true } };
    const lines = afterPieceLines({ entries: [specifics] } as never, new Map([['specifics', [{ text: 'one' }, { text: 'two' }]]]), 'r1', story);
    expect(lines).toHaveLength(AFTER_PIECE_MAX);
    expect(lines[0]).toBe(`${STORY_SAID.added}"Every one of my promotions followed this pattern."`);
    expect(lines[AFTER_PIECE_MAX - 1]).toBe('Not right? atelier fix "<what was wrong>"');
  });
  it('a long sentence is cut, and nothing is said where nothing was added or nothing was read', () => {
    expect(addedLines({ ...story, added: [{ sentence: 'x'.repeat(200) }] })[0]).toBe(`${STORY_SAID.added}"${'x'.repeat(117)}…"`);
    expect(addedLines({ ...story, added: [] })).toEqual([]);
    expect(addedLines(null)).toEqual([]);
  });
});

describe('the reading of what the piece says beyond what was given: listed only in both sides\' own words', () => {
  const input = { piece: 'It catches every invention a model makes. A piece takes about 3 minutes.', given: 'In testing, it caught 46 of 46 planted inventions. A piece takes about 3 minutes.' };
  const F = (o: Record<string, unknown>) => ({ sentence: 'It catches every invention a model makes.', says: 'every invention', given: 'it caught 46 of 46 planted inventions', how: 'a test result said as general', ...o });
  it('kept when the sentence is the piece\'s, the stronger words are in it, and the notes\' words are the notes\'; once', () => {
    expect(STRENGTH_READ.ground({ found: [F({}), F({})] }, input)?.found).toEqual([{ sentence: 'It catches every invention a model makes.', says: 'every invention', given: 'it caught 46 of 46 planted inventions' }]);
  });
  it('dropped when any side is not found where it must be; what the reader hesitated over is never read', () => {
    for (const o of [{ sentence: 'It catches all inventions.' }, { says: 'each invention' }, { given: 'it catches most inventions' }]) expect(STRENGTH_READ.ground({ found: [F(o)] }, input)?.found).toEqual([]);
    expect(STRENGTH_READ.ground({ found: [], notGiven: [], unsure: [F({})] }, input)?.found).toEqual([]);
  });
  it('a reason or an event the notes never gave is listed with nothing quoted from them; one the notes hold word for word is not', () => {
    const piece = `${input.piece} I rebuilt the loop after a customer complained.`; const given = `${input.given} We shipped after a long beta.`;
    const N = (says: string, sentence = 'I rebuilt the loop after a customer complained.') => ({ sentence, says, given: 'anything the reader put here', how: 'made up' });
    expect(STRENGTH_READ.ground({ found: [], notGiven: [N('after a customer complained')] }, { piece, given })?.found).toEqual([{ sentence: 'I rebuilt the loop after a customer complained.', says: 'after a customer complained', given: '' }]);
    expect(STRENGTH_READ.ground({ found: [], notGiven: [N('after a long beta', 'We shipped after a long beta.')] }, { piece: `${piece} We shipped after a long beta.`, given })?.found).toEqual([]);
    expect(STRENGTH_READ.ground({ found: [], notGiven: [N('rebuilt')] }, { piece, given })?.found).toEqual([]);
  });
  it('nothing given, or nothing written: no call; no model: nothing listed', () => {
    expect(STRENGTH_READ.decide({ piece: 'A piece.', given: ' ' })).toEqual({ found: [] });
    expect(STRENGTH_READ.decide(input)).toBeNull();
    expect(STRENGTH_READ.floor(input)).toEqual({ found: [] });
  });
});
