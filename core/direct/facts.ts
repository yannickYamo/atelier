// atelier/core/direct/facts.ts — NOTES WRITTEN AS PROSE REACH THE WRITER AS THE FACTS THEY HOLD.
//
// Notes in finished sentences were served whole with "do not reuse its sentences", and the writer reused them all the
// same: a 3,700-word piece from 3,300 words of prose notes shared 602 stretches of eight words or more with them, and the
// sentence-by-sentence mending of that reworded the piece into a voice of synonyms (a field run of 16 Dec 2026). The same
// notes as fact lines gave 29. So long prose notes are read once into fact lines, one fact, figure or point a line, and
// the writer is given those. The person's file is never changed, and everything the piece is checked against (copying,
// names and figures, what it says beyond what was given) is still the notes as written.
//
// Grounded by code: every figure of the notes is in the lines and no figure is in the lines that the notes lack, or the
// notes are served as they were. A reading kept under the hash of what it read (cli/direct.ts) makes the same notes the
// same lines on every run.

import type { Reading } from '../inference/reading.js';
import { wordsOf } from '../observers/text.js';

export interface FactsInput { readonly name: string; readonly text: string }
/** `lines` null where the notes are served as written */
export interface FactsReading { readonly lines: readonly string[] | null }

/** Prose notes shorter than this are served as written: a few sentences give the writer little to copy. */
export const FACTS_MIN_WORDS = 300;

export const FACTS_SYSTEM = `You turn a person's notes, written as finished prose, into the facts and points they hold, for a writer who will write the piece in another author's voice. The writer must not be handed the notes' sentences, so give each fact as a short plain fragment, one a line, never a sentence or a turn of phrase of the notes.

Keep everything the notes say, in their order: every fact, figure, name, date, condition and limit. Keep every figure exactly as the notes write it. Keep how sure the notes are and when things happen: "about", "may", "in testing", "being built", "next" stay as they are, so a plan stays a plan and a hedge stays a hedge. A passage the notes put in quotation marks is someone's words: keep it word for word, in its quotation marks. A heading of the notes becomes a line ending with a colon. A line that tells the writer what to do or not to do (what may be named, what to leave out, how to write) is kept as written.

Add nothing, explain nothing, and drop the notes' colour (their adjectives, metaphors and flourishes) but not their meaning.`;

export const FACTS_SCHEMA: Record<string, unknown> = {
  type: 'object', properties: { lines: { type: 'array', items: { type: 'string' } } }, required: ['lines'], additionalProperties: false,
};

/** The figures a text holds, as written: a form check, digits and their separators. */
export const figuresIn = (t: string): Set<string> => new Set((t.match(/\d(?:[\d.,]*\d)?/g) ?? []).map((x) => x.replace(/,/g, '')));

export const NOTES_AS_FACTS: Reading<FactsInput, FactsReading> = {
  id: 'notes-as-facts', version: '2',
  system: FACTS_SYSTEM, schema: FACTS_SCHEMA,
  toolName: 'emit_facts', toolDescription: 'The facts and points the notes hold, one short fragment a line, in the notes\' order.',
  maxTokens: 12_000, estimateUsd: 0.1,
  prompt(input) { return `The notes (${input.name}):\n<notes>\n${input.text.slice(0, 60_000)}\n</notes>`; },
  decide(input) { return wordsOf(input.text).length < FACTS_MIN_WORDS ? { lines: null } : null; },
  ground(raw, input) {
    const r = raw as { lines?: unknown } | null;
    if (!r || !Array.isArray(r.lines)) return null;
    const lines = r.lines.filter((l): l is string => typeof l === 'string').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const joined = lines.join('\n');
    // nothing dropped and nothing added among the figures; a reading that kept under a fifth of the words dropped facts
    const [mine, theirs] = [figuresIn(joined), figuresIn(input.text)];
    if ([...theirs].some((f) => !mine.has(f)) || [...mine].some((f) => !theirs.has(f))) return null;
    if (wordsOf(joined).length * 5 < wordsOf(input.text).length) return null;
    return { lines };
  },
  floor() { return { lines: null }; },
};
