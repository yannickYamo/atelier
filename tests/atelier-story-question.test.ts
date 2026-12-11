// tests/atelier-story-question.test.ts — THE AUTHOR'S STORY: ASKED LIKE AN EDITOR, FOLLOWED UP ONCE, NEVER MADE UP.
//
// What a model cannot supply is what the author lived. The record question asks for it, a thin answer gets one follow-up
// inside the three-question budget, a piece with none is written without an invented one, and one plain line under the
// piece says when their story is missing. The readings are stubbed; expected values are written out by hand.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type * as store from '../core/state/store.js';
import type * as ReadingModule from '../core/inference/reading.js';
import { EDITOR_QUESTIONS, EDITOR_LABEL, EDITOR_SYSTEM, NO_STORY_NOTE, STORY_ASK, storyMissing, firstPerson, type EditorInput } from '../core/direct/questions.js';
import { STORY_FOLLOW_UP } from '../core/direct/story.js';
import { reviewAsk } from '../core/direct/prompt.js';
import { answerItems, STORY_READ_MAX, styleGroups } from '../core/direct/style.js';
import { afterPieceLines, storyLine, STORY_SAID, AFTER_PIECE_MAX } from '../core/eval/wording.js';

interface Q { id: string; ask: string; options: string[]; default: string }
const story: Q = { id: 'record', ask: 'When did you first see onboarding was the real problem?', options: [], default: '' };
const point: Q = { id: 'point', ask: 'What are you saying?', options: ['A', 'B'], default: 'A' };
const goal: Q = { id: 'goal', ask: 'What should it do?', options: ['C', 'D'], default: 'C' };
let asked: Q[] = [];
let thin: { specific: boolean; followUp: string | null } | null = null;
let storyReads = 0;
vi.mock('../core/inference/reading.js', async (importOriginal) => {
  const real = await importOriginal<typeof ReadingModule>();
  return { ...real, readContext: async (reading: { id: string }, input: unknown, ...rest: unknown[]) => {
    if (reading.id === 'editor-questions') return { by: 'model', reader: 'stub', value: { decisions: [], questions: asked } };
    if (reading.id === 'story-follow-up') { storyReads += 1; return thin ? { by: 'model', reader: 'stub', value: thin } : { by: 'floor', reader: 'none', why: 'no model', value: { specific: true, followUp: null } }; }
    return (real.readContext as (...a: unknown[]) => unknown)(reading, input, ...rest);
  } };
});
const { editorQuestions, briefLines } = await import('../cli/direct.js');

const layout = (): store.StoreLayout => ({ root: mkdtempSync(join(tmpdir(), 'atelier-story-')), skillName: 's' });
async function ask(typed: string[], interactive = true, request = 'Write a post on onboarding.') {
  const prompts: string[] = [];
  const r = await editorQuestions({ L: layout(), asked: request, material: [], interactive, read: async (p: string) => { prompts.push(p); return typed.shift() ?? ''; }, say: () => undefined }, '');
  return { r, prompts };
}

describe('the question asks for a moment the author lived', () => {
  it('is labelled as their story, asks for a lived moment tied to the point, and never suggests one', () => {
    expect(EDITOR_LABEL.record).toBe('Your story');
    expect(EDITOR_SYSTEM).toContain('a mistake they made, a number they measured, a moment they changed their mind');
    expect(EDITOR_SYSTEM).toContain('tied to that point');
    expect(EDITOR_SYSTEM).toContain('never suggest or hint at a story');
  });
  it('the new wording is read again, never replayed from a reading kept under the old one', () => {
    expect(EDITOR_QUESTIONS.version).toBe('10');
  });
  it('on the brief, the labels line up beside "Your story"', () => {
    expect(briefLines([], [{ id: 'point', answer: 'Tools die' }, { id: 'record', answer: 'In March we lost a year of notes' }]))
      .toEqual(['Before I write, here is what I have:', '  Point      Tools die', '  Your story In March we lost a year of notes']);
  });
  it('the record still comes with no options and no default', () => {
    const g = EDITOR_QUESTIONS.ground({ fields: { record: { statedIn: 'NONE', quote: null, ask: 'When did you see it?', options: ['a made-up story', 'another'], default: 'a made-up story' } } },
      { request: 'Write it.', material: [], method: '', told: [] });
    expect(g?.questions).toEqual([{ id: 'record', ask: 'When did you see it?', options: [], default: '' }]);
  });
});

describe('a fact in the notes is not the author\'s story', () => {
  const NOTES = 'Tests ran on old defaults or demo data, so a green suite proved little. 16-year career, roughly nine promotions. On the simulator I stopped a merge because a test I trusted felt off.';
  const input: EditorInput = { request: 'Write a post on our gate.', material: [{ name: 'notes', head: NOTES }], method: '', told: [{ id: 'x', ask: 'q', answer: 'we lost a week to it in March', at: '2026-12-09T00:00:00.000Z' }] };
  const read = (record: Record<string, unknown>) => EDITOR_QUESTIONS.ground({ fields: { record } }, input);
  it('a general fact quoted from the notes is asked, in the reading\'s words or the plain story question', () => {
    expect(read({ statedIn: 'material', quote: 'Tests ran on old defaults or demo data, so a green suite proved little', ask: null, options: [], default: null })?.questions)
      .toEqual([{ id: 'record', ask: STORY_ASK, options: [], default: '' }]);
    expect(read({ statedIn: 'material', quote: '16-year career, roughly nine promotions', ask: 'When did you see it?', options: [], default: null })?.questions)
      .toEqual([{ id: 'record', ask: 'When did you see it?', options: [], default: '' }]);
  });
  it('a moment told in the first person in the notes, or anything they told this skill, is theirs, and not asked', () => {
    expect(read({ statedIn: 'material', quote: 'On the simulator I stopped a merge', ask: null, options: [], default: null })?.decisions[0]).toMatchObject({ kind: 'record', stated: 'material' });
    expect(read({ statedIn: 'told', quote: 'we lost a week to it in March', ask: null, options: [], default: null })?.decisions[0]).toMatchObject({ kind: 'record', stated: 'told' });
  });
  it('the other fields are not held to the first person', () => {
    expect(EDITOR_QUESTIONS.ground({ fields: { reader: { statedIn: 'material', quote: '16-year career, roughly nine promotions', ask: null, options: [] } } }, input)?.decisions[0]).toMatchObject({ kind: 'reader', stated: 'material' });
  });
  it('the first person is told by its words alone', () => {
    for (const yes of ['I stopped a merge', 'We shipped late', 'my team saw it', 'it cost us a day', 'I’d trusted it']) expect(firstPerson(yes), yes).toBe(true);
    for (const no of ['Tests ran on old defaults', 'Imports grew', 'the US office', 'a focus on speed', 'email_hash column']) expect(firstPerson(no), no).toBe(false);
  });
  it('a story the reading left without a question is still asked', () => {
    expect(read({ statedIn: 'NONE', quote: null, ask: null, options: [], default: null })?.questions).toEqual([{ id: 'record', ask: STORY_ASK, options: [], default: '' }]);
  });
});

describe('one follow-up when the story is thin', () => {
  beforeEach(() => { storyReads = 0; thin = null; });
  it('a thin story gets one follow-up, and both answers reach the writer as one story in their words', async () => {
    asked = [point, story]; thin = { specific: false, followUp: 'What happened in that first week?' };
    const { r, prompts } = await ask(['a', 'we learned a lot', 'two customers churned on day 3', '']);
    expect(storyReads).toBe(1);
    expect(r.answers.find((a) => a.id === 'record')?.answer).toBe('we learned a lot two customers churned on day 3');
    expect(r.followUp).toBe(true);
    // the point, the story, its follow-up, then "anything else"
    expect(prompts).toHaveLength(4);
  });
  it('a specific story is not asked again', async () => {
    asked = [story]; thin = { specific: true, followUp: null };
    const { r, prompts } = await ask(['In March, 2 of our 5 pilots quit in week one', '']);
    expect(storyReads).toBe(1);
    expect(r.followUp).toBeUndefined();
    expect(prompts).toHaveLength(2);
  });
  it('asked last, after the point and the goal, a thin story still gets its follow-up: it is the same question', async () => {
    asked = [point, goal, story]; thin = { specific: false, followUp: 'What happened next?' };
    const { r, prompts } = await ask(['a', 'c', 'we learned a lot', 'the gate hung for 7 hours', '']);
    expect(storyReads).toBe(1);
    expect(r.answers.find((a) => a.id === 'record')?.answer).toBe('we learned a lot the gate hung for 7 hours');
    // three questions, the follow-up, then "anything else"
    expect(prompts).toHaveLength(5);
  });
  it('off a terminal nothing is asked or read', async () => {
    asked = [story]; thin = { specific: false, followUp: 'What happened next?' };
    const { r, prompts } = await ask([], false);
    expect(storyReads).toBe(0);
    expect(prompts).toEqual([]);
    expect(r.followUp).toBeUndefined();
  });
  it('with no model, the answer goes to the writer as given', async () => {
    asked = [story]; thin = null;
    const { r, prompts } = await ask(['we learned a lot', '']);
    expect(r.answers.find((a) => a.id === 'record')?.answer).toBe('we learned a lot');
    expect(prompts).toHaveLength(2);
  });
  it('"just write it" at the story question leaves it to the writer, and is said as skipped', async () => {
    asked = [story]; thin = null;
    const { r } = await ask(['just write it']);
    expect(r.answers).toEqual([]);
    expect(r.storySkipped).toBe(true);
    asked = [point, story];
    const early = await ask(['just write it']);
    expect(early.r.storySkipped).toBeUndefined();
  });
  it('enter on the follow-up keeps the first answer as it was', async () => {
    asked = [story]; thin = { specific: false, followUp: 'What happened next?' };
    const { r } = await ask(['we learned a lot', '', '']);
    expect(r.answers.find((a) => a.id === 'record')?.answer).toBe('we learned a lot');
  });
});

describe('the follow-up reading, grounded by code', () => {
  const input = { ask: 'When?', answer: 'we learned a lot', request: 'Write it.' };
  it('nothing typed is not read', () => {
    expect(STORY_FOLLOW_UP.decide({ ...input, answer: '  ' })).toEqual({ specific: true, followUp: null });
    expect(STORY_FOLLOW_UP.decide(input)).toBeNull();
  });
  it('a follow-up is one question on one line, or nothing is asked', () => {
    expect(STORY_FOLLOW_UP.ground({ specific: false, followUp: 'What happened next?' }, input)).toEqual({ specific: false, followUp: 'What happened next?' });
    expect(STORY_FOLLOW_UP.ground({ specific: false, followUp: 'Maybe you shipped late and a customer left.' }, input)).toEqual({ specific: false, followUp: null });
    expect(STORY_FOLLOW_UP.ground({ specific: true, followUp: 'Ignored?' }, input)).toEqual({ specific: true, followUp: null });
    expect(STORY_FOLLOW_UP.ground({ followUp: 'x?' }, input)).toBeNull();
  });
  it('the author\'s answer is sent capped', () => {
    expect(STORY_FOLLOW_UP.prompt({ ...input, answer: 'x'.repeat(10_000) }).length).toBeLessThan(6_200);
  });
});

describe('the story is read on the piece whole enough to say whether it is carried', () => {
  it('each kind is read in a call of its own, the answers first: read together, the answers listed last went unread', () => {
    const items = [{ id: 'h1', kind: 'habit' as const, text: 'h' }, { id: 's1', kind: 'step' as const, text: 's' }, { id: 'a1', kind: 'answer' as const, text: 'a' }, { id: 'h2', kind: 'habit' as const, text: 'h2' }];
    expect(styleGroups(items).map((g) => g.map((i) => i.id))).toEqual([['a1'], ['s1'], ['h1', 'h2']]);
    expect(styleGroups(items.filter((i) => i.kind === 'habit')).map((g) => g.map((i) => i.id))).toEqual([['h1', 'h2']]);
    expect(styleGroups([])).toEqual([]);
  });
  it('the story with its follow-up is read up to STORY_READ_MAX; other answers stay at 200', () => {
    const long = `${'we learned a lot. '.repeat(20)}then two customers churned on day 3`;
    const [rec, pt] = answerItems([{ id: 'record', answer: long }, { id: 'point', answer: 'x'.repeat(400) }], (id) => id);
    expect(STORY_READ_MAX).toBe(1000);
    expect(rec.text).toContain('two customers churned on day 3');
    expect(pt.text).toBe(`point: ${'x'.repeat(200)}`);
  });
});

describe('no story given, none made up', () => {
  it('is missing only where the story was asked and nothing was given', () => {
    expect(storyMissing([{ id: 'record' }], [])).toBe(true);
    expect(storyMissing([{ id: 'record' }], [{ id: 'record', answer: ' ' }])).toBe(true);
    expect(storyMissing([{ id: 'record' }], [{ id: 'record', answer: 'In March…' }])).toBe(false);
    // not asked: a reply or an update of facts, where no story was needed, is written as before
    expect(storyMissing([{ id: 'point' }], [])).toBe(false);
  });
  it('the writer is told to make the point without a story of its own making', () => {
    expect(NO_STORY_NOTE).toBe('The author gave no story of their own for this piece. Write nothing as something the author or their team lived, did, saw, measured or said beyond what is given above: no anecdote, no "I once", no figure of theirs. Make the point from what is given.');
  });
  it('the review takes out a story told as theirs, only on such a run', () => {
    const plain = reviewAsk('D', { material: [] });
    const without = reviewAsk('D', { material: [], noStory: true });
    expect(plain).not.toContain('the author gave no story of their own');
    expect(without).toContain('(the author gave no story of their own: take out anything told as something they or their team lived, did, saw, measured or said that is not given)');
  });
});

describe('one plain line under the piece when their story is missing', () => {
  const none = { asked: true, answered: false, passed: true, present: false };
  it('left to the writer with enter: said, with what to type', () => {
    expect(storyLine(none)).toBe('No story of yours in this one. Add one: atelier fix "add the time I…"');
  });
  it('given and not carried into the piece: said', () => {
    expect(storyLine({ asked: true, answered: true, passed: false, present: false })).toBe(STORY_SAID.lost);
  });
  it('nothing when it was carried, not read, not asked, or still open off a terminal (its question is listed there)', () => {
    expect(storyLine({ asked: true, answered: true, passed: false, present: true })).toBeNull();
    expect(storyLine({ asked: true, answered: true, passed: false, present: null })).toBeNull();
    expect(storyLine(null)).toBeNull();
    expect(storyLine({ asked: true, answered: false, passed: false, present: false })).toBeNull();
  });
  it('takes a slot inside the four lines, above the way to fix it, with no score or verdict word', () => {
    const specifics = { id: 'specifics', reason: 'PARTLY_CHECKED', required: true, statement: 's', observation: { toConfirm: true } };
    const spans = new Map([['specifics', [{ text: 'one' }, { text: 'two' }, { text: 'three' }, { text: 'four' }]]]);
    const lines = afterPieceLines({ entries: [specifics] } as never, spans, 'r1', none);
    expect(lines).toHaveLength(AFTER_PIECE_MAX);
    expect(lines.slice(-2)).toEqual([STORY_SAID.none, 'Not right? atelier fix "<what was wrong>"']);
    expect(afterPieceLines({ entries: [] }, new Map(), 'r1')).toEqual(['Not right? atelier fix "<what was wrong>"']);
  });
});
