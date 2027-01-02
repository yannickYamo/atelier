// atelier/core/direct/prompt.ts — WHAT THE DIRECT WRITER IS SENT: THE PIECES, THE MATERIAL, THE TASK. NOTHING ELSE.
//
// The baseline that won every blind test (pieces, material, task; then a check and a revision), with what was shown to
// help: the pieces of the kind asked for (./route.ts), the person's earlier corrections (../direct/kept.ts), and the
// rules they stated, in their words. Nothing read off their pieces is told the writer.
//
// The pieces are the stable block (cached across the draft and the review); the material and the task are the
// variable block; the user turn asks for the piece.

import type { Piece } from './pieces.js';

export interface DirectInput {
  readonly pieces: readonly Piece[];
  readonly material: readonly { readonly name: string; readonly text: string }[];
  /** the task as the person typed it */
  readonly task: string;
  /** the author's own rules, in their words, that every piece holds: only what they stated and required, never a rule read off their pieces */
  readonly rules?: readonly string[];
  /** the author's method for their pieces, in their words, where the skill has one: shown whole, never a reading of it */
  readonly method?: string;
  /** what the person settled before the draft (./questions.ts, `editorNote`): only their answers, never a suggestion */
  readonly settled?: string;
  /** changes the person made to earlier drafts of this skill, before and after: their corrections */
  readonly edits?: readonly { readonly before: string; readonly after: string }[];
}

/**
 * THE AUTHOR'S COMPARISONS, POINTED AT, NEVER COUNTED. Read blind (1 Jan 2027, six guides of one author and twelve pieces
 * written from them), the pieces carried the author's humour at their rate and about half their comparisons (1.7 for
 * 3.1 in a thousand words; those of the writer's own making 0.6 for 1.1). The pieces already show the habit; the writer
 * is told to look at it, as it is told to look at their pace. No rate: an author who makes none is given none.
 */
export const COMPARISONS_NOTE = 'Where they make a hard point plain with a comparison of their own making, do the same where this piece has one, as often as they do and no more: a new comparison, drawn from this subject or its reader\'s world, never one of theirs.';

/** The pieces, whole, as the writer and the review read them. */
export function piecesBlock(pieces: readonly Piece[], ranked = false): string {
  // THE PIECES DECIDE HOW THE NEW PIECE IS BUILT. Told they were "for voice", with the task and a draft given the
  // structure, the writer's own habits came back (more headings, more short sentences than the author's) and the voice
  // lead over pasting the pieces was lost (a study of 11 Dec; with these words back, the pieces anchored 20 runs of 21).
  return `You are writing a new piece in the voice of the author of the pieces below. They are written the way the new piece should be written: how they open, how they argue and move, how they close, their words and their pace. ${COMPARISONS_NOTE}

${ranked ? "The pieces are in order of fit: the first are the nearest to this kind of piece and its reader. Where they differ in how they are built, follow the first.\n\n" : ""}${pieces.map((p, i) => `<piece n="${i + 1}"${p.request ? ` request="${p.request.replace(/"/g, "'").replace(/\s+/g, ' ').slice(0, 400)}"` : ''}>\n${p.text}\n</piece>`).join('\n\n')}`;
}

/** The most of the author's own rules the writer is shown. */
export const RULES_SHOWN = 20;

/** The author's rules, as the writer and the review read them; empty where they stated none. */
export function rulesBlock(rules: readonly string[] | undefined): string {
  const shown = (rules ?? []).map((r) => r.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, RULES_SHOWN);
  return shown.length ? `The author's own rules for their writing, in their words. Each one holds in this piece wherever it applies:\n\n<rules>\n${shown.map((r) => `- ${r}`).join('\n')}\n</rules>\n\n` : '';
}

/** The most of the author's method the writer is shown, in characters. */
export const METHOD_SHOWN = 12_000;

/**
 * THE AUTHOR'S RULES THE WRITER IS TOLD, in their words: what they stated and required, and the one cap read off their
 * pieces (`cap`, how rarely they write "isn't X, it's Y"). A step of their method past what the writer is shown of it
 * (METHOD_SHOWN) is told as a rule too, required or not: cut from the method, it was said nowhere.
 */
export function writerRules(plan: readonly { readonly id: string; readonly statement: string; readonly stated: boolean; readonly role: string }[], method: string, cap: ReadonlySet<string>): string[] {
  const flat = (t: string): string => t.replace(/\s+/g, ' ').trim().toLowerCase();
  const [all, seen] = [flat(method), flat(method.trim().slice(0, METHOD_SHOWN))];
  const pastCut = (statement: string): boolean => all.includes(flat(statement)) && !seen.includes(flat(statement));
  return plan.filter((r) => (r.stated && (r.role !== 'HABIT' || pastCut(r.statement))) || cap.has(r.id)).map((r) => r.statement);
}

/** WHICH SOURCE DECIDES, SAID ONCE: the method over the pieces, in this prompt and the installed skill alike. */
export const methodDecides = (voice: 'author' | 'mine'): string => (voice === 'mine' ? 'Where my method and my pieces differ, my method decides.' : 'Where the method and the pieces differ, the method decides.');

/** The author's method, whole, as the writer and the review read it; empty where the skill has none. */
export function methodBlock(method: string | undefined): string {
  const m = (method ?? '').trim();
  return m ? `The author's method for their pieces, in their words. Follow it wherever it applies to this piece. ${methodDecides('author')}\n\n<method>\n${m.slice(0, METHOD_SHOWN)}\n</method>\n\n` : '';
}

/** What the author wants from the piece (their answers, first), the material, the method, the author's rules (one the
 *  method says is not repeated), what else was settled, the task. */
export function taskBlock(x: Pick<DirectInput, 'material' | 'task' | 'rules' | 'method' | 'settled'> & { readonly points?: boolean | 'quotes'; readonly intent?: string; readonly draft?: string }): string {
  const material = x.material.length
    ? `The material for this piece. A note marked for one use or one kind of piece is used only there.\n\n${x.material.map((m) => `<material name="${m.name}">\n${m.text.trim()}\n</material>`).join('\n\n')}\n\n${x.points ? `${x.points === 'quotes' ? DIRECT_POINTS_QUOTES_NOTE : DIRECT_POINTS_NOTE}\n\n` : ''}`
    : '';
  const flat = (s: string): string => s.replace(/\s+/g, ' ').trim().toLowerCase();
  // a rule is left out only where the method the writer is SHOWN says it: one past the cut would vanish from both
  const inMethod = flat((x.method ?? '').trim().slice(0, METHOD_SHOWN));
  const rules = (x.rules ?? []).filter((r) => !inMethod.includes(flat(r)) || !inMethod);
  const settled = x.settled?.trim() ? `${x.settled.trim()}\n\n` : '';
  const intent = x.intent?.trim() ? `${x.intent.trim()}\n\n` : '';
  // the draft decides what is argued and in what order; the pieces decide how each part is written
  const draft = x.draft?.trim() ? `Revise the author's draft below. It decides what the piece argues and in what order: preserve its thesis, the order of its argument, its factual claims and its distinctive lines wherever they serve the brief. The author's pieces above decide how it is written: how it opens and closes, its paragraphs and sentences, whether it carries headings at all, its words and its pace. A rough draft's headings, fragments and phrasing are not the author's finished voice. Change the order or replace an argument only when the task expressly calls for it.\n\n<source-draft>\n${x.draft.trim()}\n</source-draft>\n\n` : '';
  const precedence = 'The task sets the audience, the goal and its explicit constraints. The author\'s rules hold wherever they apply. The method settles the editorial decisions the task leaves open. How the piece is written comes from the author\'s pieces above. A request to persuade the reader to act does not require the piece to end by asking them to act.';
  return `${intent}${draft}${material}${methodBlock(x.method)}${rulesBlock(rules)}${precedence}\n\n${settled}The task:\n\n<task>\n${x.task.trim()}\n</task>`;
}

export const ANSWERS_HEAD = 'WHAT THE AUTHOR ANSWERED BEFORE THIS PIECE WAS WRITTEN, in their own words:';

/** Material in finished sentences (core/loop/material-points.ts) is facts to write from; the author's pieces are the voice. */
export const DIRECT_POINTS_NOTE = 'The material above is facts and points to write from, not a voice: say each one the way the author\'s pieces would, in new sentences. Do not reuse its sentences, its stretches of wording or its coined phrases.';
/** The same, where a line the notes quote is someone's words to quote (ATELIER_QUOTES_TO_WRITER=1, off until blind pairs). */
export const DIRECT_POINTS_QUOTES_NOTE = 'The material above is facts and points to write from, not a voice: say each one the way the author\'s pieces would, in new sentences. Do not reuse its sentences or its stretches of wording. A line it gives in quotation marks is someone\'s own words: where it serves the piece, quote it word for word, in quotation marks.';

/** With --voice-select, where the request takes the author's voice only (core/direct/route.ts): told to the writer. */
export const VOICE_ONLY_NOTE = 'The person brings their own content and its shape. Write it in the author\'s voice, as their pieces sound: their register, their phrasing, their pace, how they open and close. Keep the order, the sections and the argument of the person\'s material; do not take the structure, the sections, the examples or the argument of the author\'s pieces, and do not let the piece read as a version of any of them.';

/**
 * ONE CORRECTION OF LENGTH, AND NOTHING ELSE: asked only where the reviewed piece is outside the length the person
 * stated. A review that came back further from the length used to be thrown away whole, and the first draft shipped
 * unreviewed: the review is the step that fixes what the author would not write.
 */
export function lengthAsk(piece: string, words: number, instruction: string): string {
  return `Here is the piece:

<draft>
${piece.trim()}
</draft>

It is ${words} words. ${instruction} Cut repetition until it fits; never shorten a sentence by cutting what it says. Change nothing else: its voice, its order, its facts and the author's own account stay as they are.

Return only the full piece, in Markdown, starting with its title if it has one.`;
}

/**
 * ONE CORRECTION OF THE RULES A REVIEW BROKE, AND NOTHING ELSE. A rule that is about the whole piece (three paragraphs a
 * section at most, a count of dashes) is not mended by rewriting the sentences that break it; the reviewed piece was
 * then thrown away for the first draft (3 runs of 21, a study of 11 Dec), and the review is where the author's habits
 * are fixed. Asked once, on the reviewed piece; kept only where code then finds the rules held.
 */
export function rulesAsk(piece: string, broken: readonly { readonly rule: string; readonly found?: string }[]): string {
  return `Here is the piece:

<draft>
${piece.trim()}
</draft>

It breaks ${broken.length === 1 ? 'this rule of the author\'s' : 'these rules of the author\'s'}:
${broken.map((b) => `- ${b.rule.replace(/\s+/g, ' ').trim()}${b.found?.trim() ? ` (found: ${b.found.replace(/\s+/g, ' ').trim().slice(0, 300)})` : ''}`).join('\n')}

Change the piece so each one holds, with the smallest change that does it. Change nothing else: its voice, its order, its length, its facts and the author's own account stay as they are.

Return only the full piece, in Markdown, starting with its title if it has one.`;
}

/**
 * WHAT CODE COUNTED ON THE DRAFT, SAID TO THE ONE REVIEW. The rules code counts were read after the review, so a rule the
 * draft broke cost a further call to mend. They are counted on the draft first, at no call, and the review is told which
 * it breaks, with what was found. Only those: naming the rules the draft already holds as well doubled what the review
 * was asked (8 asks to 16 on a traced run, 11 Dec) and the pieces read less like the author. The later correction
 * (`rulesAsk`) stays, for a review that breaks a rule the draft held.
 */
export function countedNote(broken: readonly { readonly rule: string; readonly found?: string }[]): string {
  const line = (t: string): string => t.replace(/\s+/g, ' ').trim().slice(0, 200);
  return broken.length ? `The draft breaks ${broken.length === 1 ? 'this rule' : 'these rules'} of the author's, by count. Make ${broken.length === 1 ? 'it' : 'each'} hold:\n${broken.map((b) => `- ${line(b.rule)}${b.found?.trim() ? ` (found: ${line(b.found)})` : ''}`).join('\n')}` : '';
}

/** The user turn that asks for the first draft. */
export const DRAFT_ASK = 'Write the piece now. Return only the piece, in Markdown, starting with its title if it has one.';

/** The person's corrections, as the review reads them: at most this many, newest first. */
export const EDITS_SHOWN = 8;

/** The review of `draft`, THE SMALLEST REVISION: fix only what the author would not write (a review asked to check and
 *  revise rewrote 77% of lines and added polish, maxims and sections). No list of banned moves. */
export function reviewAsk(draft: string, x: Pick<DirectInput, 'material' | 'edits' | 'rules' | 'method'> & { readonly style?: string; readonly answered?: boolean; readonly noStory?: boolean; readonly storyGiven?: boolean; readonly revision?: boolean; readonly length?: string }): string {
  const from = [x.revision ? 'the source draft' : '', x.material.length ? 'the material' : '', x.answered ? 'the author\'s answers' : '', 'the task'].filter(Boolean);
  const sources = from.length > 1 ? `${from.slice(0, -1).join(', ')} and ${from[from.length - 1]}` : from[0];
  const edits = (x.edits ?? []).slice(0, EDITS_SHOWN);
  const corrections = edits.length
    ? `\n\nThe person corrected earlier drafts written for them like this. Where the draft does the same kind of thing, make the same kind of change:\n\n${edits.map((e) => `- "${e.before.trim().slice(0, 300)}"${e.after.trim() ? ` became "${e.after.trim().slice(0, 300)}"` : ' was cut'}`).join('\n')}`
    : '';
  return `Here is your draft:

<draft>
${draft.trim()}
</draft>

Read it as the author of the pieces above would. Fix anything they would not write${x.method?.trim() ? ', anything that goes against their method' : ''}${rulesBlock(x.rules) ? ', anything that breaks one of the author\'s rules (each one must hold)' : ''}, any figure, name or story that does not come from ${sources}${x.noStory ? ' (the author gave no story of their own: take out anything told as something they or their team lived, did, saw, measured or said that is not given)' : ''}${x.storyGiven ? ' (the author\'s story is theirs as they told it: take out any event, person, number, result, reaction, feeling or habit of theirs added to it that they did not say; and any other sentence saying what the author or their team did, saw, heard, thought, felt, used to do or have often seen that is not given is put as the general case or as the reader\'s, or taken out)' : ''}, and any claim made stronger than ${from.length > 1 ? 'these support' : 'it supports'} (work given as planned, in progress, tried or built to do something said as done or as what it does; a hedge or a limit dropped). Change only what needs changing; leave the rest of the draft as it is.${x.revision ? ' Preserve the source draft’s argument, sequence and personal facts. Keep distinctive wording where it suits the voice. Adjust phrasing, including unnecessary first person, while keeping who actually did what clear.' : ''}${x.length ? ` ${x.length} Cut repetition where it is long. Where it is short, add only a point the material gives that the draft leaves out; never make a sentence longer to add words. Preserve the required points${x.noStory ? '' : ' and the facts of the author’s story'}.` : ''}${corrections}${x.style?.trim() ? `\n\n${x.style.trim()}` : ''}

Return only the full revised piece, in Markdown, starting with its title if it has one.`;
}
