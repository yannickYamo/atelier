// atelier/core/direct/style.ts — HOW THE AUTHOR WRITES, READ ON THE PIECE: THEIR HABITS AND THE STEPS NO CHECK READS.
//
// The build reads how the author sounds from their own pieces (core/compiler/persona.ts): each habit quoted from them, with
// how often they do it. Served to the writer as rules, those habits buried the voice, so the direct writer stopped serving
// them; and nothing read them again. The method's steps that no check can count (an ending on an idea, a reason for every
// feature) were "yours to judge" on every run. This reading gives both a reader, after the draft and never before it:
// for each habit the author shows always or often, and each step of theirs no check reads, is it held in this piece?
//
// WHAT IT DOES. It is never shown to the writer. On a plain run it is read on the delivered piece and said beside it, and
// on the record: report only. With `--style-review`, it is read on the first draft instead, and only what the draft does
// not hold reaches the one self-review, each habit with the author's own sentence: the arm a study compares with the run
// without it, before it is ever the default.
//
// THE DRAFT READ AGAINST THE PIECES. With `--style-review` the first draft is also read, in a call of its own, by a model
// other than the writer's, shown the author's pieces whole: which sentences would the author not have written that way?
// The writer's own self-review does not see its own habits, and a description of the author does not tell them from the
// author's (on six unseen posts of the authors and six drafts, a profile flagged both alike; the pieces, read by another
// model, flagged 7% of the authors' sentences and 21% of the drafts'). Only those sentences are rewritten by the review.
//
// GROUNDED BY CODE. "Held" stands only with a quote copied from the piece, found in it; a "held" with no such quote is
// not read, never held. A habit the build read with no quote of the author's is never asked.

import type { Reading } from '../inference/reading.js';
import { PIECE_READ_MAX } from './strength.js';

/** One thing read on the piece: an author's habit, or a step of their method no check reads. */
export interface StyleItem {
  readonly id: string;
  readonly kind: 'habit' | 'step' | 'answer';
  /** the habit as the build described it, the step in the author's words, or what the author settled before the draft */
  readonly text: string;
  /** the author's own sentence that shows the habit (habits only) */
  readonly theirs?: string;
}
/** `pieces`: the author's pieces, whole; given, the reading also names the sentences of the piece the author would not have written that way. */
export interface StyleInput { readonly items: readonly StyleItem[]; readonly piece: string; readonly pieces?: string; readonly request?: string }
/** What was read of one item: held with the piece's own words, not held, or not read (no grounded answer). */
export interface StyleFound { readonly id: string; readonly held: boolean | null; readonly quote?: string }
/** A sentence of the piece making a move of voice or form the author's pieces do not make, with the move named. */
export interface StyleDrift { readonly sentence: string; readonly move: string }
export interface StyleReading { readonly found: readonly StyleFound[]; readonly drift?: readonly StyleDrift[] }
/** The most such sentences one reading returns. */
export const DRIFT_MAX = 12;

/** The most items one reading is asked: the habits first, then the steps (the author's answers come on top). */
export const STYLE_ITEMS_MAX = 16;
/** The most of the author's answers before the draft read on the piece: an editor asks at most three, and answers kept from earlier runs of the same request come with them. */
export const STYLE_ANSWERS_MAX = 5;
/** Of those, the most the habits take, so a long persona never crowds out the author's own steps. */
export const STYLE_HABITS_MAX = 10;

export const STYLE_SYSTEM = `You read one piece of writing against how its author writes. You are given the author's habits, each with a sentence of theirs that shows it, steps of the author's method, and what the author settled for this piece before it was written. For each one, say whether the piece holds it.

- held: true when the piece does it, false when it does not.
- quote: for held true, a short passage copied exactly from the piece that shows it; for held false, null.

Judge the piece as the author would. A habit is held when the piece does the same kind of thing, on its own subject; it is not held when the piece never does it, or does the opposite. Do not judge anything else.`;

const ONE = { type: 'object', properties: { id: { type: 'string' }, held: { type: 'boolean' }, quote: { type: ['string', 'null'] } }, required: ['id', 'held', 'quote'], additionalProperties: false };
const DRIFT = { type: 'object', properties: { sentence: { type: 'string' }, move: { type: 'string' } }, required: ['sentence', 'move'], additionalProperties: false };
export const STYLE_SCHEMA: Record<string, unknown> = { type: 'object', properties: { items: { type: 'array', items: ONE }, drift: { type: 'array', items: DRIFT } }, required: ['items'], additionalProperties: false };
const DRIFT_ASK = 'Under "drift", list each sentence of the piece that the author of these pieces would not have written that way, writing what was asked: a move of voice or form their pieces do not make, or make only in another situation. What the request asks for (a kind of piece, a length, a format) is never such a move. The sentence copied exactly, and the move in a few words. Do not judge content, accuracy or subject. An empty list where there is none.';

const flat = (s: string): string => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

export const STYLE_READ: Reading<StyleInput, StyleReading> = {
  id: 'style-read', version: '2',
  system: STYLE_SYSTEM, schema: STYLE_SCHEMA,
  toolName: 'emit_style_read', toolDescription: 'For each of the author\'s habits and steps: whether the piece holds it, with the piece\'s own words.',
  maxTokens: 3000, estimateUsd: 0.02,
  prompt(input) {
    const habits = input.items.filter((i) => i.kind === 'habit');
    const steps = input.items.filter((i) => i.kind === 'step');
    const answers = input.items.filter((i) => i.kind === 'answer');
    return [habits.length ? `The author's habits:\n${habits.map((h) => `- [${h.id}] ${h.text}${h.theirs ? ` (theirs: "${h.theirs}")` : ''}`).join('\n')}` : '',
      steps.length ? `Steps of the author's method:\n${steps.map((s) => `- [${s.id}] ${s.text}`).join('\n')}` : '',
      answers.length ? `What the author settled for this piece before it was written (held when the piece carries it out):\n${answers.map((a) => `- [${a.id}] ${a.text}`).join('\n')}` : '',
      input.pieces?.trim() ? `The author's pieces, whole:\n${input.pieces}\n\n${input.request?.trim() ? `What was asked of the piece:\n<request>${input.request.trim().slice(0, 4000)}</request>\n\n` : ''}${DRIFT_ASK}` : '',
      `The piece:\n<piece>\n${input.piece.slice(0, PIECE_READ_MAX)}\n</piece>`].filter(Boolean).join('\n\n');
  },
  // nothing to read, or nothing to read it on: no call
  decide(input) { return (input.items.length || input.pieces?.trim()) && input.piece.trim() ? null : { found: [] }; },
  ground(raw, input) {
    const r = raw as { items?: unknown } | null;
    if (!r || !Array.isArray(r.items)) return null;
    const ids = new Set(input.items.map((i) => i.id)); const piece = flat(input.piece);
    const by = new Map<string, StyleFound>();
    for (const x of r.items as Record<string, unknown>[]) {
      const id = typeof x.id === 'string' ? x.id : '';
      if (!ids.has(id) || by.has(id) || typeof x.held !== 'boolean') continue;
      const quote = typeof x.quote === 'string' ? x.quote.trim() : '';
      if (!x.held) { by.set(id, { id, held: false }); continue; }
      // held only with the piece's own words, found in it
      by.set(id, quote.length >= 8 && piece.includes(flat(quote)) ? { id, held: true, quote: quote.slice(0, 200) } : { id, held: null });
    }
    const found = input.items.map((i) => by.get(i.id) ?? { id: i.id, held: null });
    if (!input.pieces?.trim()) return { found };
    // a flagged sentence stands only as the piece's own words
    const drift = (Array.isArray((r as { drift?: unknown }).drift) ? (r as { drift: Record<string, unknown>[] }).drift : [])
      .flatMap((d) => (typeof d.sentence === 'string' && typeof d.move === 'string' && d.sentence.trim().length >= 8 && piece.includes(flat(d.sentence)) ? [{ sentence: d.sentence.trim(), move: d.move.trim().slice(0, 120) }] : []));
    return { found, drift: drift.slice(0, DRIFT_MAX) };
  },
  floor(input) { return { found: input.items.map((i) => ({ id: i.id, held: null })) }; },
};

/**
 * EACH KIND IS READ IN A CALL OF ITS OWN: the author's answers, the steps of their method, their habits. Asked in one
 * call, the reader answered the habits listed first and left the rest unread: on a study of 25 Nov, 281 of 296 habits
 * were read, 25 of 80 steps and 2 of 32 answers, so whether the piece carried the author's own story was never known.
 * Read on their own, the answers were read and quoted.
 */
export function styleGroups(items: readonly StyleItem[]): StyleItem[][] {
  return (['answer', 'step', 'habit'] as const).map((k) => items.filter((i) => i.kind === k)).filter((g) => g.length > 0);
}

/** A habit as the build read it, enough to be asked: how often, and the author's own sentence. */
interface Habit { readonly description: string; readonly frequency: string; readonly quote: string; readonly kind?: string }

/**
 * What is read: the habits the author shows always or often (where the build counted a habit, its count decides: a
 * standing habit), each with their own sentence, then the steps of their method no check reads.
 */
export function styleItems(habits: readonly Habit[], steps: readonly string[]): StyleItem[] {
  const standing = habits.filter((h) => h.quote.trim() && (h.kind ? h.kind === 'standing' : h.frequency === 'ALWAYS' || h.frequency === 'OFTEN'));
  const own = steps.filter((s) => s.trim());
  // the steps keep their room: the habits take at most STYLE_HABITS_MAX, and whatever the steps leave of the rest
  const nHabits = Math.min(standing.length, Math.max(STYLE_HABITS_MAX, STYLE_ITEMS_MAX - own.length));
  return [...standing.slice(0, nHabits).map((h, i) => ({ id: `h${i + 1}`, kind: 'habit' as const, text: h.description.trim(), theirs: h.quote.trim().slice(0, 200) })),
    ...own.map((s, i) => ({ id: `s${i + 1}`, kind: 'step' as const, text: s.trim() }))].slice(0, STYLE_ITEMS_MAX);
}

/** What the author settled before the draft (the editor's questions, answered), as items read on the piece. */
/** The most of the author's story (the record answer, with its follow-up) read on the piece: cut at 200, its later details went unread and it was said to be missing. */
export const STORY_READ_MAX = 1000;
export function answerItems(answers: readonly { readonly id: string; readonly answer: string }[], label: (id: string) => string | null): StyleItem[] {
  return answers.filter((a) => a.answer.trim()).slice(0, STYLE_ANSWERS_MAX)
    .map((a, i) => ({ id: `a${i + 1}`, kind: 'answer' as const, text: `${(label(a.id) ?? a.id).replace(/:$/, '')}: ${a.answer.trim().slice(0, a.id === 'record' ? STORY_READ_MAX : 200)}` }));
}

/**
 * What the review is told, with --style-review: what the draft does not hold, each habit with the author's sentence;
 * and, so that fixing those does not undo the rest, what the draft already holds, each with the draft's own words, to
 * keep. Nothing is said where the draft misses nothing: the review is then the plain one.
 */
export function styleNote(items: readonly StyleItem[], found: readonly StyleFound[], drift: readonly StyleDrift[] = []): string {
  const off = drift.length ? `Sentences of the draft that make a move the author's pieces do not make, or make only in another situation. Rewrite each the way the author would, keeping what it says, so that it no longer makes that move; leave every other sentence as it is:\n${drift.map((d) => `- "${d.sentence}" (${d.move})`).join('\n')}` : '';
  const missed = items.filter((i) => found.find((f) => f.id === i.id)?.held === false);
  if (!missed.length) return off;
  const held = items.flatMap((i) => { const f = found.find((x) => x.id === i.id); return f?.held === true && f.quote ? [{ i, quote: f.quote }] : []; });
  return [`Where the draft does not yet write as the author does:\n${missed.map((i) => (i.kind === 'habit'
    ? `- ${i.text.replace(/\.$/, '')}${i.theirs ? ` (theirs: "${i.theirs}")` : ''}: the draft does not.`
    : i.kind === 'answer' ? `- They settled, before the draft: ${i.text}; the draft does not carry it out.`
      : `- Their method asks: ${i.text}; the draft does not do it.`)).join('\n')}`,
  ...(held.length ? [`What the draft already does as the author does, to keep as it is while you fix the rest:\n${held.map(({ i, quote }) => `- ${i.text.replace(/\.$/, '').slice(0, 120)}: "${quote}"`).join('\n')}`] : []), ...(off ? [off] : [])].join('\n\n');
}

/** The lines said beside the piece: what was held, what was not, what could not be read. */
export function styleLines(items: readonly StyleItem[], found: readonly StyleFound[], on: 'draft' | 'piece', draft?: readonly StyleFound[]): string[] {
  if (!items.length) return [];
  const missedIn = (xs: readonly StyleFound[]): number => items.filter((i) => xs.find((f) => f.id === i.id)?.held === false).length;
  const fixed = draft ? items.filter((i) => draft.find((f) => f.id === i.id)?.held === false && found.find((f) => f.id === i.id)?.held === true).length : 0;
  const of = (held: boolean | null): StyleItem[] => items.filter((i) => (found.find((f) => f.id === i.id)?.held ?? null) === held);
  const say = (xs: readonly StyleItem[]): string => xs.map((x) => `"${x.text.slice(0, 90)}"`).join('; ');
  const held = of(true); const missed = of(false); const unread = of(null);
  return [`How you write, read on the ${on === 'draft' ? 'first draft' : 'piece'} (${items.length}; report only, it blocks nothing):`,
    ...(held.length ? [`  held (${held.length}): ${say(held)}`] : []),
    ...(missed.length ? [`  not held (${missed.length}): ${say(missed)}`] : []),
    ...(unread.length ? [`  not read (${unread.length}): ${say(unread)}`] : []),
    ...(draft ? [`  the first draft did not hold ${missedIn(draft)}; the review it was told of made ${fixed} of them held, and the piece misses ${missed.length}`] : [])];
}
