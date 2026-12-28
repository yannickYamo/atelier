// atelier/core/loop/surgical-fix.ts — CHANGE WHAT WAS NAMED, KEEP THE REST WORD FOR WORD.
//
// "Keep this piece as it is, except the second paragraph" came back with 27 of 44 sentences changed, and with wording an
// earlier round had taken out written back in. A fix that writes the whole piece again is a new piece. So a fix is
// surgical by default:
//
//   1. THE READING (house pattern, ../inference/reading.ts). A small model is shown the piece's sentences, numbered, and
//      the person's words, and answers in a closed shape: the numbers of the sentences the instruction is about, or NONE
//      (`whole: true`), which means the instruction is about the whole piece. Code grounds it: a number outside the piece
//      is dropped, an answer naming both or neither is no answer. With no model, or nothing grounded, the floor reads no
//      meaning: the piece is written again whole, as it always was.
//   2. THE SPANS. The sentences named are grown into spans (consecutive ones join); only these are given to the writer,
//      one at a time, with the whole piece around them for context. The writer puts the new text inside the `<work>`
//      field (./work-field.ts), so what it says about the task is never delivered.
//   3. THE SPLICE (./repair.ts, `applyRepair`). The replacements are put back by code, from the end: nothing outside a
//      span can change, because the writer never holds the pen for it. A span the person named is licensed to change
//      what it claims (`asked`); a stutter at a seam is still refused.
//   4. WHAT WAS REMOVED IS KEPT OUT WHERE IT CAN BE (./corrections.ts): a replacement that brings back wording an earlier
//      fix of this piece took out is written once more without it. One that brings it back again is spliced all the
//      same and said: what the person asks now is the last word, and an earlier fix never vetoes a later one.
//   5. AN ADDITION HAS A PLACE. "Put that sentence back" names no sentence to change: the reading answers with the
//      sentence it goes after, that sentence is the passage, and the writer keeps it and writes the addition beside it.
//
// The diff (sentences changed of total, and every span's before and after) is what the terminal shows and the record
// keeps. Outside the spans named, nothing changes: that count is measured, not promised.

import type { Reading } from '../inference/reading.js';
import { spend, type Budget, type InferenceClient } from '../inference/client.js';
import { sentencesOf } from '../observers/text.js';
import { applyRepair, seamRepeat, type RepairTarget, type Applied, type Reverted } from './repair.js';
import { workField, WORK_FIELD_ASK, type WorkField } from './work-field.js';
import { reintroducedRuns } from './corrections.js';

/**
 * WHAT A FIX CAN NAME: every sentence of the prose, and every row of a table, in the order they stand. A table row is
 * not prose, so the sentences alone left a cell out of reach: asked to change one cell, a fix changed 0 of 65 sentences.
 * A row is one unit; a table's separator row and anything inside a code fence are not.
 */
export function fixUnitsOf(text: string): { start: number; end: number; text: string }[] {
  const units = sentencesOf(text).map((x) => ({ start: x.start, end: x.end, text: x.text }));
  let off = 0; let fence: string | null = null;
  for (const line of text.split('\n')) {
    const t = line.trim(); const at = off + line.length - line.trimStart().length;
    const f = /^(```|~~~)/.exec(t);
    if (f) fence = fence ? (t.startsWith(fence) ? null : fence) : f[1];
    else if (!fence && t.startsWith('|') && !/^\|[\s:|-]*$/.test(t) && !units.some((u) => u.start < at + t.length && at < u.end)) units.push({ start: at, end: at + t.length, text: t });
    off += line.length + 1;
  }
  return units.sort((a, b) => a.start - b.start);
}

/** A table row's cells, by its pipes: a row written again must keep their number. */
export const cellsOf = (row: string): number => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').length;

/** What the reading is shown: the person's words and the piece's sentences, in order (numbered from 1). */
export interface FixScopeInput { readonly instruction: string; readonly sentences: readonly string[] }
/** What the instruction is about: the sentences named, or the whole piece. */
export type FixScope = { readonly kind: 'SPANS'; readonly ids: readonly number[]; /** an addition: the sentence it goes after (0: before the first) */ readonly after?: number; /** the addition stands as a paragraph of its own */ readonly ownParagraph?: true } | { readonly kind: 'WHOLE' };

export const FIX_SCOPE_SYSTEM = `You are shown a finished piece of writing, sentence by sentence, each with its number, and what the person who asked for it wants changed, in their words.

Say which sentences the change is about: the numbers of every sentence that has to change for the instruction to be carried out, and no other. A sentence that only sits near one that changes is not about it. When the person names, quotes or points to several sentences, list every one of them. When the instruction moves something to another place ("open on…", "end with…", "move … up"), list the sentences where it stands now as well as the ones where it goes: left where it was, it would be said twice.

If the instruction only adds something (a new sentence, or one to put back) and no sentence of the piece has to change for it, give no numbers and set after to the number of the sentence it should come after (0 to put it first), and set ownParagraph to true where they ask for a paragraph of its own ("a closing paragraph", "a new paragraph after…"). Otherwise set after to null and ownParagraph to false.

If the instruction is about the whole piece (its tone throughout, its length overall, its structure, "write it again"), and no list of sentences would carry it, set whole to true and give no numbers. A limit said beside a named change ("and keep it under 400 words", "change nothing else") does not make the instruction about the whole piece: list the sentences of the named change.`;

export const FIX_SCOPE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: { sentences: { type: 'array', items: { type: 'integer' } }, after: { type: ['integer', 'null'] }, ownParagraph: { type: 'boolean' }, whole: { type: 'boolean' } },
  required: ['sentences', 'after', 'ownParagraph', 'whole'], additionalProperties: false,
};

export const FIX_SCOPE: Reading<FixScopeInput, FixScope> = {
  // v5 (27 Dec 2026): an addition asked for as a paragraph of its own is placed as one.
  id: 'fix-scope', version: '5',
  system: FIX_SCOPE_SYSTEM, schema: FIX_SCOPE_SCHEMA,
  toolName: 'emit_fix_scope', toolDescription: 'The numbers of the sentences the instruction is about, or the sentence an addition goes after, or whole: true when it is about the whole piece.',
  maxTokens: 400, estimateUsd: 0.005,
  prompt(input) {
    return `What the person wants changed:\n"${input.instruction.slice(0, 2000)}"\n\nThe piece, sentence by sentence:\n${input.sentences.map((s, i) => `[${i + 1}] ${s}`).join('\n')}`;
  },
  // A piece with no sentence, or no instruction, has nothing to be located in: written again whole.
  decide(input) { return input.sentences.length && input.instruction.trim() ? null : { kind: 'WHOLE' }; },
  ground(raw, input) {
    // v4 (2026-12-27): an addition has a place (`after`): it named no sentence and fell to a whole rewrite
    const r = raw as { sentences?: unknown; after?: unknown; whole?: unknown } | null;
    if (!r || typeof r.whole !== 'boolean' || !Array.isArray(r.sentences)) return null;
    const ids = [...new Set(r.sentences.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= input.sentences.length))].sort((a, b) => a - b);
    if (r.whole) return r.sentences.length ? null : { kind: 'WHOLE' };
    if (ids.length) return { kind: 'SPANS', ids };
    // an addition, anchored on the sentence it follows (the first, when it goes before everything)
    const after = typeof r.after === 'number' && Number.isInteger(r.after) && r.after >= 0 && r.after <= input.sentences.length ? r.after : null;
    return after === null ? null : { kind: 'SPANS', ids: [Math.max(1, after)], after, ...((raw as { ownParagraph?: unknown }).ownParagraph === true ? { ownParagraph: true as const } : {}) };
  },
  // No model, or nothing grounded: no meaning is read, and the piece is written again whole.
  floor() { return { kind: 'WHOLE' }; },
};

/**
 * The spans the named sentences make: consecutive sentences on one line join into one span, so a paragraph is rewritten as
 * one. Never across a line break: two list items, or the end of a paragraph and the start of the next, stay two spans, so
 * the breaks between them are never written again. `traced` is what a new figure or name may come from (./repair.ts).
 */
export type FixTarget = RepairTarget & { readonly sentenceIds: readonly number[] };
export function fixTargets(text: string, ids: readonly number[], instruction: string, traced = ''): FixTarget[] {
  const ss = fixUnitsOf(text);
  const wanted = [...new Set(ids)].filter((i) => i >= 1 && i <= ss.length).sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const i of wanted) {
    const g = groups.at(-1);
    if (g?.at(-1) === i - 1 && !text.slice(ss[i - 2].end, ss[i - 1].start).includes('\n')) g.push(i); else groups.push([i]);
  }
  return groups.map((g, n) => {
    const start = ss[g[0] - 1].start; const end = ss[g[g.length - 1] - 1].end;
    return { id: n + 1, start, end, text: text.slice(start, end), reasons: [instruction], requirementIds: ['FIX'], drops: [], specifics: false, asked: true,
      traced: [instruction, traced, text].filter(Boolean).join('\n'), sentenceIds: g };
  });
}

export const FIX_WRITER_SYSTEM = `You change one passage of a finished piece, as the person who wrote it asked, and nothing else.

You are given the whole piece for context, the passage to change, and what the person wants. Write the passage again so that their instruction is carried out for it, in the voice of the piece around it. The text immediately before and after the passage will not change: your passage must read naturally between them. Do not repeat what comes just before or just after it. Where their instruction moves something to another part of the piece ("open on…", "end with…") and this passage is where it stood, write this passage without it, so the piece says it once. A passage that is a row of a table comes back as that one row, in the same form: its pipes kept and the same number of cells.

${WORK_FIELD_ASK}`;

export const FIX_WRITER_SCHEMA: Record<string, unknown> = { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'], additionalProperties: false };

/**
 * WHAT WAS ASKED OF THIS PIECE BEFORE: the person's earlier words about it (`asked`), and every span an earlier fix wrote
 * (`tried`), with what was asked then. A full rewrite is told everything said of the piece; a fix in place is told the
 * same, so a later fix does not undo an earlier ask in new wording.
 */
export interface Earlier {
  readonly asked?: string;
  readonly tried?: readonly { readonly asked: string; readonly before: string; readonly after: string }[];
}

const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
/** The earlier rewrites of a passage: those whose written text stands in it, or holds it. */
export function triedOn(passage: string, tried: Earlier['tried'] = []): NonNullable<Earlier['tried']> {
  const p = flat(passage);
  return p ? tried.filter((x) => { const a = flat(x.after); return a.length > 0 && (p.includes(a) || a.includes(p)); }) : [];
}

/** What the writer is told of an addition: it writes only what is added. Code puts it beside the passage shown, which is never written again. */
export const additionAsk = (after: number): string => `The person is adding to the piece, immediately ${after === 0 ? 'before' : 'after'} the passage shown. Write only what is added: the new sentence or sentences, nothing else. Do not write the passage itself again: it stays exactly as it is.`;

/**
 * THE ADDITION, PLACED BY CODE. What the writer wrote goes beside the anchor, which stands word for word by construction
 * (a writer that echoed the anchor on its side has the echo taken off, never doubled). Null where nothing was added.
 */
export function besideAnchor(anchor: string, reply: string, after: number, ownParagraph = false): { readonly text: string; readonly added: string } | null {
  const a = anchor.trim(); let r = reply.trim();
  if (after === 0 ? r.endsWith(a) : r.startsWith(a)) r = (after === 0 ? r.slice(0, r.length - a.length) : r.slice(a.length)).trim();
  if (!r || r === a) return null;
  const lead = anchor.slice(0, anchor.length - anchor.trimStart().length); const tail = anchor.slice(anchor.trimEnd().length);
  const gap = ownParagraph ? '\n\n' : ' ';
  return { text: after === 0 ? `${lead}${r}${gap}${a}${tail}` : `${lead}${a}${gap}${r}${tail}`, added: r };
}

export function fixWriterPrompt(text: string, t: Pick<RepairTarget, 'text'>, instruction: string, keepOut: readonly string[], earlier: Earlier = {}): string {
  const tried = triedOn(t.text, earlier.tried);
  return [`THE PIECE\n"""\n${text}\n"""`, `THE PASSAGE TO CHANGE\n"""\n${t.text}\n"""`, `WHAT THE PERSON WANTS\n"${instruction}"`,
    earlier.asked?.trim() ? `Earlier, the person also asked this of the piece, and it still holds:\n"${earlier.asked.trim()}"` : '',
    tried.length ? `This passage was already written again for the person, and they have come back to it, so a close rewording of it is not what they want:\n${tried.map((x) => `- asked "${x.asked}": it read "${flat(x.before)}" and was written as "${flat(x.after)}"`).join('\n')}` : '',
    keepOut.length ? `The person already had this wording taken out of the piece. Do not bring any of it back:\n${keepOut.map((k) => `- "${k}"`).join('\n')}` : '',
    'Return the passage as it should now read, inside the work field.'].filter(Boolean).join('\n\n');
}

/**
 * One span written again by the writer: its work field, read by form. A reply that is not a non-empty string (none, or
 * empty) is no answer: `missing`, and its span is kept as it was. An empty work field in a reply is the writer's cut.
 */
export async function writeSpan(client: InferenceClient, budget: Budget, text: string, t: RepairTarget, instruction: string, keepOut: readonly string[], earlier: Earlier = {}): Promise<WorkField & { readonly missing?: true }> {
  const reply = await spend(budget, 0.05, async () => {
    const x = await client.complete({ stableBlock: FIX_WRITER_SYSTEM, variableBlock: '', userMessage: fixWriterPrompt(text, t, instruction, keepOut, earlier),
      toolName: 'emit_fix', toolDescription: 'The passage as it should now read, inside <work></work>.', schema: FIX_WRITER_SCHEMA, maxTokens: 1500 });
    const j = x.json as { reply?: unknown } | null;
    return { value: typeof j?.reply === 'string' ? j.reply : '', cost: x.cost };
  }, 'repair');
  return reply.trim() ? workField(reply) : { ...workField(''), missing: true };
}

/**
 * What a sentence diff counts: the sentences of the piece before, how many of them are gone, how many of those were
 * outside the spans named, and which named ones still stand word for word (said to the person, never passed over).
 */
export interface SentenceDiff { readonly total: number; readonly changed: number; readonly outside: number; readonly unchangedNamed: readonly number[] }

/**
 * THE DIFF, BY SENTENCE: a sentence of the piece before is changed when it no longer stands in the piece after, word for
 * word (each one matched once). `outside` counts the changed ones that are not among the sentences named.
 */
export function sentenceDiff(before: string, after: string, named: readonly number[]): SentenceDiff {
  const b = fixUnitsOf(before).map((s) => s.text.trim()); const left = new Map<string, number>();
  for (const s of fixUnitsOf(after)) left.set(s.text.trim(), (left.get(s.text.trim()) ?? 0) + 1);
  const keep = new Set(named); let changed = 0; let outside = 0; const unchangedNamed: number[] = [];
  // The sentences not named are matched first: a named sentence the piece also carries elsewhere, word for word, is the
  // one that changed, never the unnamed copy.
  const order = [...b.keys()].sort((i, j) => Number(keep.has(i + 1)) - Number(keep.has(j + 1)));
  for (const i of order) {
    const n = left.get(b[i]) ?? 0;
    if (n > 0) { left.set(b[i], n - 1); if (keep.has(i + 1)) unchangedNamed.push(i + 1); continue; }
    changed += 1; if (!keep.has(i + 1)) outside += 1;
  }
  return { total: b.length, changed, outside, unchangedNamed: unchangedNamed.sort((x, y) => x - y) };
}

/**
 * One refusal as a reason a person reads: a refusal that loses nothing carries its reason after "nothing: " (said as the
 * rewrite's act); any other names what the rewrite would have lost.
 */
const NOTHING = 'nothing: ';
const reasonOf = (lost: string): string => !lost.startsWith(NOTHING) ? `the rewrite would have lost ${lost}`
  : lost.slice(NOTHING.length).startsWith('it ') ? `the rewrite ${lost.slice(NOTHING.length + 3)}` : lost.slice(NOTHING.length);

/** Why each named sentence still stands as it was: its span was kept (and what kept it), or the writer gave it back word for word. */
export function unchangedWhy(ids: readonly number[], targets: readonly FixTarget[], reverted: readonly Reverted[]): { id: number; why: string }[] {
  return ids.map((id) => {
    const t = targets.find((x) => x.sentenceIds.includes(id));
    const v = t ? reverted.find((x) => x.id === t.id) : undefined;
    return { id, why: v ? v.lost.map(reasonOf).join('; ') : 'the rewrite left it word for word' };
  });
}

/**
 * THE REMOVED WORDING THE PERSON ASKS BACK: every stretch an earlier fix took out that their instruction quotes (a 5-word
 * window of it, ./corrections.ts), and the piece no longer carries. Theirs to have back: a fix keeps out what it removed,
 * never what the person says they want.
 */
export function askedBack(instruction: string, removed: readonly string[], piece: string, own = ''): string[] {
  return removed.filter((r) => reintroducedRuns(instruction, [r], piece, own).length > 0);
}

export interface SurgicalResult {
  readonly text: string;
  readonly applied: readonly Applied[];
  readonly reverted: readonly Reverted[];
  readonly targets: readonly FixTarget[];
  /** what the writer said outside its work field, per span; false where a reply came with no field */
  readonly work: readonly { readonly delimited: boolean; readonly outside?: string }[];
  /** removed wording a replacement brought back: found, and written again for (`keptAsItWas` is 0 since 1.2.1: no span is refused for it) */
  readonly reintroduced: { readonly found: readonly string[]; readonly rewritten: number; readonly keptAsItWas: number };
  /** the removed wording that stands in the piece again, because what the person asked now brought it */
  readonly back: readonly string[];
  /** for an addition that was placed: what was added (the sentence beside it stands word for word, by construction) */
  readonly added?: string;
  /** the sentences, by number, whose earlier rewrite the writer was shown: the person came back to them */
  readonly retried: readonly number[];
  /** why the spans could not be written (the provider or the budget refused a call): the piece is then written again whole */
  readonly error?: string;
}

/**
 * THE SURGICAL FIX. Every span written again (`writeSpan`), the replacements spliced by code (`applyRepair`), and a
 * replacement that brings back removed wording written once more without it; one that brings it back again is spliced
 * and said (`back`). A replacement that would stutter at the join is written once more, told what repeats.
 */
export async function fixSpans(client: InferenceClient, budget: Budget, text: string, ids: readonly number[], instruction: string, removed: readonly string[],
  /** the person's material and own words: a new figure or name may come from it (./repair.ts); wording found in `own` is never "removed" */
  given: { readonly material?: string; readonly own?: string; /** an addition: the sentence it goes after (0: first) */ readonly after?: number; readonly ownParagraph?: boolean } = {}, earlier: Earlier = {}): Promise<SurgicalResult> {
  const targets = fixTargets(text, ids, instruction, given.material ?? '');
  const retried = targets.filter((t) => triedOn(t.text, earlier.tried).length).flatMap((t) => t.sentenceIds);
  const replies: { id: number; text: string }[] = []; const work: { delimited: boolean; outside?: string }[] = [];
  const found: string[] = []; let rewritten = 0; const back: string[] = []; let added: string | undefined;
  const applied: Applied[] = []; const reverted: Reverted[] = [];
  const asked = given.after === undefined ? instruction : `${instruction}\n\n${additionAsk(given.after)}`;
  try {
    for (const t of targets) {
      // EACH PASSAGE SEES THE ONES BEFORE IT AS REWRITTEN: shown the piece as it was, "open on X" moved X to the top and
      // the passage where X stood, written on its own, kept it, so the piece said it twice
      const sofar = replies.length ? applyRepair(text, targets, replies, [], []) : text;
      let f = await writeSpan(client, budget, sofar, t, asked, removed, earlier);
      work.push({ delimited: f.delimited, ...(f.outside ? { outside: f.outside } : {}) });
      // NO ANSWER IS NO CUT: the span stays as it was, and the record says so.
      if (f.missing) { reverted.push({ id: t.id, kind: 'CUT', lost: ['nothing: the writer returned no text for it'] }); continue; }
      const again = reintroducedRuns(f.text, removed, text, given.own);
      if (again.length) {
        found.push(...again.map((r) => r.text)); rewritten += 1;
        f = await writeSpan(client, budget, sofar, t, `${asked} (and do not bring back: ${again.map((r) => `"${r.text}"`).join(', ')})`, removed, earlier);
        if (f.missing) { reverted.push({ id: t.id, kind: 'CUT', lost: ['nothing: the writer returned no text for it'] }); continue; }
        // STILL THERE: what the person asks now brought it. It is spliced and said: an earlier fix never vetoes a later one.
        back.push(...reintroducedRuns(f.text, removed, text, given.own).map((r) => r.text));
      }
      // A STUTTER AT THE JOIN gets one more try, told what repeats: a whole passage is not thrown away for one word
      // AN ADDITION IS PLACED BY CODE beside the passage, which is never the writer's to write again
      const placed = (reply: string): string | null => {
        if (given.after === undefined) return reply.trim() ? reply : null;
        const b = besideAnchor(t.text, reply, given.after, given.ownParagraph); added = b?.added ?? added; return b ? b.text : null;
      };
      let whole = placed(f.text);
      if (whole === null && given.after !== undefined) { reverted.push({ id: t.id, kind: 'CUT', lost: ['nothing: the writer wrote no sentence to add'] }); continue; }
      const seam = whole === null ? null : seamRepeat(text.slice(0, t.start), whole.trim(), text.slice(t.end), t.text);
      if (seam) {
        const once = await writeSpan(client, budget, sofar, t, `${asked} (the text next to your passage already has "${seam}" at the join: do not begin or end the passage with it)`, removed, earlier);
        // the second try is taken only where it is a reply at all; what it brings back of removed wording is said like any other
        const again2 = once.missing ? null : placed(once.text);
        if (again2 !== null) {
          f = once; whole = again2; work[work.length - 1] = { delimited: once.delimited, ...(once.outside ? { outside: once.outside } : {}) };
          back.push(...reintroducedRuns(once.text, removed, text, given.own).map((r) => r.text));
        }
      }
      if (whole !== null) f = { ...f, text: whole };
      // A TABLE ROW STAYS A ROW: a reply that is not one row with the same cells would break the table, so it is not spliced.
      if (t.text.trim().startsWith('|') && (!f.text.trim().startsWith('|') || f.text.trim().includes('\n') || cellsOf(f.text) !== cellsOf(t.text))) {
        reverted.push({ id: t.id, kind: 'MEANING', lost: [`${NOTHING}the rewrite of a table row did not come back as one row with the same ${cellsOf(t.text)} cells`] }); continue;
      }
      replies.push({ id: t.id, text: f.text });
    }
  } catch (e) {
    // A PROVIDER OR BUDGET ERROR stops nothing: nothing is spliced, and the caller writes the piece again whole.
    return { text, applied: [], reverted: [], targets, work, reintroduced: { found: [], rewritten: 0, keptAsItWas: 0 }, back: [], retried, error: (e as Error).message.split('\n')[0] };
  }
  const out = applyRepair(text, targets, replies, reverted, applied);
  // only what a spliced span carries is back in the piece
  const stands = [...new Set(back)].filter((b) => applied.some((a) => a.after.toLowerCase().includes(b.toLowerCase())));
  return { text: out, applied, reverted, targets, work, reintroduced: { found: [...new Set(found)], rewritten, keptAsItWas: 0 }, back: stands, retried, ...(added !== undefined && applied.length ? { added } : {}) };
}
