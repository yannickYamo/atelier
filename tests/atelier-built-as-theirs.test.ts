// tests/atelier-built-as-theirs.test.ts — THE PIECES DECIDE HOW THE NEW PIECE IS BUILT; THE PERSON'S WORDS ARRIVE WHOLE.
//
// A study of 11 Dec: told the pieces were "for voice", with the task and a supplied draft given the structure, the
// writer's own habits came back (more headings and more short sentences than the author's) and the lead on voice was
// lost. The story a person stated reached the writer cut at 160 characters. A length beside another count was dropped,
// and a review that landed further from the length was thrown away. Expected values are written out by hand.
import { describe, it, expect } from 'vitest';
import { piecesBlock, taskBlock, lengthAsk } from '../core/direct/prompt.js';
import { catalogueOf, buildOf, buildGapNote } from '../core/direct/pieces.js';
import { INTENT_HEAD, EDITOR_QUESTIONS, STATED_MAX } from '../core/direct/questions.js';
import { PIECE_ROUTE } from '../core/direct/route.js';
import { directLength, sourceDraftOf } from '../cli/direct.js';

describe('what the writer is told the pieces are for', () => {
  const pieces = catalogueOf([{ text: '# One\n\nBody one.', request: null }, { text: '# Two\n\nBody two.', request: null }]);
  it('the pieces are how the new piece is written, never "for voice" only', () => {
    const s = piecesBlock(pieces, true);
    expect(s).toContain('They are written the way the new piece should be written: how they open, how they argue and move, how they close, their words and their pace.');
    expect(s).toContain('Where they differ in how they are built, follow the first.');
    // their comparisons are pointed at, never counted: as often as they do, new ones, never theirs
    expect(s).toContain('with a comparison of their own making, do the same where this piece has one, as often as they do and no more: a new comparison');
    expect(s).not.toMatch(/comparisons? (a|per|every) (piece|thousand|section)/);
    const all = `${s}\n${taskBlock({ material: [], task: 't', draft: 'A draft.', intent: INTENT_HEAD })}`;
    for (const gone of ['for voice', 'keep the source draft', 'keep the structure of a supplied draft', 'Study their words']) expect(all).not.toContain(gone);
  });
  it('the answers decide what the piece says, never how it is built', () => {
    expect(INTENT_HEAD).toContain('These decide what the piece says, never how it is built: its shape, structure, rhythm, paragraph length, opening and close come from the author\'s pieces above');
  });
  it('a draft decides what is argued and in what order; the pieces decide how it is written', () => {
    const t = taskBlock({ material: [], task: 't', draft: 'A draft.' });
    expect(t).toContain('It decides what the piece argues and in what order');
    expect(t).toContain('The author\'s pieces above decide how it is written: how it opens and closes, its paragraphs and sentences, whether it carries headings at all, its words and its pace.');
    expect(t).toContain('<source-draft>\nA draft.\n</source-draft>');
  });
});

describe('the person\'s words reach the writer whole', () => {
  const story = 'In March my team spent a full hour arguing whether a migration was 5 or 8 points. It took three sprints. We switched to counting finished items per week, and our forecast for the next quarter was off by one week instead of six.';
  it('a stated story of 227 characters is kept to its last word', () => {
    expect(story.length).toBe(227);
    const input = { request: `Write the post. Include my own story: ${story}`, kind: '', material: [], method: '', told: [] };
    const out = EDITOR_QUESTIONS.ground({ fields: { record: { statedIn: 'request', quote: story, ask: null, options: [] } } }, input);
    expect(out?.decisions[0]).toMatchObject({ kind: 'record', stated: 'request', quote: story });
    expect(STATED_MAX).toBe(2000);
  });
});

describe('the length the person stated', () => {
  it('quoted by the reading, it stands beside another count in their story', () => {
    const asked = 'Keep it around 700 words. Include my own story: Last year I signed off a 14-page spec for bulk export.';
    // read from the whole request, two counts and neither is held; the reading's quote settles which
    expect(directLength(asked, undefined).lengthTarget).toBeNull();
    const d = directLength(asked, 'around 700 words');
    expect(d.lengthTarget?.target).toBe(700);
    expect(d.lengthInstruction).toBe('Keep the finished piece between 630 and 770 words.');
  });
  it('a length stated only in a brief in the material is kept; a quote found nowhere is not', () => {
    const x = { request: 'Write the post from my brief.', material: 'Brief: for platform teams, around 700 words, plain.', pieces: catalogueOf([{ text: '# A\n\nBody.', request: null }, { text: '# B\n\nBody.', request: null }]) };
    const raw = (length: string) => ({ asks_for: 'a post', pieces: ['p1'], length, keep_wording: null });
    expect(PIECE_ROUTE.ground(raw('around 700 words'), x)?.length).toBe('around 700 words');
    expect(PIECE_ROUTE.ground(raw('about 900 words'), x)?.length).toBeUndefined();
  });
  it('one correction asks for the length and nothing else', () => {
    const ask = lengthAsk('# T\n\nBody.', 812, 'Keep the finished piece between 630 and 770 words.');
    expect(ask).toContain('It is 812 words. Keep the finished piece between 630 and 770 words.');
    expect(ask).toContain('Change nothing else: its voice, its order, its facts and the author\'s own account stay as they are.');
  });
});

describe('which supplied text a run revises: read, never matched on the request\'s words', () => {
  const draft = { name: 'draft', text: 'A draft.' }; const notes = { name: 'notes', text: 'Notes.' };
  it('a file named draft is revised unless the reading says feedback or a fresh piece', () => {
    expect(sourceDraftOf([draft, notes] as never, undefined)).toBe(draft);
    expect(sourceDraftOf([draft, notes] as never, 'revise')).toBe(draft);
    expect(sourceDraftOf([draft] as never, 'feedback')).toBeUndefined();
    expect(sourceDraftOf([draft] as never, 'fresh')).toBeUndefined();
  });
  it('a single unnamed file is revised only where the reading says so', () => {
    expect(sourceDraftOf([notes] as never, 'revise')).toBe(notes);
    expect(sourceDraftOf([notes] as never, undefined)).toBeUndefined();
    expect(sourceDraftOf([notes, { name: 'more', text: 'x' }] as never, 'revise')).toBeUndefined();
  });
  it('the reading\'s word is kept only when it is one of the three', () => {
    const x = { request: 'Tighten this.', material: 'A draft.', pieces: catalogueOf([{ text: '# A\n\nBody.', request: null }, { text: '# B\n\nBody.', request: null }]) };
    const raw = (draft_use: unknown) => ({ asks_for: 'a post', pieces: ['p1'], length: null, keep_wording: null, draft_use });
    expect(PIECE_ROUTE.ground(raw('revise'), x)?.draftUse).toBe('revise');
    expect(PIECE_ROUTE.ground(raw('rewrite it'), x)?.draftUse).toBeUndefined();
    expect(PIECE_ROUTE.ground(raw(null), x)?.draftUse).toBeUndefined();
  });
});

describe('how the draft is built, counted against the author\'s own pieces', () => {
  const long = 'This is a sentence that runs on for a good many words before it stops.';
  const theirs = buildOf([`# Title\n\n${Array(20).fill(long).join(' ')}\n\n${Array(20).fill(long).join(' ')}`]);
  it('counts headings under the title, words and short sentences', () => {
    const b = buildOf(['# Title\n\n## Part one\n\nShort one. Tiny. This is a sentence that runs on for a good many words before it stops.']);
    expect(b).toEqual({ words: 18, headings: 1, sentences: 3, short: 2, long: 0, shortTop: 0, longTop: 0 });
    expect(theirs).toMatchObject({ headings: 0, sentences: 40, short: 0 });
  });
  it('says both counts where the draft has headings and short sentences the author does not', () => {
    const para = `${Array(6).fill(long).join(' ')} Not this. Not that. Just this.`;
    const note = buildGapNote(buildOf([`# Title\n\n## One\n\n${para}\n\n## Two\n\n${para}`]), theirs);
    expect(note).toContain('The draft carries 2 headings under its title; the author\'s pieces above carry none.');
    expect(note).toContain('6 of the draft\'s 18 sentences are 6 words or fewer (33%); in the author\'s pieces above it is 0%.');
    // the other end is the brake: joining short sentences keeps the long ones inside the author's range
    expect(note).toContain('keeping sentences of 30 words or more at or under 4%.');
  });
  it('says the long end too, with the short end as its brake', () => {
    const run = 'This sentence goes on and on, through one clause and then another, and then a third one, and it still keeps going for a good while longer here before it finally stops.';
    const note = buildGapNote(buildOf([`# Title\n\n${Array(6).fill(run).join(' ')} ${Array(10).fill(long).join(' ')}`]), theirs);
    expect(note).toContain('6 of the draft\'s 16 sentences are 30 words or more (38%); in the author\'s pieces above it is 0%. Split those where the author would');
    expect(note).toContain('keeping sentences of 6 words or fewer at or under 4%.');
  });
  it('a draft out at both ends is told both, and neither is the other\'s brake', () => {
    const run = 'This sentence goes on and on, through one clause and then another, and then a third one, and it still keeps going for a good while longer here before it finally stops.';
    const note = buildGapNote(buildOf([`# Title\n\n${Array(5).fill(run).join(' ')} Not this. Not that. Just this. Or this. Then that. ${Array(5).fill(long).join(' ')}`]), theirs);
    expect(note).toContain('5 of the draft\'s 15 sentences are 6 words or fewer');
    expect(note).toContain('5 of the draft\'s 15 sentences are 30 words or more');
    expect(note).not.toContain('keeping sentences');
  });
  it('the author\'s share and the most in one of their pieces are said as what they wrote', () => {
    const punchy = `${Array(8).fill(long).join(' ')} Not this. Not that. Just this. ${long}`;
    const theirsVaried = buildOf([`# A\n\n${Array(20).fill(long).join(' ')}`, `# B\n\n${punchy}`]);
    const note = buildGapNote(buildOf([`# T\n\n${Array(4).fill(long).join(' ')} ${Array(8).fill('Not this.').join(' ')} ${Array(4).fill(long).join(' ')}`]), theirsVaried);
    expect(note).toContain('in the author\'s pieces above it is 9%, and 25% in the one with the most.');
  });
  it('a share inside what one of the author\'s own pieces carries is theirs, and nothing is said', () => {
    const punchy = `${Array(8).fill(long).join(' ')} Not this. Not that. Just this. ${Array(1).fill(long).join(' ')}`;
    const theirsVaried = buildOf([`# A\n\n${Array(20).fill(long).join(' ')}`, `# B\n\n${punchy}`]);
    expect(theirsVaried.shortTop).toBeCloseTo(3 / 12);
    expect(buildGapNote(buildOf([`# Title\n\n${punchy}`]), theirsVaried)).toBe('');
  });
  it('says nothing where the draft is built as theirs, or where there is too little to count', () => {
    expect(buildGapNote(buildOf([`# Title\n\n${Array(12).fill(long).join(' ')}`]), theirs)).toBe('');
    expect(buildGapNote(buildOf(['# T\n\n## H\n\nTiny. Tiny. Tiny.']), theirs)).toBe('');
  });
});
