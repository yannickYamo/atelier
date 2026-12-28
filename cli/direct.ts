// cli/direct.ts — THE DIRECT WRITER: THE AUTHOR'S PIECES, THE MATERIAL, THE TASK, A DRAFT, ONE SELF-REVIEW.
//
// The default way a skill built from someone's pieces writes (cli/commands/invoke.ts sends a run here; `--pipeline
// legacy` keeps the compiled path). In every blind test since September the compiled path (rules, a plan, method steps,
// moves, repair) lost to the plainest arm: the author's posts of the kind asked for pasted whole, the material, the task,
// then one self-review against the same posts. So the run starts from that, and adds only what Atelier knows that a
// paste does not:
//
//   1. which pieces: a reading of the request against the skill's catalogue (core/direct/route.ts), so a comparison is
//      written from comparisons and an essay from essays; the person's kept pieces are in the catalogue (`atelier keep`);
//   2. the draft, written as prose at the effort asked (default high), with no tool forced and no rule served;
//   3. one self-review with the same pieces, the material and the task, and the person's own earlier corrections;
//   4. the checks: a rule the person stated and required is shown to the writer in their words, and a sentence of the
//      reviewed piece that still breaks one is rewritten, that sentence only (`atelier verify --repair`'s repair); the
//      rest (a specific not in what was given, a habit read off the pieces) is listed beside the piece and changes
//      nothing. The record's delivery decides the exit, as on every run; nothing is blanked or refused.
//
// The record is the one every run writes (core/loop/run-once.ts, `runOnce`), with `direct` saying what was shown and
// who chose it, so `atelier report`, `rate`, `fix` and `keep` read it as any other run.

import { STORY_FOLLOW_UP } from '../core/direct/story.js';
import { STRENGTH_READ, STRENGTH_MAX, GIVEN_MIN_CHARS, PIECE_READ_MAX } from '../core/direct/strength.js';
import { MEND_GIVEN } from '../core/direct/mend.js';
import { STYLE_READ, STYLE_ANSWERS_MAX, styleGroups, styleItems, answerItems, styleNote, styleLines, type StyleReading } from '../core/direct/style.js';
import * as store from '../core/state/store.js';
import { sha } from '../core/state/receipt.js';
import { readContext } from '../core/inference/reading.js';
import { spend, processSpentUsd, processSpendByPurpose, spendBetween, withInferenceLimits, widenInferenceLimits, inferenceLimits, GenerationIncomplete, declined, type Budget, type InferenceClient } from '../core/inference/client.js';
import { resolveProvenance } from '../core/fidelity/provenance.js';
import { DEFAULT_SETTINGS, type ImplementationSettings } from '../core/fidelity/types.js';
import { inferredLines } from '../core/loop/inferred.js';
import { statedLength, statedBounds, heldBounds, inWords, notHeldBecause } from '../core/intake/length.js';
import { wordsWritten } from '../core/eval/size.js';
import type { RuntimeBinding } from '../core/runtime/binding.js';
import type { SkillVersion, StandardVersion, DirectRecord, RepairRecord, InvocationSettings, LatitudeLevel, InferredItem } from '../core/state/canonical-state.js';
import { runOnce, draftMaxTokens, type Written } from '../core/loop/run-once.js';
import { workField, workRecord } from '../core/loop/work-field.js';
import { catalogueOf, lexicalOrder, titleOf, withinBudget, withoutPassages, buildOf, buildGapNote, shapeOf, PIECE_BUDGET_CHARS, type Piece } from '../core/direct/pieces.js';
import { PIECE_ROUTE, voiceOnly, type Route } from '../core/direct/route.js';
import { piecesBlock, taskBlock, DRAFT_ASK, reviewAsk, lengthAsk, rulesAsk, countedNote, EDITS_SHOWN, writerRules, ANSWERS_HEAD, VOICE_ONLY_NOTE } from '../core/direct/prompt.js';
import { sentencesOf } from '../core/observers/text.js';
import { correctionsOf } from '../core/direct/kept.js';
import { EDITOR_QUESTIONS, EDITOR_KINDS, EDITOR_LABEL, ALSO_ID, NO_STORY_NOTE, STORY_AS_TOLD_NOTE, editorNote, askOf, storyMissing, storyGiven, type EditorReading, type EditorInput, type EditorDecision, type EditorKind } from '../core/direct/questions.js';
import { cardLine, cardSaid, type PurposeCard } from '../core/direct/card.js';
import { writtenAsSentences, copiedRecord, finishedSentences } from '../core/loop/material-points.js';
import { NOTES_AS_FACTS } from '../core/direct/facts.js';
import { COPIED_LINE } from '../core/loop/run-repair.js';
import { readAnswers, pickedOption, materialShown, type Question } from '../core/loop/questions.js';
import { JUST_WRITE, questionsJson } from './prewrite.js';
import { createInterface } from 'node:readline/promises';
import { createWriteStream } from 'node:fs';
import { learnedShape, steeredShape, removeShapeExtras } from '../core/loop/shape-steer.js';
import { checkDraftAsync, refineToStandard, REPAIR_PASSES, CLAIMS_TO_CHECK, READER_REPORT, INCONCLUSIVE, PUBLIC_FACTS } from '../core/loop/run-repair.js';
import { supportIsIn, numbersIn } from '../core/loop/claim-extract.js';
import type { Span } from '../core/observers/registry.js';
import { planFor } from '../core/plan/execution-plan.js';
import { buildRunEval } from './eval-run.js';
import { putEval } from '../core/state/eval-store.js';
import type { EvalSummary } from '../core/eval/summary.js';
import type { Entry } from '../core/eval/record.js';
import { acts, type VerifyReport } from '../core/observers/verify.js';
import { recordHead } from '../core/eval/certificate.js';
import { checksFor } from './checks.js';
import { contextReaderClient, contextReaderModel, evidenceReaderClient, evidenceReaderModel, driftReaderClient, driftReaderModel, claimReaderClient, claimReaderModel, inferenceTrace, clientAndBinding, flag, numericFlag, argv, progress } from './runtime.js';
import { asText } from '../core/discovery/text.js';
import type { Voice } from '../core/compiler/voice.js';
import { pointsWithRates } from '../core/compiler/moves.js';
import { groundCarried, carriedClaims } from '../core/loop/grounding.js';
import { houseLines } from '../core/loop/carry-over.js';
import { releaseFor } from './fidelity.js';
import { readFidelity } from '../core/fidelity/profile.js';
import { typicalityOf } from '../core/fidelity/typicality.js';
import type { FidelityRecord } from '../core/fidelity/types.js';
import { grammarListed, toCheckList } from '../core/observers/grammar.js';
import { totalsOff, totalsLine } from '../core/observers/totals.js';import { howHeld } from './how-held.js';
import { methodReading, methodLine } from '../core/eval/obligations.js';








/** How a record says the review's piece was set aside for breaking a rule; `atelier run` says it beside the piece. */
const REVIEW_BROKE = 'it broke a rule the draft held';
export const DIRECT_VERSION = '1';
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
type Effort = (typeof EFFORTS)[number];
/** The token ceiling of a prose call: thinking at high effort counts against it, as it did for the baseline (32,000). */
export const DIRECT_MAX_TOKENS = 32_000;
/** The ceiling a prose call is sent with: `--max-tokens` where the person set one (a backend with a lower limit), else at least DIRECT_MAX_TOKENS. */
export const directMaxTokens = (): number => (flag('--max-tokens') !== undefined ? draftMaxTokens() : Math.max(draftMaxTokens(), DIRECT_MAX_TOKENS));
/** What one prose call is held to before it is sent: a long piece at high effort, not the cap of a run. */
const PROSE_ESTIMATE_USD = 0.25;

/**
 * The pieces a skill holds to write from: every piece it was built from, else the pieces it serves, else the one example
 * it was built from. A skill built from a single example (a pricing memo, a launch brief) stores it as its exemplar and no
 * pieces: the direct writer refused it ("holds none of the author's pieces") and every such run took the compiled path.
 */
export function builtPieces(voice: Voice | null, exemplar: { text: string; request?: string } | null = null): { text: string; request: string | null }[] {
  if (voice?.wholePieces?.length) return [...voice.wholePieces];
  const served = voice?.pieces ?? [];
  const req = voice?.pieceRequests ?? [];
  const guard = (voice?.guardPieces ?? []).filter((g) => !served.includes(g));
  const held = [...served.map((t, i) => ({ text: t, request: req[i] ?? null })), ...guard.map((t) => ({ text: t, request: null }))];
  return held.length || !exemplar?.text.trim() ? held : [{ text: exemplar.text, request: exemplar.request?.trim() ? exemplar.request : null }];
}

/**
 * WHETHER A RUN GOES THE DIRECT WAY. A skill that writes documents from pieces, with no output contract, not held strict,
 * and not asked for another path. `null` when it does; otherwise why not, said on the record of the compiled run.
 */
export function directWhyNot(x: { voice: Voice | null; std: StandardVersion | null; contract: boolean; strict: boolean; held?: LatitudeLevel | null;
  /** the one example a skill was built from, where it holds no pieces */
  exemplar?: { text: string; request?: string } | null;
  /** a note `atelier evolve` adopted: only the compiled path serves it, or says it no longer applies */
  carried?: boolean;
  /** a short piece from a long-form standard (`--limit`, a short `--class`): its limit and bands are the compiled path's */
  shortForm?: boolean;
  /** the skill's release settings (`atelier fidelity --set`): what the owner turned on that only the compiled path runs */
  settings?: Partial<ImplementationSettings> | null;
  /** the judgement reader holds VETO on some rule, earned on the owner's labels (core/taste/calibration.ts) */
  vetoEarned?: boolean }): string | null {
  const asked = flag('--pipeline');
  if (asked !== undefined && asked !== 'direct' && asked !== 'legacy') throw new Error(`--pipeline takes direct or legacy; got "${asked}".`);
  if (asked === 'legacy') return 'asked for the compiled path (--pipeline legacy)';
  if (argv.includes('--deep')) return 'a deep run takes the compiled path';
  // A SETTING THE OWNER TURNED ON FOR THE SKILL IS ASKED AS THE FLAG IS. Read only from the typed flag, a skill set to
  // mode=deep ran plain on every run, said nowhere. Only what is off until turned on routes: the release's default
  // drafts are the compiled path's own, not a choice.
  const forced = asked === 'direct';
  const set = forced ? null : releaseOnly(x.settings ?? null);
  if (set) return `the skill's release sets ${set}, which the compiled path runs`;
  if (x.contract) return 'the skill has an output contract';
  if (!x.std) return 'the skill has no standard';
  // A RULE YOUR LABELS QUALIFIED THE JUDGEMENT READER TO BLOCK blocks where that reader runs: the compiled path. On the
  // direct path it was read by nothing that could act, and nothing said so.
  if (x.vetoEarned && !forced) return 'a rule your labels qualified the judgement reader to hold is read on the compiled path';
  if (x.carried && !forced) return 'a note atelier evolve adopted for this skill is served by the compiled path';
  // as typed either way: `--drafts 3` and `--drafts=3` (the second was missed, and such a run went direct)
  const compiledOnly = COMPILED_FLAGS.find((f) => argv.some((a) => a === f || a.startsWith(`${f}=`)));
  if (compiledOnly) return `${compiledOnly} is read by the compiled path`;
  // Strict delivery refuses what does not conform; the direct path never refuses, so not even --pipeline direct takes it.
  if (x.strict) return 'strict delivery holds the compiled path';
  if (x.shortForm) return 'a short piece from a long-form standard takes the compiled path';
  // A SKILL HELD STRICT IS WRITTEN THE DIRECT WAY, with its checks held at that level (`held`, below): a firm sentence in
  // a method note made the whole skill strict, and every piece of it was then written by the older engine, said nowhere.
  if (!forced && x.voice?.form === 'REPLY') return 'a skill that answers takes the compiled path';
  if (builtPieces(x.voice, x.exemplar ?? null).length < 1) return 'the skill holds none of the author\'s pieces';
  return null;
}

/** A PARAGRAPH LENGTH IS LAYOUT, NOT TASTE (the owner, 25 Nov): on this path it is shown to the writer and never holds the piece. */
export const layoutGuides = (std: Pick<StandardVersion, 'requirements'> | null): Map<string, string> =>
  new Map((std?.requirements ?? []).filter((r) => r.measurement?.observer === 'PARAGRAPH_LENGTH').map((r) => [r.requirementId, 'a paragraph length guides the writer here and never holds the piece']));

/** The first setting of a release that is off until the owner turns it on and that only the compiled path runs, as `key=value`. */
export function releaseOnly(s: Partial<ImplementationSettings> | null): string | null {
  if (!s) return null;
  // more drafts than the compiled path's default of two are a choice the direct writer (one draft, one review) cannot run
  const on: [string, unknown][] = [['mode', s.mode], ['voice', s.voice], ['selection', s.selection], ['context', s.context], ['nearness', s.nearness], ['moves', s.moves === 'serve' ? 'serve' : undefined],
    ['drafts', typeof s.drafts === 'number' && s.drafts > DEFAULT_SETTINGS.drafts ? s.drafts : undefined]];
  const hit = on.find(([, v]) => v !== undefined && v !== null);
  return hit ? `${hit[0]}=${String(hit[1])}` : null;
}

/** Flags only the compiled path reads: given one, a run takes that path, and says so. */
export const COMPILED_FLAGS = ['--voice', '--register', '--structure', '--until-typical', '--until-author', '--shape-rounds', '--fidelity', '--try-release',
  '--drafts', '--sections', '--select', '--context', '--nearness', '--moves', '--taste', '--placeholders', '--strict', '--graded', '--set-aside',
  // a fix replayed as a whole new piece (`atelier fix`): the complaint and what earlier fixes took out are the compiled path's
  '--correcting', '--corrections-of', '--fix-of',
  // a candidate release is measured against the package it was compiled to, which the direct writer never serves
  '--candidate', '--limit'] as const;

export interface DirectContext {
  readonly L: store.StoreLayout;
  readonly sv: SkillVersion;
  readonly std: StandardVersion;
  readonly name: string;
  readonly asked: string;
  readonly material: readonly { readonly name: string; readonly text: string }[];
  readonly client: InferenceClient;
  readonly binding: RuntimeBinding;
  readonly say: (line: string) => void;
  readonly detail: (line: string) => void;
  /** when the run started, for the evaluation's duration */
  readonly started: number;
  /** what the run was configured with, as every run records it (cli/commands/invoke.ts, `settingsFor`): the certificate, the flags, a test run's mark */
  readonly settings: (checks: ReturnType<typeof checksFor>, maxTokens: number) => InvocationSettings;
  /** what the process had spent when the run began: the run's cost is everything after it */
  readonly spentBefore: number;
  /**
   * The level the request holds this run at, where it is stricter than the skill's ("use only these figures"): the run
   * stays direct, and the claim check is held at that level, so a figure nothing given holds has its sentence rewritten
   * and, if it stays, blocks the piece. Read twice there, as a check that can act always is.
   */
  readonly held?: LatitudeLevel | null;
  /** a person at a terminal: the editor's questions are asked there; everywhere else they are returned, unanswered */
  readonly interactive: boolean;
  /** how a line is read from the person (a test passes its own) */
  readonly read?: (prompt: string) => Promise<string>;
}

/**
 * WHERE A QUESTION IS WRITTEN. At a terminal it is stderr, so stdout stays the work. Under `atelier run`, which reads this
 * process's two streams whole, it is the descriptor `run` handed down for it (ASK_FD): the person's own terminal.
 */
export const ASK_FD = 'ATELIER_ASK_FD';
let askStream: NodeJS.WritableStream | null = null;
export const askOut = (): NodeJS.WritableStream => {
  const fd = Number(process.env[ASK_FD]);
  if (!Number.isInteger(fd) || fd < 3) return process.stderr;
  // a descriptor that is not there (the variable inherited from another shell) must never end a run
  return askStream ??= createWriteStream('', { fd, autoClose: false }).on('error', () => { /* nothing to ask on: the run goes on */ });
};
/** Asked from `atelier run` at a terminal: the questions come before the draft, in the one run. */
export const askedByRun = (): boolean => { const fd = Number(process.env[ASK_FD]); return Number.isInteger(fd) && fd >= 3; };
/** A line read from the person at the terminal; the prompt goes beside the work, never in it. */
async function askLine(prompt: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: askOut() });
  // the keyboard closed (Ctrl-D) is "just write it": the piece is written with the suggested answers, never dropped
  const closed = new Promise<string>((done) => { rl.once('close', () => { done('just write it'); }); });
  try { return (await Promise.race([rl.question(prompt), closed])).trim(); } finally { rl.close(); }
}

/** A kept editor reading, only where every question in it is whole: anything else is read again. */
export const keptReading = (x: unknown): { value: EditorReading; by: string } | null => {
  const r = x as { value?: { decisions?: unknown; questions?: unknown }; by?: unknown } | null;
  const qs = r?.value?.questions;
  if (!r || typeof r.by !== 'string' || !Array.isArray(r.value?.decisions) || !Array.isArray(qs)) return null;
  const whole = (q: unknown): boolean => { const o = q as Record<string, unknown> | null; return !!o && typeof o.id === 'string' && typeof o.ask === 'string' && typeof o.default === 'string' && Array.isArray(o.options) && o.options.every((v) => typeof v === 'string'); };
  return qs.every(whole) ? { value: r.value as EditorReading, by: r.by } : null;
};

/** What the editor's questions settled: the note the writer reads, the questions, and the person's answers. */
export interface Asked { readonly note: string; readonly questions: readonly Question[]; readonly answers: readonly { readonly id: string; readonly answer: string }[]; readonly by: string
  readonly stated?: readonly { readonly id: string; readonly answer: string }[];
  /** the questions the person left to the writer (enter): settled, so not listed as open */
  readonly passed?: readonly string[];
  /** a follow-up to a thin story was asked at the terminal (core/direct/story.ts) */
  readonly followUp?: true;
  /** "just write it" was typed at the story question: left to the writer, as enter leaves it */
  readonly storySkipped?: true }

/** The card told to the editor: one read with nothing grounded tells nothing. */
const cardOf = (L: store.StoreLayout): PurposeCard | null => { const c = store.getCard(L); return c && cardLine(c) ? c : null; };

const labelOf = (id: string): string => EDITOR_LABEL[id as EditorKind] ?? id;
/**
 * THE BRIEF BEFORE THE DRAFT, as the person sees it: each field stated (with where), answered, or open with its question
 * and options. A field not needed for this piece is not shown.
 */
export function briefLines(decisions: readonly EditorDecision[], answers: readonly { readonly id: string; readonly answer: string }[]): string[] {
  const clip = (t: string): string => { const x = t.replace(/\s+/g, ' ').trim(); return x.length > 64 ? `${x.slice(0, 63).trimEnd()}…` : x; };
  const lines: string[] = []; const shown: [string, string][] = [];
  for (const kind of EDITOR_KINDS) {
    const d = decisions.find((x) => x.kind === kind);
    const a = answers.find((x) => x.id === kind);
    const said = a ? a.answer : d?.stated && d.quote ? d.quote : '';
    if (said) shown.push([labelOf(kind), clip(said)]);
  }
  // the labels line up on the longest one shown ("Your story" beside "Point")
  const w = Math.max(6, ...shown.map(([l]) => l.length));
  lines.push(...shown.map(([l, t]) => `  ${l.padEnd(w)} ${t}`));
  return lines.length ? ['Before I write, here is what I have:', ...lines] : [];
}

/** One open question as asked: the question, its options on one line, and what enter does. */
export function questionPrompt(q: { readonly id: string; readonly ask: string; readonly options: readonly string[]; readonly default: string }): { head: string; prompt: string } {
  const letters = q.options.map((o, i) => `${String.fromCharCode(97 + i)}) ${o}`).join('\n  ');
  const def = q.options.indexOf(q.default);
  return { head: `${labelOf(q.id)}: ${q.ask}${letters ? `\n  ${letters}` : ''}`,
    prompt: def >= 0 ? `  enter for ${String.fromCharCode(97 + def)}, or your own words: ` : '  your words, or enter to skip: ' };
}

/**
 * THE EDITOR'S QUESTIONS (core/direct/questions.ts): the point, the goal, the proof and the reader, asked only where
 * nothing given states them, three at most. At a terminal each is asked once (a letter, the person's own words, enter
 * for the suggestion, "just write it" for the rest); elsewhere they are returned and the piece is written without them:
 * no suggestion the person did not see reaches the writer. Answers belong to the request they were given for and are
 * used on every later run of it; --answers gives them off a terminal. --no-questions reads nothing.
 */
export async function editorQuestions(c: Pick<DirectContext, 'L' | 'asked' | 'material' | 'interactive' | 'read' | 'say'>, method: string, kind: string | null = null, habits: EditorInput['habits'] = []): Promise<Asked> {
  if (argv.includes('--no-questions')) return { note: '', questions: [], answers: [], by: 'off' };
  // AN EDITOR'S ANSWER BELONGS TO THE PIECE IT WAS GIVEN FOR. The one idea of last week's post is not this one's: read
  // across requests, an answer counted as "stated" for the next piece, which was then neither asked nor told it.
  // The piece is the request with what was given for it: the same words asked over other notes are another piece.
  const forRequest = c.material.length ? sha(JSON.stringify([c.asked.trim(), materialShown(c.material)])) : sha(c.asked.trim());
  // An answer kept for one request (`for`) is this request's only. One kept with none is the skill's (the compiled
  // path's kinds); an editor kind kept with none predates answers per request and is left out.
  const all = store.getTold(c.L);
  const told = all.filter((t) => t.for === undefined ? !(EDITOR_KINDS as readonly string[]).includes(t.id) && t.id !== ALSO_ID : t.for === forRequest);
  const input = { request: c.asked, material: materialShown(c.material), method, told, kind, card: cardOf(c.L), habits };
  // THE SAME INPUT ASKS THE SAME QUESTIONS: a model's reading is kept under the hash of what it read (store.ts, getEditorReading).
  // An answer given for this request is not part of the key: keyed on it, the next run read again, the questions came back
  // under new ids, and the answers given to the first run's ids were dropped.
  const key = sha(JSON.stringify([EDITOR_QUESTIONS.version, evidenceReaderModel(), input.request, input.kind, input.card ?? null, input.material, input.method, told.filter((t) => t.for !== forRequest).map((t) => [t.id, t.answer]), habits]));
  const kept = keptReading(store.getEditorReading(c.L, key));
  const decided = kept ??
    await readContext(EDITOR_QUESTIONS, input, evidenceReaderClient(), evidenceReaderModel(), { spentUsd: 0, capUsd: 0.08, maxCalls: 1 }, 'other');
  if (!kept && decided.by === 'model') store.putEditorReading(c.L, key, { value: decided.value, by: decided.by });
  // a reading that could not be made asks nothing, and says so: silence here read as "nothing was open"
  if (!kept && decided.by !== 'model') c.say(`(the editor's questions were not read: ${('why' in decided ? decided.why : undefined) ?? 'no model'}; none is asked)`);
  const questions = decided.value.questions;
  const { answers: given, said } = readAnswers(flag('--answers'), questions, [...new Set([...EDITOR_KINDS, ...questions.map((q) => q.id)])], false);
  for (const s of said) c.say(s);
  const answers: { id: string; answer: string }[] = [];
  // WHAT THE PERSON ANSWERED FOR THIS SAME REQUEST ON AN EARLIER RUN IS STILL THEIRS: it reaches the writer again, asked
  // or found stated in it, and is never asked twice. Their answer now, where they give one, is the one that counts.
  const mine = told.filter((t) => t.for === forRequest);
  const before = new Map(mine.map((t) => [t.id, t.answer]));
  // what an earlier answer decides, kept with it: a decision answered once is settled, so this reading no longer asks it
  const aboutBefore = mine.filter((t) => t.about).map((t) => ({ id: t.id, about: t.about, ask: t.ask }));
  // an empty answer kept is "you decide", given at an earlier run: settled, not asked again, nothing told
  const passed = new Set<string>();
  let followUp = false; let skipped = false;
  for (const q of questions) { const g = given.get(q.id) ?? before.get(q.id); if (g === '') passed.add(q.id); else if (g !== undefined) answers.push({ id: q.id, answer: g }); }
  // AT A TERMINAL, ONE BRIEF, THEN ONE PROMPT PER OPEN QUESTION: what was read is shown so the person sees it was
  // understood, and only what is open waits for them. Enter takes the suggestion, and it is theirs: they saw it and
  // chose it. Where there is none (the record), enter leaves it to the writer.
  const openNow = questions.filter((q) => !answers.some((a) => a.id === q.id) && !passed.has(q.id));
  // what was understood is said back with or without an open question: no prompt, no step of its own
  const brief = c.interactive ? briefLines(decided.value.decisions, answers) : [];
  if (brief.length) askOut().write(`\n${brief.join('\n')}\n`);
  if (c.interactive && openNow.length) {
    const read = c.read ?? askLine;
    let rest = false;
    for (const q of openNow) {
      const p = questionPrompt(q);
      askOut().write(`\n${p.head}\n`);
      const typed = await read(p.prompt);
      // "just write it" at the story question leaves it to the writer, as enter does: said under the piece
      if (JUST_WRITE.test(typed)) { rest = true; if (q.id === 'record') skipped = true; break; }
      if (typed.trim()) answers.push({ id: q.id, answer: pickedOption(q.options, typed) });
      else if (q.default) answers.push({ id: q.id, answer: q.default });
      else passed.add(q.id);
      // A STORY TOO THIN TO WRITE FROM GETS ONE FOLLOW-UP (core/direct/story.ts). It is the story question asked further,
      // not a question of its own: counted against the three, it never fired where the story is asked last, after the
      // point and the goal. What they add is the same story, kept under the same id, told to the writer as one answer.
      if (q.id === 'record' && typed.trim()) {
        const thin = await readContext(STORY_FOLLOW_UP, { ask: q.ask, answer: typed.trim(), request: c.asked }, contextReaderClient(), contextReaderModel(), { spentUsd: 0, capUsd: 0.01, maxCalls: 1 }, 'other');
        if (thin.by === 'model' && !thin.value.specific && thin.value.followUp) {
          askOut().write(`\n${thin.value.followUp}\n`);
          const more = await read('  your words, or enter to skip: ');
          followUp = true;
          if (JUST_WRITE.test(more)) { rest = true; break; }
          if (more.trim()) { const i = answers.findIndex((a) => a.id === 'record'); answers[i] = { id: 'record', answer: `${answers[i].answer} ${more.trim()}` }; }
        }
      }
    }
    if (!rest) {
      const more = await read('\nAnything else? Say it, or enter to write: ');
      if (more.trim() && !JUST_WRITE.test(more)) answers.push({ id: ALSO_ID, answer: more.trim() });
    }
  }
  // an answer for a kind this run did not ask (a field, a compiled-path kind) still counts; a decision of another
  // reading's naming has no question here to say what it decides, so it is not told
  // (an empty answer is "you decide", kept from an earlier reading: nothing to tell, and never said as settled)
  for (const [id, answer] of [...given, ...before]) if (answer !== '' && !questions.some((q) => q.id === id) && (askOf(id) !== null || aboutBefore.some((b) => b.id === id)) && !answers.some((a) => a.id === id)) answers.push({ id, answer });
  const at = new Date().toISOString();
  // every answer to this reading's questions belongs to this request; a compiled-path kind given here stays the skill's
  // and so do words added after them: kept as the skill's, they changed the next reading's key and reached other requests
  const ofThisPiece = (id: string): boolean => (EDITOR_KINDS as readonly string[]).includes(id) || id === ALSO_ID || questions.some((q) => q.id === id);
  store.addTold(c.L, [...answers, ...[...passed].map((id) => ({ id, answer: '' }))].filter((a) => before.get(a.id) !== a.answer).map((a) => ({ id: a.id, ask: questions.find((q) => q.id === a.id)?.ask ?? askOf(a.id) ?? a.id, answer: a.answer, at, ...(ofThisPiece(a.id) ? { for: forRequest } : {}), ...(questions.find((q) => q.id === a.id)?.about ? { about: questions.find((q) => q.id === a.id)?.about } : {}) })));

  const open = questions.filter((q) => !answers.some((a) => a.id === q.id) && !passed.has(q.id));
  if (answers.length) c.say(`Settled before writing, in your words: ${answers.map((a) => a.id).join(', ')}.`);
  if (open.length) {
    c.say(`Open before writing (${open.length}), decided by the writer this time: ${open.map((q) => `${q.id}: ${q.ask}`).join(' ')}`);
    c.say(`  To answer, run again with --answers "${open.map((q) => `${q.id}=<${q.options.length ? 'letter or ' : ''}your words>`).join(',')}"${open.filter((q) => q.options.length).map((q) => ` (${q.id}: ${q.options.map((o, i) => `${String.fromCharCode(97 + i)}) ${o}`).join('; ')})`).join('')}.`);
  }
  const stated = decided.value.decisions.flatMap((d) =>
    d.stated && d.quote && !answers.some((a) => a.id === d.kind) ? [{ id: d.kind, answer: d.quote }] : []);
  return { note: editorNote([...answers, ...stated], [...questions, ...aboutBefore]), questions, answers, stated, by: decided.by, passed: [...passed], ...(followUp ? { followUp: true as const } : {}), ...(skipped ? { storySkipped: true as const } : {}) };
}

const asEffort = (x: string | undefined): Effort => {
  if (x === undefined) return 'high';
  if (!(EFFORTS as readonly string[]).includes(x)) throw new Error(`--effort takes ${EFFORTS.join(', ')}; got "${x}".`);
  return x as Effort;
};

/** One prose call: the pieces cached, the task beside them, `ask` as the turn. */
async function prose(client: InferenceClient, budget: Budget, stable: string, variable: string, ask: string, effort: Effort, tool: string, maxTokens: number): Promise<Written> {
  const temperature = flag('--temperature') === undefined ? undefined : Number(flag('--temperature'));
  const write = () => spend(budget, PROSE_ESTIMATE_USD, async () => {
    const res = await client.complete({ stableBlock: stable, variableBlock: variable, userMessage: ask, toolName: tool, toolDescription: 'Write the piece.',
      schema: { type: 'object', properties: { piece: { type: 'string' } }, required: ['piece'] }, maxTokens, plain: { effort }, cacheVariableBlock: variable.length >= 4096 && !argv.includes('--no-review'),
      ...(temperature === undefined ? {} : { temperature }) });
    return { value: res, cost: res.cost, usage: res };
  }, 'writing');
  let r: Awaited<ReturnType<typeof write>>;
  for (let attempt = 1; ; attempt++) {
    try { r = await write(); break; } catch (error) {
      if (!declined(error) || attempt >= 3) throw error;
      if (attempt === 1) process.stderr.write('(the model declined to write this; asked again.)\n');
    }
  }
  // A reply that wraps the piece in a work field is the field; prose with none is the piece whole.
  const field = workField(asText((r.json as { piece?: unknown } | null)?.piece));
  const piece = field.text.trim();
  if (!piece) throw new Error('the model returned no text for the piece');
  return { piece, reportedModel: r.modelId || null, schemaSent: {}, servedTask: variable, temperatureSent: r.temperatureSent ?? null, work: workRecord(field) };
}

/** A prose call that stopped at its token limit, on the record: which stage, the limit it had, what it wrote, the limit it was sent again with. */
export interface CutShort { readonly stage: 'draft' | 'review'; readonly limit: number; readonly outputTokens: number | null; readonly ms: number; readonly again: number }

/**
 * A PIECE THAT RAN OUT OF ROOM IS WRITTEN ONCE MORE WITH TWICE THE ROOM. The limit is sized from the length asked, and
 * thinking spends from it too: a 2,100-word piece stopped at 8,978 tokens with 1,584 words written, and the run ended with
 * nothing (a field run of 17 Dec; the same brief on the same limit had finished the day before). Sent again at twice the
 * limit, up to the ceiling, at the same effort; where the limit cannot grow (the person set it, or it is the ceiling),
 * at low effort, which thinks less. Once: a second stop ends the run as before, with what it spent said. Each call is
 * paid through the run's budget, so the person's cost cap holds over both.
 */
async function roomy(write: (tokens: number, effort: Effort) => Promise<Written>, stage: CutShort['stage'], initial: number, effort: Effort, again: Effort | null, cut: (x: CutShort) => void): Promise<Written> {
  const t0 = Date.now();
  try {
    return await write(initial, effort);
  } catch (error) {
    if (!(error instanceof GenerationIncomplete) || error.termination.kind !== 'MAX_TOKENS') throw error;
    const ceiling = directMaxTokens();
    const retry = flag('--max-tokens') !== undefined ? ceiling : Math.min(ceiling, initial * 2);
    cut({ stage, limit: initial, outputTokens: error.outputTokens, ms: Date.now() - t0, again: retry });
    process.stderr.write(`(the ${stage} stopped at its ${initial}-token limit; written again at ${retry}.)\n`);
    return write(retry, again ?? (retry > initial ? effort : 'low'));
  }
}

async function reviewProse(client: InferenceClient, budget: Budget, stable: string, variable: string, ask: string, draft: string, draftTokens: number, effort: Effort, cut: (x: CutShort) => void): Promise<Written> {
  const ceiling = directMaxTokens();
  const initial = flag('--max-tokens') !== undefined ? ceiling : Math.min(ceiling, Math.max(draftTokens, 8192, wordsWritten(draft) * 4 + 4096));
  return roomy((tokens, e) => prose(client, budget, stable, variable, ask, e, 'emit_review', tokens), 'review', initial, effort, 'low', cut);
}

/** The required rules a report finds broken, the claim lines aside (those list what to check; they are no rule of the owner's). */
const brokenOf = (report: VerifyReport): string[] =>
  report.checked.filter((x) => acts(x) && x.result.verdict === 'VIOLATED' && !x.requirementId.startsWith('UNSOURCED')).map((x) => x.requirementId);

/** Every specific the claim check left for the person to check, read off the report's claim lines. */
/** One sentence listed for the person, and the words in it a reader found untraced, where it named them. */
export interface ToCheck { readonly sentence: string; readonly specific: string | null }

/**
 * WHAT IS LISTED BESIDE THE PIECE, FROM WHAT THE CHECKS FOUND. A sentence that is itself in what the person gave (its
 * words in one passage of the material or the request, and every number of it there) is never listed as not given,
 * whichever check raised it: "The CRM holds the deals", copied from the notes, was listed once as a specific to check.
 * Where a reader named the part of the sentence it could not trace, that part is said, so the person reads which words.
 */
const norm = (t: string): string => t.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
export const toCheckOf = (report: Awaited<ReturnType<typeof checkDraftAsync>>, known: string): ToCheck[] => {
  const knownNumbers = new Set(numbersIn(known));
  const given = (t: string): boolean => supportIsIn(t, known) && numbersIn(t).every((n) => knownNumbers.has(n));
  const out: ToCheck[] = [];
  for (const c of report.checked) {
    if (![...LISTED_IDS].includes(c.requirementId) || c.result.verdict !== 'VIOLATED') continue;
    for (const sp of c.result.spans as readonly (Span & { specific?: string })[]) {
      const sentence = sp.text.trim();
      const specific = sp.specific?.trim();
      // A SENTENCE MOSTLY COPIED FROM THE NOTES CAN STILL CARRY A DETAIL THEY LACK: "this afternoon", "every time" added
      // to a line of the notes left most of its words there, and the line was dropped as given. Where the reader named
      // the untraced words, the sentence goes only when those words are in the notes too.
      const namedIsGiven = !specific || specific === sentence || given(specific) || norm(known).includes(norm(specific));
      if (!sentence || (given(sentence) && namedIsGiven) || out.some((x) => x.sentence === sentence)) continue;
      out.push({ sentence, specific: specific && specific !== sentence ? specific : null });
    }
  }
  return out;
};
/**
 * HOW EACH OF THE AUTHOR'S RULES WENT ON THIS PIECE, SAID WITH THE PIECE. The direct run said only the required rules
 * still broken, so a rule held, a check that failed without blocking and a step no check reads were all silent: the
 * method's own checks ("no ask at the end", the headings) looked as though they had never run. Each rule of the standard
 * is said under what was found: held, not held, found by a check not yet qualified on the examples (it blocks nothing),
 * and the steps no check reads, which are the person's to judge.
 */
/** `styleRead`: the steps no check reads were read this run, after the draft (core/direct/style.ts), and are said there. */
const notRunHere = (e: Entry): boolean => e.observation.notRun === true;
export function rulesLines(entries: readonly Entry[], styleRead = false): string[] {
  const own = entries.filter((e) => e.dimension === 'STANDARD');
  if (!own.length) return [];
  const name = (e: Entry): string => { const t = e.statement.replace(/\s+/g, ' ').trim(); return `"${t.length > 60 ? `${t.slice(0, 57)}...` : t}"`; };
  const unq = (e: Entry): boolean => e.reason === 'OBSERVER_UNQUALIFIED';
  const groups: [string, Entry[]][] = [
    ['held', own.filter((e) => e.result === 'PASS')],
    ['not held', own.filter((e) => e.result === 'FAIL')],
    ['a check not yet qualified found it broken (blocks nothing)', own.filter((e) => unq(e) && e.observation.found === 'VIOLATED')],
    ['a check not yet qualified found it held', own.filter((e) => unq(e) && e.observation.found === 'MET')],
    ['a check not yet qualified could not read it', own.filter((e) => unq(e) && e.observation.found === undefined)],
    ['partly checked', own.filter((e) => e.reason === 'PARTLY_CHECKED')],
    // a check that could not run is not checked (the grammar engine switched off, say), never "listed"
    ['not checked: its check could not run', own.filter((e) => e.reason === 'LISTED_FOR_YOU' && notRunHere(e))],
    ['listed for you to read', own.filter((e) => e.reason === 'LISTED_FOR_YOU' && !notRunHere(e))],
    [styleRead ? 'no check reads it: read below, under how you write' : 'no check reads it: yours to judge', own.filter((e) => e.reason === 'NOT_MACHINE_CHECKABLE')],
    ['does not apply to this piece', own.filter((e) => e.result === 'NOT_APPLICABLE')],
  ];
  return [`Your rules on this piece (${own.length}):`, ...groups.filter(([, es]) => es.length).map(([what, es]) => `  ${what} (${es.length}): ${es.map(name).join('; ')}`)];
}
/** Each grammar rule's findings left for the person, named one by one (core/observers/grammar.ts): never changed. */
export function grammarLines(report: VerifyReport | null | undefined): string[] {
  return (report?.checked ?? []).filter((c) => c.observer === 'GRAMMAR' && grammarListed(c) && c.result.spans.length)
    .map((c) => `Grammar, listed for you to check and never changed (${c.result.spans.length}): ${toCheckList(c.result.spans, c.result.spans.length)}.`);
}
// the reader's own findings where it does not gate (not yet relied on): listed for the person like any other, never hidden
const LISTED_IDS: ReadonlySet<string> = new Set(['UNSOURCED', CLAIMS_TO_CHECK, INCONCLUSIVE, PUBLIC_FACTS, READER_REPORT]);

/** Verbatim reuse and order are descriptive. A good edit can change both without losing the argument. */
function revisionRetention(source: string, output: string) {
  const normalize = (line: string): string => line.replace(/\s+/g, ' ').trim();
  const original = sentencesOf(source).map((s) => normalize(s.text)).filter(Boolean);
  const delivered = sentencesOf(output).map((s) => normalize(s.text)).filter(Boolean);
  const positions = new Map<string, number>();
  delivered.forEach((line, i) => { if (!positions.has(line)) positions.set(line, i); });
  const kept = [...new Set(original)].flatMap((line) => {
    const index = positions.get(line);
    return index === undefined ? [] : [index];
  });
  return { sourceSentences: new Set(original).size, verbatimSentences: kept.length,
    retainedOrder: kept.length < 2 ? null : kept.every((index, i) => i === 0 || index > kept[i - 1]) };
}

/**
 * THE DRAFT A RUN REVISES. What the request does with a supplied text is read (core/direct/route.ts, `draftUse`), never
 * matched on its words: a pattern took "review my draft for typos and tighten it" for a request for feedback. A file
 * the person named `draft` (--with draft=<file>) is declared by that name, and is revised unless the reading says the
 * request asks for feedback or a fresh piece. A single unnamed file is revised only where the reading says so. With no
 * reading, only the named draft.
 */
export function sourceDraftOf(material: DirectContext['material'], use: Route['draftUse']) {
  const named = material.find((m) => m.name.trim().toLowerCase() === 'draft' && m.text.trim());
  if (use === 'feedback' || use === 'fresh') return undefined;
  return named ?? (use === 'revise' && material.length === 1 && material[0].text.trim() ? material[0] : undefined);
}

export function directLength(asked: string, routeLength: string | null | undefined) {
  const lengthSaidIn = routeLength ?? asked;
  // A grounded quote narrows the parser's input. Fall back to reading the request.
  const quoted = routeLength ? statedLength(routeLength) : null;
  const lengthAsked = quoted ?? statedLength(lengthSaidIn ?? '') ?? statedLength(asked);
  // WHICH COUNT IS THE LENGTH: where the reading quoted the words that state it, that is settled, and only the quote is
  // weighed. Weighed against the whole request, "around 700 words" beside a story with "a 14-page spec" in it was two
  // counts, held as neither, and the piece was written to no length (3 runs of 21).
  const lengthTarget = lengthAsked && notHeldBecause(quoted && routeLength ? routeLength : asked, lengthAsked) === null ? inWords(lengthAsked) : null;
  const [low, high] = lengthTarget ? statedBounds(lengthTarget) : [null, null];
  const lengthInstruction = low !== null && high !== null
    ? low === high ? `Write exactly ${Math.round(low)} words.` : `Keep the finished piece between ${Math.ceil(low)} and ${Math.floor(high)} words.`
    : low !== null ? `Write at least ${Math.ceil(low)} words.` : high !== null ? `Write at most ${Math.floor(high)} words.` : '';
  const maxTokens = directMaxTokens();
  const tokenTarget = high ?? (lengthTarget?.target ?? null);
  const runTokens = flag('--max-tokens') !== undefined || tokenTarget === null ? maxTokens
    : Math.min(maxTokens, Math.max(4096, Math.ceil(tokenTarget * 3 + 2048)));
  // how far a count is from the length held, by the bounds the check holds it to (core/intake/length.ts, `heldBounds`)
  const [heldLow, heldHigh] = lengthTarget ? heldBounds(lengthTarget) : [null, null];
  const lengthDistance = (words: number): number => Math.max(0, heldLow === null ? 0 : Math.ceil(heldLow) - words, heldHigh === null ? 0 : words - Math.floor(heldHigh));
  const lengthStated = Boolean(lengthAsked ?? routeLength);
  return { lengthAsked, lengthTarget, low, high, lengthInstruction, lengthDistance, lengthStated, runTokens };
}

/** The run's default time and calls: 360 s and 18 calls, and for a long piece 0.2 s more a word past 1,200 and a call more
 *  for every 150 words past 1,200 (a 2,450-word piece: 610 s, 27 calls; it had spent 360 s and 18 calls before its checks ran). */
export const roomFor = (words: number | null): { ms: number; calls: number } => {
  const over = Math.max(0, (words ?? 0) - 1200);
  return { ms: 360_000 + Math.round(over * 200), calls: 18 + Math.ceil(over / 150) };
};

/** The direct run, recorded. Returns the record and the JSON a `--json` run prints. */
export function withDirectLimits<T>(run: () => T): T {
  const limit: Budget = { spentUsd: 0, capUsd: numericFlag('--cap', 3), maxCalls: numericFlag('--max-calls', 18) };
  return withInferenceLimits(limit, Math.max(1, numericFlag('--timeout-ms', 360_000)), run);
}

export async function runDirect(given: DirectContext, ledgerBefore: ReturnType<typeof processSpendByPurpose>, traceFrom: number) {
  const budget: Budget = { spentUsd: 0, capUsd: numericFlag('--cap', 3) };
  const effort = asEffort(flag('--effort'));
  const voice = store.getVoice(given.L);
  const kept = store.getKept(given.L);
  const catalogue = catalogueOf(builtPieces(voice, store.getExemplar(given.L)), kept.filter((k) => !k.correctionOnly).map((k) => ({ text: k.text, request: k.request })));
  const materialText = given.material.map((m) => m.text).join('\n\n');

  const select = argv.includes('--voice-select');
  const method = store.getMethod(given.L)?.text ?? '';
  const shortlist = catalogue.length <= 24 ? catalogue : lexicalOrder(catalogue, `${given.asked}\n${materialText.slice(0, 4000)}`)
    .slice(0, 24).flatMap((id) => { const piece = catalogue.find((p) => p.id === id); return piece ? [piece] : []; });
  // 1. WHICH PIECES: a reading of the request, grounded; the shared-words floor when no model can read.
  const routeBudget: Budget = { spentUsd: 0, capUsd: 0.1, maxCalls: 1 };
  // the reading is shown the opening of the material: a file named as the draft goes last, so a brief is read first
  const forRoute = [...given.material].sort((a, b) => Number(a.name.trim().toLowerCase() === 'draft') - Number(b.name.trim().toLowerCase() === 'draft')).map((m) => m.text).join('\n\n');
  // THE SAME REQUEST STARTS FROM THE SAME PIECES: a model's route is kept under the hash of all it read, as the editor's reading is
  const routeInput = { request: given.asked, material: forRoute, method, pieces: shortlist, ...(select ? { select } : {}) };
  const routeKey = `route:${sha(JSON.stringify([PIECE_ROUTE.version, contextReaderModel(), PIECE_ROUTE.prompt(routeInput)]))}`;
  const keptRoute = store.getEditorReading(given.L, routeKey) as Awaited<ReturnType<typeof readContext<typeof routeInput, Route>>> | null;
  const decided = keptRoute?.by === 'model' && Array.isArray(keptRoute.value?.order) ? keptRoute : await readContext(PIECE_ROUTE, routeInput, contextReaderClient(), contextReaderModel(), routeBudget, 'other');
  if (decided !== keptRoute && decided.by === 'model') store.putEditorReading(given.L, routeKey, decided);
  const route: Route = decided.value;
  const sourceDraft = sourceDraftOf(given.material, decided.by === 'model' ? route.draftUse : undefined);
  const notes = given.material.filter((m) => m !== sourceDraft);
  const notesText = notes.map((m) => m.text).join('\n\n');
  // VOICE ONLY (core/direct/route.ts): the person's content keeps its shape; the structure rules read off the pieces are set aside for this run
  const voiceRun = select && decided.by === 'model' && route.takes === 'voice' ? voiceOnly(given.std) : null;
  const c: DirectContext = voiceRun ? { ...given, std: voiceRun.std } : given;
  const takes: DirectRecord['takes'] = select && decided.by === 'model' ? (voiceRun ? { as: 'voice', quote: route.takesQuote ?? '', setAside: voiceRun.setAside } : { as: 'whole' }) : undefined;
  if (voiceRun) c.say(`Written as your own content in the author's voice ("${route.takesQuote}"): ${voiceRun.setAside.length ? `the structure read off their pieces is not held on this run (${voiceRun.setAside.map((r) => r.id).join(', ')})` : 'no rule of structure to set aside'}.`);
  // PASSAGES OF THE PAGE (core/direct/pieces.ts, `repeatedPassages`): counted by code, named by the reading, left out of what the writer reads, and said
  const ofThePage = decided.by === 'model' ? route.ofThePage ?? [] : [];
  const shown: Piece[] = withinBudget(catalogue, route.order.length ? route.order : catalogue.map((p) => p.id), numericFlag('--piece-chars', PIECE_BUDGET_CHARS), catalogue.length > 8 ? 5 : Infinity)
    .map((p) => withoutPassages(p, ofThePage));
  for (const t of ofThePage) c.detail(`Left out of the pieces the writer reads, as part of the page and not of the writing: "${t.slice(0, 90)}${t.length > 90 ? '…' : ''}"`);
  const corrections = correctionsOf(kept, EDITS_SHOWN);
  const stable = piecesBlock(shown, shown.length > 1);
  // The author's own rules, in their words: what they stated and required (a ban they wrote), never a rule read off their pieces.
  // And the one cap read off their pieces the writer is told too: how rarely they write "isn't X, it's Y". Mended after the
  // draft, it was mended by rewording every sentence; told before it, the writer met it unaided (a field run of 16 Dec).
  const verdictCap = new Set(c.std.requirements.filter((r) => ((r.measurement?.params.pattern as readonly string[] | undefined) ?? []).includes('CONTRAST_VERDICT')).map((r) => r.requirementId));
  const rules = writerRules(planFor(c.std).rules, method, verdictCap);
  // The author's method, whole and in their words, where the skill has one: what they wrote down is theirs, like their pieces.
  // which habits stand is the build's count over the pieces where it made one (core/compiler/moves.ts): the profile the
  // version's receipt names; with none, the reading's own word for how often
  const movesHash = store.getReceipt(c.L, c.sv.skillVersionHash)?.movesHash;
  const counted = movesHash ? store.getMovesByHash(c.L, movesHash) : null;
  const habits = pointsWithRates(voice?.persona?.points ?? [], counted);
  // The editor carries forward what the person stated and asks only for missing decisions.
  const asking = await editorQuestions(c, method, route.kind ?? null, styleItems(habits, []).map((h) => ({ text: h.text, theirs: h.theirs ?? '' })));
  // under `atelier run` at a terminal, the questions are done (or there were none): say the writing has begun
  if (askedByRun()) askOut().write('writing…\n');
  // what the person said the work is (kind, reader, purpose), only in their own words: never a reading of the pieces
  const said = cardSaid(store.getCard(c.L), c.asked);
  // THE LENGTH OF THE AUTHOR'S OWN PIECES, SAID AS A GUIDE where the request states none: the task sets the length, and a
  // length read off the pieces is never held or a reason to write again. Without it, pieces came out half as long again
  // as the author's. Two pieces at least: one piece has a length, not a range.
  const { lengthAsked, lengthTarget, low, high, lengthInstruction, lengthDistance, lengthStated, runTokens } = directLength(c.asked, decided.by === 'model' ? route.length : undefined);
  // a long piece gets the time and the calls its checks need, unless the person set them (core/inference/client.ts)
  const room = roomFor(high ?? lengthTarget?.target ?? null);
  widenInferenceLimits({ ...(flag('--timeout-ms') === undefined ? { ms: room.ms } : {}), ...(flag('--max-calls') === undefined ? { calls: room.calls } : {}) });
  const lengths = shown.map((x) => wordsWritten(x.text)).filter((n) => n > 0).sort((a, b) => a - b);
  const lengthGuide = !lengthStated && lengths.length >= 2
    ? `Where neither the task nor anything of the author's above sets a length: the author's pieces shown here run ${lengths[0].toLocaleString('en-US')} to ${lengths[lengths.length - 1].toLocaleString('en-US')} words, and for a piece of their kind that is its natural length. A guide, not a limit.` : '';
  // material in finished sentences is facts to write from, and the piece is checked for stretches copied from it
  // unless the person said its wording is kept (approved lines, requirement text): then it is used as written, said
  const asPoints = writtenAsSentences(notes) && !route.keepWording;
  if (route.keepWording && writtenAsSentences(c.material)) c.detail(`The material's wording is kept as written ("${route.keepWording}").`);
  // LONG PROSE NOTES REACH THE WRITER AS THEIR FACTS (core/direct/facts.ts); every check still reads the notes as written
  let facts = 0;
  const asFacts = asPoints ? await Promise.all(notes.map(async (m) => {
    if (finishedSentences(m.text) < 2) return m;
    const key = `facts:${sha(JSON.stringify([NOTES_AS_FACTS.version, evidenceReaderModel(), m.text]))}`;
    const kept = store.getEditorReading(c.L, key) as { lines?: unknown } | null;
    const lines = Array.isArray(kept?.lines) ? kept.lines as string[] : await (async () => {
      const d = await readContext(NOTES_AS_FACTS, m, evidenceReaderClient(), evidenceReaderModel(), { spentUsd: 0, capUsd: 0.3, maxCalls: 1 }, 'other');
      if (d.by === 'model' && d.value.lines) store.putEditorReading(c.L, key, { lines: d.value.lines });
      return d.value.lines;
    })();
    if (lines) facts += lines.length;
    return lines ? { ...m, text: lines.join('\n') } : m;
  })) : notes;
  const factLines = facts;
  if (factLines) c.detail(`Your notes are written as finished sentences: the writer was given the ${factLines} facts in them, one a line, every figure kept. Your file is unchanged, and the piece is checked against it as written.`);
  // asked for their story and given none: the writer is told to make the point without one of its own making
  const intent = [...asking.answers, ...(asking.stated ?? [])];
  const noStory = storyMissing(asking.questions, intent);
  // given their story: told as they told it, nothing added to what happened
  const ownStory = storyGiven(intent);
  const variable = taskBlock({ intent: asking.note, material: asFacts, ...(sourceDraft ? { draft: sourceDraft.text } : {}), points: asPoints && process.env.ATELIER_QUOTES_TO_WRITER === '1' ? 'quotes' : asPoints, task: c.asked, rules, method, settled: [said, voiceRun ? VOICE_ONLY_NOTE : '', lengthInstruction || lengthGuide, noStory ? NO_STORY_NOTE : '', ownStory ? STORY_AS_TOLD_NOTE : ''].filter((x) => x.trim()).join('\n\n') });
  c.detail(`Written from ${shown.length} of ${catalogue.length} piece(s) of the author's${route.kind ? `, as ${route.kind}` : ''} (${decided.by === 'model' ? 'chosen by a reading of the request' : `chosen by shared words: ${decided.why ?? 'no reading'}`}): ${shown.map((p) => titleOf(p.text)).join('; ')}.`);

  // HOW THE AUTHOR WRITES, read on the text after the draft (core/direct/style.ts): the habits the build read from their
  // pieces that they show always or often, and the steps of their method no check reads. Never shown to the writer.
  // With no method of the author's, the steps the build read off their pieces (core/method/infer.ts) are their method.
  const statedRules = planFor(c.std).rules.filter((r) => r.stated);
  const unchecked = statedRules.length ? statedRules.filter((r) => r.check === null && r.role !== 'HABIT').map((r) => r.statement)
    : (store.getInferredMethod(c.L)?.steps ?? []).map((st) => st.text);
  // what the person settled before the draft is read on the piece too, in the same call (core/direct/style.ts)
  const styleOf = [...styleItems(habits, unchecked),
    ...answerItems(intent, (id) => askOf(id) ?? asking.questions.find((q) => q.id === id)?.about ?? null)];
  const steer = argv.includes('--style-review');
  const styleOn = !argv.includes('--no-style') && styleOf.length > 0;
  const reviewSteps = Boolean(sourceDraft && method.trim()) && styleOf.some((i) => i.kind === 'step');
  const readBeforeReview = steer || reviewSteps;
  // its own call, held inside what is left of the run's cap
  // with --style-review it reads twice: the first draft, to steer the review, then the piece the review returned
  const styleBudget: Budget = { spentUsd: 0, capUsd: Math.max(0, Math.min(0.15, budget.capUsd - budget.spentUsd - routeBudget.spentUsd)), maxCalls: (readBeforeReview ? 2 : 1) * styleGroups(styleOf).length };
  if (steer && argv.includes('--no-review')) c.say('(--style-review tells the self-review what the draft misses; with --no-review there is none, so how you write is read on the piece, report only.)');
  let style: DirectRecord['style'] | undefined;
  let drift: DirectRecord['drift'];
  // each kind in a call of its own (core/direct/style.ts, styleGroups), side by side, each held to its share of the cap
  const readStyle = async (text: string, on: 'draft' | 'piece', items = styleOf): Promise<StyleReading> => {
    const groups = styleGroups(items);
    const share = (styleBudget.capUsd - styleBudget.spentUsd) / Math.max(1, groups.length);
    const reads = await Promise.all(groups.map(async (items) => {
      const own: Budget = { spentUsd: 0, capUsd: Math.max(0, share), maxCalls: 1 };
      const d = await readContext(STYLE_READ, { items, piece: text }, contextReaderClient(), contextReaderModel(), own, 'other');
      return { d, spent: own.spentUsd, calls: own.calls ?? 0 };
    }));
    for (const r of reads) { styleBudget.spentUsd += r.spent; styleBudget.calls = (styleBudget.calls ?? 0) + r.calls; }
    // read where any part was read by a model; why not, from the first part that was not
    const d = reads.find((r) => r.d.by === 'model')?.d ?? reads[0]?.d;
    const notRead = reads.find((r) => r.d.by !== 'model')?.d;
    const found = reads.flatMap((r) => r.d.value.found);
    style = { by: d?.by ?? 'floor', reader: d?.reader ?? 'none', on, steered: false, ...(notRead?.why ? { why: notRead.why } : {}),
      found: styleOf.map((i) => { const f = found.find((x) => x.id === i.id); return { id: i.id, kind: i.kind, text: i.text, held: f?.held ?? null, ...(f?.quote ? { quote: f.quote } : {}) }; }) };
    return { found };
  };

  // What the delivered text is checked by, set up once: the record's settings are read from it too.
  const checks = { ...checksFor(c.L, { material: [asking.answers.length ? `${ANSWERS_HEAD}\n${asking.answers.map((a) => `- ${a.answer}`).join('\n')}` : '', c.asked, materialText].filter(Boolean).join('\n\n'), task: c.asked, context: { request: c.asked, material: c.material.map((m) => ({ name: m.name, text: m.text })), ...(decided.by === 'model' && route.length !== undefined ? { lengthQuote: route.length } : {}) }, guardClaims: !argv.includes('--allow-unsourced'), placeholders: false,
    ...(c.held ? { level: c.held } : {}), claimReads: c.held === 'STRICT' ? 2 : 1 }), splitParagraphs: false, waived: layoutGuides(c.std), ...(asPoints ? { copiedFrom: notesText } : {}) };

  // 2-3. THE DRAFT, THEN ONE SELF-REVIEW. A review that fails costs the review, never the piece: the draft is delivered, said.
  let review: DirectRecord['review'] = { ran: false };
  let draftText = ''; let reviewedText = '';
  let repaired: string[] = [];
  let grounded: DirectRecord['grounded'];
  let hashtags: DirectRecord['hashtags'];
  let fixedHere = '';
  // set inside the refine step; a holder, so the type is not narrowed to its first value
  const seen: { report: VerifyReport | null; checks: ReturnType<typeof checksFor> | null } = { report: null, checks: null };
  // what the last check listed, with the words each reader named: the record keeps the sentences, the person reads both
  const listedHere: ToCheck[] = [];
  // why the review's piece was set aside on this run (it broke a rule the draft held, and the repair did not mend it)
  let reviewOff = ''; let reviewBroke: string[] = [];
  // what the piece says beyond what the author gave, read where they gave their story; null where it was not read
  let finalText = '';
  // how the author's pieces shown are built, counted once; whether the review was told of a gap
  const theirBuild = buildOf(shown.map((p) => p.text)); let buildTold = false; let countedTold: { broken: number; held: number } | null = null;
  let strength: NonNullable<DirectRecord['story']>['strength'];
  let added: NonNullable<DirectRecord['story']>['added'] | null = null; let mended: readonly { sentence: string; as: string }[] = []; const cutShort: CutShort[] = [];
  const evidence = [c.asked, ...intent.map((a) => a.answer), materialText].filter((x) => x.trim()).join('\n\n');
  // WHERE THEY GAVE NO STORY, WHAT THEY GAVE IS HELD TOO: the same reading, once, on the delivered piece, listed under it.
  // Never told to the review: its writer was not told to add nothing, and a review handed the list cut the piece down.
  const readGiven = !ownStory && evidence.length >= GIVEN_MIN_CHARS;
  let lastStoryRead: { text: string; findings: NonNullable<DirectRecord['story']>['added'] | null } | undefined;
  // what the reading was not sure of, over every read of this run: shown under the piece, never mended (core/direct/strength.ts)
  const unsureSeen = new Map<string, { sentence: string; says: string; check: true; given?: string }>();
  // THE STORY IS READ ONCE PER PARAGRAPH. The review changes about a tenth of the draft's words, and the delivered
  // piece was read whole again (a study of 12 Dec 2026: two reads a piece, a fifth of its cost). A paragraph the draft's
  // reading already read keeps what was found in it; only the paragraphs that changed since are read.
  let storyReread: { changed: number; of: number } | null = null;
  const parasOf = (t: string): string[] => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  // the sentences the reading tied to words of what was given (a claim made stronger or other than them): only these are mended
  const againstGiven = new Set<string>();
  const readStory = async (text: string) => {
    if (lastStoryRead?.text === text) return lastStoryRead.findings ?? null;
    const before = lastStoryRead?.findings ? lastStoryRead : null;
    const read = new Set(before ? parasOf(before.text) : []);
    const all = parasOf(text); const changed = all.filter((p) => !read.has(p)); const same = all.filter((p) => read.has(p));
    const kept = before ? (before.findings ?? []).filter((f) => same.some((p) => p.includes(f.sentence))) : [];
    if (before) storyReread = { changed: changed.length, of: all.length };
    if (before && !changed.length) { lastStoryRead = { text, findings: kept }; return kept; }
    const meter: Budget = { spentUsd: 0, capUsd: 0.3, maxCalls: 1 };
    const d = await readContext(STRENGTH_READ, { piece: before ? changed.join('\n\n') : text, given: evidence }, claimReaderClient(), claimReaderModel(), meter, 'other');
    if (d.by === 'model') for (const f of d.value.found) if (f.given) againstGiven.add(f.sentence.replace(/\s+/g, ' ').trim());
    if (d.by === 'model') for (const u of d.value.unsure ?? []) unsureSeen.set(u.sentence.replace(/\s+/g, ' ').trim(), { sentence: u.sentence, says: u.says, check: true, ...(u.given ? { given: u.given } : {}) });
    const findings = d.by === 'model' ? [...kept, ...d.value.found.map(({ sentence, says }) => ({ sentence, says }))].slice(0, STRENGTH_MAX) : null;
    lastStoryRead = { text, findings };
    return findings;
  };
  // THE PIECE IS SAVED THE MOMENT IT EXISTS (core/state/store.ts, `Unfinished`): as drafted, and again as reviewed. A run
  // stopped after that has lost nothing, and the same request run again starts from the saved piece.
  const unfinishedKey = (): string => sha(`${sha(stable)}|${variable}|${c.binding.requestedModel}`);
  const resumed = ((): store.Unfinished | null => { const u = store.getUnfinished(c.L); return u?.key === unfinishedKey() ? u : null; })();
  let savedStage: store.Unfinished['stage'] | null = resumed?.stage ?? null;
  const keep = (stage: store.Unfinished['stage'], text: string): void => {
    if (savedStage === 'reviewed' || savedStage === stage) return;
    try { store.putUnfinished(c.L, { key: unfinishedKey(), stage, text, request: c.asked, at: new Date().toISOString() }); savedStage = stage; }
    catch { progress(`${stage === 'draft' ? 'draft written' : 'reviewed'}, ${wordsWritten(text)} words`); return; }   // a piece that could not be saved is still written and delivered
    progress(`${stage === 'draft' ? 'draft written' : 'reviewed'}, ${wordsWritten(text)} words: saved`);
  };
  if (resumed) {
    progress(`the last run of this request was stopped before it finished: its piece (${wordsWritten(resumed.text)} words, ${resumed.stage === 'draft' ? 'as drafted' : 'as reviewed'}) is used, not written again`);
    progress(resumed.stage === 'draft' ? 'reviewing the saved draft' : 'checking the saved piece');
    if (resumed.stage === 'reviewed') reviewOff = 'made before the run was stopped: the piece saved then is the reviewed one';
  }
  const refine = async (draft: string): Promise<{ output: string; repair: RepairRecord | null }> => {
    draftText = draft;
    let output = draft;
    keep('draft', draft);
    if (reviewOff) { review = { ran: false, why: reviewOff, broke: reviewBroke }; grounded = undefined; hashtags = undefined; fixedHere = ''; }
    else if (argv.includes('--no-review')) review = { ran: false, why: 'turned off (--no-review)' };
    else {
      try {
        // with --style-review, what the draft does not hold of how the author writes reaches the review, and only that
        const reviewItems = steer ? styleOf : styleOf.filter((i) => i.kind === 'step');
        const read = readBeforeReview && styleOn ? await readStyle(draft, 'draft', reviewItems) : null;
        // and, in a call of its own, by a model other than the writer's shown the author's pieces whole: the sentences of
        // the draft the author would not have written that way (core/direct/style.ts)
        if (steer) {
          const writer = c.binding.requestedModel;
          const d = await readContext(STYLE_READ, { items: [], piece: draft, pieces: stable, request: c.asked }, driftReaderClient(writer), driftReaderModel(writer), { spentUsd: 0, capUsd: Math.max(0, Math.min(0.5, budget.capUsd - budget.spentUsd)), maxCalls: 1 }, 'other');
          drift = { by: d.by, reader: d.reader, sentences: d.value.drift ?? [] };
        }
        const styleNoteNow = readBeforeReview ? styleNote(reviewItems, read?.found ?? [], drift?.sentences ?? []) : '';
        const limits = inferenceLimits();
        const roomForReview = !limits || ((limits.maxCalls === null || limits.maxCalls - limits.attempts > 2) && limits.capUsd - (processSpentUsd() - c.spentBefore) >= 2 * PROSE_ESTIMATE_USD + 0.3);
        const findings = ownStory && !argv.includes('--no-style') && roomForReview
          ? await readStory(draft) : null;
        const storyNote = findings?.length ? [
          'Check these passages against the author’s account. Remove or qualify unsupported details while preserving what the author actually said.',
          ...findings.map(({ sentence, says }) => `- ${JSON.stringify(sentence)} adds ${JSON.stringify(says)}.`),
        ].join('\n') : '';
        const reviewer = process.env.ATELIER_REVIEW_MODEL;
        // HOW THE DRAFT IS BUILT, AGAINST THE AUTHOR'S OWN (core/direct/pieces.ts): two counts, no call
        const buildNote = buildGapNote(buildOf([draft]), theirBuild);
        buildTold = Boolean(buildNote);
        // THE RULES CODE COUNTS, READ ON THE DRAFT BEFORE THE REVIEW (core/direct/prompt.ts, `countedNote`): no call
        let rulesNote = '';
        try {
          const onDraft = await checkDraftAsync(c.name, c.std, draft, { ...checks, guardClaims: false });
          // a stretch copied from the notes is not the review's: told to it, the review reworded the whole piece into synonyms
          const counted = onDraft.checked.filter((x) => acts(x) && !x.requirementId.startsWith('UNSOURCED') && x.requirementId !== COPIED_LINE);
          const brokenNow = counted.filter((x) => x.result.verdict === 'VIOLATED').map((x) => ({ rule: x.statement, found: x.result.detail }));
          const heldNow = counted.filter((x) => x.result.verdict === 'MET').map((x) => x.statement);
          rulesNote = countedNote(brokenNow);
          countedTold = { broken: brokenNow.length, held: heldNow.length };
        } catch { /* the review runs without the counts, as before */ }
        const ask = reviewAsk(draft, {
          material: asFacts, edits: corrections, rules, method, style: [rulesNote, buildNote, styleNoteNow, storyNote].filter(Boolean).join('\n\n'),
          answered: asking.answers.length > 0, noStory, storyGiven: ownStory, revision: Boolean(sourceDraft),
          length: lengthInstruction ? `The current draft is ${wordsWritten(draft)} words. ${lengthInstruction}` : '',
        });
        const again = await reviewProse(reviewer ? clientAndBinding('target', reviewer).client : c.client,
          budget, stable, variable, ask, draft, runTokens, effort, (x) => { cutShort.push(x); });
        // A REVIEW RETURNS THE PIECE, REVISED. Asked to change only what needs changing, a reply under half the draft's
        // words is no revision of it (a remark about the draft, a fragment): the draft is delivered, and it is said.
        const [was, now] = [wordsWritten(draft), wordsWritten(again.piece)];
        if (now * 2 < was && (!lengthTarget || lengthDistance(now) > 0)) { review = { ran: false, why: `its reply was not the piece (${now} words against the draft's ${was})` }; c.say(`(the self-review did not return the piece, so the first draft is delivered: ${now} words came back against the draft's ${was})`); }
        else {
          output = again.piece; reviewedText = output; review = { ran: true };
          if (styleNoteNow && style) style = { ...style, steered: true };
          // THE REVIEW IS KEPT, AND THE LENGTH IS CORRECTED ONCE. A review that landed further from the stated length
          // was thrown away and the first draft shipped unreviewed (2 runs of 21): the review is where the author's
          // habits are fixed. Outside the length, one ask changes the length and nothing else; kept only where it
          // lands nearer and is still the piece.
          // IT CUTS, NEVER PADS. Asked to reach a length, the model stretched sentences rather than add points: a reviewed
          // opening ("how you tell it what you want") came back as "how the intent reaches it" (a field run of 16 Dec).
          // A piece short of the length is delivered as written, and said under it.
          const room = inferenceLimits();
          const tooLong = high !== null && now > high;
          if (lengthInstruction && tooLong && lengthDistance(now) > 0 && (!room || ((room.maxCalls === null || room.maxCalls - room.attempts > 2) && room.capUsd - (processSpentUsd() - c.spentBefore) >= PROSE_ESTIMATE_USD + 0.3))) {
            try {
              const fitted = await prose(c.client, budget, stable, variable, lengthAsk(output, now, lengthInstruction), 'low', 'emit_length', runTokens);
              const got = wordsWritten(fitted.piece);
              if (lengthDistance(got) < lengthDistance(now) && got * 2 >= now) output = fitted.piece;
            } catch { /* the reviewed piece stands, and its length is said under it */ }
          }
        }
      } catch (e) { review = { ran: false, why: `the review could not run: ${(e as Error).message.split('\n')[0]}` }; c.say(`(the self-review could not run, so the first draft is delivered: ${review.why})`); }
    }
    // THE CLAIM READING STARTS ON THE PIECE AS REVIEWED, beside the checks of names and figures, not after them: on a
    // long piece those took two to four minutes, and the reading that holds the piece to what was given (planned work
    // said as done among it) came last, or not at all. What those checks change later is read again, paragraph by paragraph.
    const earlyRead = (ownStory || readGiven) && !argv.includes('--no-style') ? readStory(output).catch(() => null) : null;
    if (earlyRead) progress('reading the piece against what you gave');
    // 3b. A FACT ONLY AN EXAMPLE'S CASE HELD (core/loop/grounding.ts). The writer is shown the author's pieces whole, so
    // a name or a figure of their case can land in this one as a fact about the person's. Each such sentence is
    // rewritten where it stands to state only what was given, and kept only where it breaks no rule that held before.
    try {
      const examples = shown.map((p) => p.text).join('\n\n'); const house = houseLines(shown.map((p) => p.text));
      if (carriedClaims(output, examples, `${materialText}\n${c.asked}`, house).length) {
        const before = brokenOf(await checkDraftAsync(c.name, c.std, output, checks));
        const g = await groundCarried(output, { client: c.client, budget, request: c.asked, evidence: materialText, examples, house, assume: false,
          breaksNothing: async (next) => brokenOf(await checkDraftAsync(c.name, c.std, next, checks)).every((id) => before.includes(id)) });
        grounded = { found: g.found.length, rewritten: g.found.filter((f) => f.kept).length, sentences: g.found.map((f) => f.sentence.slice(0, 160)) };
        output = g.text;
        if (g.note) c.say(`(${g.note})`);
      }
    } catch (e) { c.say(`(a fact carried from one of your pieces could not be rewritten: ${(e as Error).message.split('\n')[0]}; it is listed)`); }
    // 3c. HASHTAGS THE AUTHOR'S PIECES DO NOT CARRY (core/loop/shape-steer.ts): past the most their pieces carry, removed in
    // code, no model call; a tag inside a sentence keeps its word. A request or material that itself carries a tag (#word)
    // gives them, and nothing is removed. A request that speaks of hashtags, for or against, is not read by code: nothing is
    // removed and the count is said ("No hashtags." once switched the removal off in silence).
    {
      const band = c.std.requirements.find((r) => r.authority !== 'EXPERT_REJECTED' && learnedShape(r) && steeredShape(r.measurement)?.shape === 'hashtags');
      const max = band?.measurement?.params.max;
      const asksTags = /(?:^|\s)#\p{L}/u.test(`${c.asked}\n${materialText}`);
      // the request speaks of hashtags: whether for or against them is not code's to read, so nothing is removed and the
      // ones past the author's own count are said beside the piece
      const spoken = /hashtag/i.test(c.asked);
      const tags = (t: string): number => (t.match(/(?<![\w&])#(?=[\p{N}_]*\p{L})[\p{L}\p{N}_]+/gu) ?? []).length;
      if (typeof max === 'number' && !asksTags && spoken && tags(output) > max) c.say(`Hashtags left in (${tags(output)}): your pieces carry ${max === 0 ? 'none' : `at most ${max}`}, and your request speaks of hashtags, so none was removed. atelier fix "remove the hashtags" takes them out.`);
      else if (typeof max === 'number' && !asksTags && !argv.includes('--no-repair')) {
        const next = removeShapeExtras(output, 'hashtags', max);
        const removed = tags(output) - tags(next);
        if (removed > 0) {
          hashtags = { max, removed }; output = next;
          c.say(`Hashtags removed (${removed}): your pieces carry ${max === 0 ? 'none' : `at most ${max}`}; a tag inside a sentence kept its word.`);
        }
      }
    }
    progress('checking your rules, and the names and figures against what you gave');
    // 4. THE CHECKS. A rule the owner required that the reviewed piece still breaks has the sentences that break it
    // rewritten, as `atelier verify --repair` does (core/loop/run-repair.ts, `refineToStandard`): only those spans, and
    // never at the cost of another rule. Everything else the checks find (a specific not in what was given, a habit
    // missed) is listed beside the piece and changes nothing. `--no-repair` changes nothing; the piece is still read, so
    // its evaluation rests on the checks, never on nothing.
    let violatedBefore: string[] = []; let violated: string[] = []; let toCheck: ToCheck[] = []; let passes = 0;
    let more: Partial<RepairRecord> = {}; let fixedHow = '';
    {
      try {
        let report = await checkDraftAsync(c.name, c.std, output, checks);
        violatedBefore = brokenOf(report);
        if (violatedBefore.length && !argv.includes('--no-repair')) {
          try {
            const r = await refineToStandard(c.client, budget, c.name, c.std, output, REPAIR_PASSES, checks);
            output = r.output; report = r.report; passes = r.repair?.passes ?? 0;
            if (r.repair) { const { passes: _p, violatedBefore: _b, violatedAfter: _a, originalOutputHash: _h, draft: _d, claimsToCheck: _c, why: w, ...rest } = r.repair; more = rest; fixedHow = w; fixedHere = howHeld(r.repair).split('; ').filter((x) => x.includes(' fixed without a model: ')).join('; '); }
          } catch (e) { c.say(`(the sentences that break ${violatedBefore.join(', ')} could not be rewritten: ${(e as Error).message.split('\n')[0]}; the piece is delivered as reviewed)`); }
        }
        seen.report = report; seen.checks = checks;
        violated = brokenOf(report);
        toCheck = toCheckOf(report, checks.evidence ?? '');
        listedHere.splice(0, listedHere.length, ...toCheck);
      } catch (e) { c.say(`(the checks could not read the piece: ${(e as Error).message.split('\n')[0]}; it is delivered unchecked)`); }
      // the reader of specifics failed mid-run and the pattern check took over: said, since what is listed is then weaker
      if (checks.claimSensor?.degraded) c.say('(the reader that traces each specific to what you gave could not run; a pattern check read the piece instead, so the specifics listed are not the whole list)');
    }
    // A REVIEW NEVER COSTS A RULE THE DRAFT HELD. The sentences that break a rule were rewritten above; where a rule code
    // holds is still broken and the first draft held it, the first draft is taken through the same steps instead, and
    // it is said. Both are read by code alone (the claim reader is left out), so the comparison makes no model call.
    if (review.ran && violated.length) {
      const byCode = { ...checks, guardClaims: false };
      const now = await checkDraftAsync(c.name, c.std, output, byCode);
      const held = brokenOf(await checkDraftAsync(c.name, c.std, draft, byCode));
      let broke = brokenOf(now).filter((id) => !held.includes(id));
      // THE REVIEWED PIECE IS CORRECTED ONCE BEFORE IT IS GIVEN UP (core/direct/prompt.ts, `rulesAsk`): the rules it
      // broke are named to the writer with what code found; kept only where code then finds none of them broken, no
      // other rule the draft held broken, and the stated length no further off.
      const room = inferenceLimits();
      if (broke.length && !argv.includes('--no-repair') && (!room || ((room.maxCalls === null || room.maxCalls - room.attempts > 2) && room.capUsd - (processSpentUsd() - c.spentBefore) >= PROSE_ESTIMATE_USD + 0.3))) {
        try {
          const named = broke.map((id) => { const x = now.checked.find((k) => k.requirementId === id); return { rule: x?.statement ?? id, found: x?.result.detail }; });
          const fixed = await prose(c.client, budget, stable, variable, rulesAsk(output, named), 'low', 'emit_rules', runTokens);
          const [was, got] = [wordsWritten(output), wordsWritten(fixed.piece)];
          const after = brokenOf(await checkDraftAsync(c.name, c.std, fixed.piece, byCode)).filter((id) => !held.includes(id));
          if (!after.length && got * 2 >= was && lengthDistance(got) <= lengthDistance(was)) {
            output = fixed.piece; broke = [];
            // the piece changed: what is listed beside it is read on the piece as it now stands
            const report = await checkDraftAsync(c.name, c.std, output, checks);
            seen.report = report; violated = brokenOf(report); toCheck = toCheckOf(report, checks.evidence ?? '');
            listedHere.splice(0, listedHere.length, ...toCheck);
          }
        } catch { /* the first draft is taken, as before, and it is said */ }
      }
      if (broke.length) {
        const named = broke.map((id) => now.checked.find((x) => x.requirementId === id)?.statement.replace(/\s+/g, ' ').trim().slice(0, 90) ?? id);
        reviewOff = `${REVIEW_BROKE} (${named.join('; ')})`; reviewBroke = named;
        c.say(`(the self-review broke "${named[0]}", which the first draft held, so the first draft is delivered; what the review changed is not in it)`);
        return refine(draft);
      }
    }
    // the reviewed piece is saved once it is the one taken: a review that broke a rule the draft held is never the piece a
    // stopped run starts again from
    if (review?.ran) keep('reviewed', output);
    repaired = violatedBefore.filter((id) => !violated.includes(id));
    // read on the piece as delivered, after the sentences that broke a rule were rewritten, said beside it. With
    // --style-review the first draft was read too: the record keeps both, so what the review fixed is shown.
    const storyRead = (ownStory || readGiven) && !argv.includes('--no-style') ? (earlyRead ?? Promise.resolve(null)).then(() => readStory(output)) : null;
    if (styleOn && (!style || style.on === 'draft')) {
      const first = style;
      const sameText = first && output === draft;
      const unchecked = sameText ? styleOf.filter((item) => !first.found.some((f) => f.id === item.id && f.held !== null)) : styleOf;
      if (unchecked.length) await readStyle(output, 'piece', unchecked);
      if (first && style) {
        const checked = new Set(unchecked.map((i) => i.id));
        style = { ...style, on: 'piece', steered: first.steered,
          by: sameText && first.by === 'model' ? 'model' : style.by,
          found: sameText ? style.found.map((f, i) => checked.has(f.id) ? f : first.found[i]) : style.found,
          draft: first.found.map((f) => ({ id: f.id, held: f.held })) };
      }
    }
    if (storyRead) {
      const reading = await storyRead;
      strength = reading === null ? 'unavailable' : 'read';
      added = reading;
      // WHAT WAS FOUND IS MENDED ONCE (core/direct/mend.ts): only those sentences, from what was given. A mend is kept
      // where the claim reading then finds nothing in it (only the changed paragraphs are read again) and no rule code
      // counts is newly broken; the rest stand as written and stay listed under the piece. No loop.
      // ONLY WHAT GOES AGAINST WHAT WAS GIVEN IS MENDED: a sentence the reading tied to words of the notes, the request or the
      // answers (made stronger than them, or other than them). A sentence that only adds what nothing given speaks to stays as
      // written and listed, as every specific not given is: mended toward notes that said nothing on it, a customer's
      // result the author had published (a share of their work automated) became a general line about the product (17 Dec).
      const toMend = (reading ?? []).filter((r) => againstGiven.has(r.sentence.replace(/\s+/g, ' ').trim()));
      const room = inferenceLimits();
      if (toMend.length && !argv.includes('--no-repair') && (!room || ((room.maxCalls === null || room.maxCalls - room.attempts > 2) && room.capUsd - (processSpentUsd() - c.spentBefore) >= 0.5))) {
        try {
          const meter: Budget = { spentUsd: 0, capUsd: 0.4, maxCalls: 1 };
          const d = await readContext(MEND_GIVEN, { piece: output, given: evidence, found: toMend }, claimReaderClient(), claimReaderModel(), meter, 'other');
          const fixes = d.by === 'model' ? d.value.fixes : [];
          const swap = (t: string, from: string, to: string): string => t.replace(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')), () => to);
          let next = fixes.reduce((t, f) => swap(t, f.sentence, f.as), output);
          const byCode = { ...checks, guardClaims: false };
          const was = brokenOf(await checkDraftAsync(c.name, c.std, output, byCode));
          const costs = fixes.length ? brokenOf(await checkDraftAsync(c.name, c.std, next, byCode)).filter((id) => !was.includes(id)) : ['none'];
          const again = costs.length ? null : await readStory(next);
          if (again) {
            const flatOf = (x: string): string => x.replace(/\s+/g, ' ').trim();
            const off = fixes.filter((f) => again.some((g) => flatOf(g.sentence).includes(f.as) || f.as.includes(flatOf(g.sentence))));
            next = off.reduce((t, f) => swap(t, f.as, f.sentence), next);
            const kept = fixes.filter((f) => !off.includes(f));
            if (kept.length) {
              output = next; mended = kept;
              added = [...again.filter((g) => !off.some((f) => f.as.includes(flatOf(g.sentence)) || flatOf(g.sentence).includes(f.as))), ...(reading ?? []).filter((r) => off.some((f) => f.sentence === flatOf(r.sentence)))];
              c.detail(`(${kept.length} sentence${kept.length === 1 ? '' : 's'} that said more than, or other than, what you gave ${kept.length === 1 ? 'was' : 'were'} rewritten from it)`);
              // the piece changed: what is listed beside it is read on the piece as it now stands (a figure corrected here was
              // still listed to check, in its old sentence). A check that cannot run leaves the listing as it was.
              try {
                const report = await checkDraftAsync(c.name, c.std, output, checks);
                seen.report = report; violated = brokenOf(report); toCheck = toCheckOf(report, checks.evidence ?? '');
                listedHere.splice(0, listedHere.length, ...toCheck);
              } catch { /* listed as read before the correction */ }
            }
          }
        } catch { /* the piece stands as written, and what was found stays listed under it */ }
      }
    }
    // WHAT THE READING WAS NOT SURE OF IS SHOWN, NEVER ACTED ON: each such sentence still in the piece, after what it found
    if (storyRead && unsureSeen.size) {
      const flatOut = output.replace(/\s+/g, ' '); const has = new Set((added ?? []).map((a) => a.sentence.replace(/\s+/g, ' ').trim()));
      const toCheckNow = [...unsureSeen].filter(([k]) => flatOut.includes(k) && !has.has(k)).map(([, v]) => v);
      if (toCheckNow.length) added = [...(added ?? []), ...toCheckNow];
    }
    if (output.length > PIECE_READ_MAX) c.say(`(the piece is longer than its readings take: its last ${output.length - PIECE_READ_MAX} characters were not read against what you gave)`);
    finalText = output;
    return { output, repair: { ...more, passes, violatedBefore, violatedAfter: violated, originalOutputHash: sha(draft), draft, claimsToCheck: toCheck.map((t) => t.sentence),
      // what the repair said it did (a rewrite, or a mechanical fix without a model) is kept in its own words
      why: fixedHow ? `written directly from the author's pieces and reviewed once; ${fixedHow}` : passes ? `written directly from the author's pieces and reviewed once; the sentences breaking ${violatedBefore.join(', ')} were rewritten` : 'written directly from the author\'s pieces, reviewed once; the checks are listed beside the piece, nothing was changed by them' } };
  };
  // THE AUTHOR'S STORY ON THIS PIECE: asked, answered (with a follow-up), and whether the piece carries it (the style
  // reading of their answer, a quote found in the piece). Said under the piece where it is missing (core/eval/wording.ts).
  const storyOf = (): DirectRecord['story'] | null => {
    const asked = asking.questions.some((q) => q.id === 'record');
    if (!asked && !ownStory) return null;
    const answered = asking.answers.some((a) => a.id === 'record' && a.answer.trim());
    const at = intent.filter((a) => a.answer.trim()).slice(0, STYLE_ANSWERS_MAX).findIndex((a) => a.id === 'record');
    // only a reading of the delivered piece says what it carries: a draft's reading kept in its place says nothing
    const read = at >= 0 && style?.on === 'piece' ? style.found.find((f) => f.id === `a${at + 1}`) : undefined;
    return { asked, answered, ...(ownStory && !answered ? { source: 'stated' as const } : {}), passed: (asking.passed ?? []).includes('record') || Boolean(asking.storySkipped), ...(asking.followUp ? { followUp: true as const } : {}),
      present: ownStory ? read?.held ?? null : false, ...(read?.quote ? { quote: read.quote } : {}), ...(ownStory && added ? { added } : {}), ...(ownStory ? { strength: strength ?? 'off' } : {}), ...(storyReread ? { reread: storyReread } : {}) };
  };
  const direct = (): DirectRecord => { const story = storyOf(); return { version: DIRECT_VERSION, asked: c.asked, from: catalogue.length, inference: inferenceTrace().slice(traceFrom), limits: inferenceLimits(),
    pieces: shown.map((p) => ({ id: p.id, title: titleOf(p.text), kept: p.kept })),
    route: { by: decided.by, reader: decided.reader, kind: route.kind, ...(decided.why ? { why: decided.why } : {}), ...(route.keepWording ? { keepWording: route.keepWording } : {}), ...(ofThePage.length ? { ofThePage } : {}) }, effort, review, corrections: corrections.length,
    ...(method.trim() ? { method: true } : {}), ...(lengthGuide ? { lengthGuide: { from: lengths[0], to: lengths[lengths.length - 1] } } : {}), ...(said ? { purposeToWriter: true } : {}), questions: { by: asking.by, asked: asking.questions.map((q) => q.id), answered: asking.answers.map((a) => a.id), ...(asking.passed?.length ? { passed: asking.passed } : {}) },
    toldWriter: [asking.note && 'intent', sourceDraft && 'sourceDraft', ownStory && 'storyAsTold', noStory && 'noStory', lengthInstruction && 'requestedLength', voiceRun && 'voiceOnly'].filter((item): item is string => typeof item === 'string' && item.length > 0),
    ...(theirBuild.words && finalText.trim() ? (() => { const b = buildOf([finalText]); const per = (x: { headings: number; words: number }): number => (x.words ? Math.round((x.headings / x.words) * 10_000) / 10 : 0); const share = (x: { short: number; sentences: number }): number => (x.sentences ? Math.round((x.short / x.sentences) * 1000) / 1000 : 0);
      return { build: { headingsPer1000: { piece: per(b), theirs: per(theirBuild) }, shortShare: { piece: share(b), theirs: share(theirBuild) }, toldReview: buildTold,
        shape: { theirs: shapeOf(shown.map((p) => p.text)), ...(draftText ? { draft: shapeOf([draftText]) } : {}), ...(reviewedText ? { reviewed: shapeOf([reviewedText]) } : {}), piece: shapeOf([finalText]) }, ...(countedTold ? { counted: countedTold } : {}) } }; })() : {}),
    ...(sourceDraft ? { revision: { source: sourceDraft.name, ...revisionRetention(sourceDraft.text, finalText) } } : {}),
    ...(lengthTarget ? { requestedLength: { asked: lengthTarget.raw, min: low, max: high,
      words: wordsWritten(finalText), met: lengthDistance(wordsWritten(finalText)) === 0 } } : {}),
    ...(factLines ? { notesAsFacts: factLines } : {}), ...(mended.length ? { mended } : {}), ...(cutShort.length ? { cutShort } : {}), ...(story ? { story } : {}), ...(readGiven && strength ? { given: { strength, ...(added ? { added } : {}) } } : {}),
    ...(style ? { style } : {}), ...(drift ? { drift } : {}), ...(takes ? { takes } : {}), ...(grounded ? { grounded } : {}), ...(hashtags ? { hashtags } : {}) }; };
  // HOW TYPICAL OF THE AUTHOR THE PIECE IS (core/fidelity): read on the delivered text against the profile the build
  // installed, for the evaluation's panel. Descriptive only: nothing on this path steers by it, so no release is credited.
  const fid = argv.includes('--no-fidelity') ? null : releaseFor(c.L, c.sv, null);
  const fidelityOf = fid ? (output: string): FidelityRecord => {
    const t = fid.typicality ? typicalityOf(output, fid.typicality) : null;
    return { release: null, profileHash: fid.profile.hash, seed: 0, reading: { ...readFidelity(output, fid.profile), ...(t ? { typicality: t } : {}) }, applicability: [] };
  } : null;
  const servedHash = sha(stable);
  const rec = await runOnce(c.L, c.sv, stable, servedHash, { expectedPackageHash: servedHash, servedPackageHash: servedHash, matched: true, servedFiles: ['direct:pieces'] },
    variable, c.client, budget, c.binding, resolveProvenance(flag('--provenance'), process.env), null, flag('--task') ? 'FLAG' : 'POSITIONAL', refine,
    { n: 1, choose: () => ({ index: 0, why: '' }), write: () => (resumed ? Promise.resolve<Written>({ piece: resumed.text, reportedModel: null, schemaSent: {}, servedTask: variable, temperatureSent: null, work: null })
      : (progress('writing the draft'), roomy((tokens, e) => prose(c.client, budget, stable, variable, DRAFT_ASK, e, 'emit_piece', tokens), 'draft', runTokens, effort, null, (x) => { cutShort.push(x); }))) },
    null, c.settings(checks, runTokens), fidelityOf, () => ({ direct: direct() }));
  // the run is on the record: the piece saved along the way has done its work
  if (savedStage) store.clearUnfinished(c.L);

  // WHAT THE PERSON READS BESIDE THE PIECE: what the checks found, never in it.
  const violated = rec.repair?.violatedAfter ?? [];
  const toCheck = rec.repair?.claimsToCheck ?? [];
  if (repaired.length) c.say(`Your rule${repaired.length === 1 ? '' : 's'} ${repaired.join(', ')}: the sentences that broke ${repaired.length === 1 ? 'it' : 'them'} were rewritten, and nothing else.`);
  if (violated.length) c.say(`Beside the piece: ${violated.length} required rule(s) of the standard still not held: ${violated.join(', ')}. atelier fix "<what was wrong>" changes the sentences you name.`);
  // Each specific the checks left in the piece, listed beside it as every run lists them (core/loop/inferred.ts): what
  // `atelier run` shows, and what --json carries as `inferred`.
  const named = new Map(listedHere.map((t) => [t.sentence, t.specific]));
  const inferred: InferredItem[] = toCheck.filter((t) => rec.output.includes(t.slice(0, 60)))
    .map((t) => { const sp = named.get(t); return { kind: 'specific', what: sp ? `"${sp.slice(0, 100)}", in: ${t.slice(0, 160)}` : t.slice(0, 160), settled: 'left in the piece for you to check', add: 'your source for it, given with --with' }; });
  // Report an unmet length after review and repair have finished.
  if (lengthTarget && lengthAsked) {
    const written = wordsWritten(rec.output); const how = lengthDistance(written) === 0 ? 'met' : low !== null && written < Math.ceil(low) ? 'short' : 'long';
    if (how !== 'met') inferred.push({ kind: 'length', what: `the request asks for ${lengthAsked.raw}`, settled: `${written.toLocaleString('en-US')} words written, too ${how}`, add: `atelier fix "make it ${lengthAsked.raw}"` });
  }
  if (sourceDraft) c.detail('Revised your draft using the brief. The run record shows which sentences stayed and in what order.');
  for (const l of inferredLines(inferred)) c.say(l);
  if (!review.ran && review.why) c.detail(`Self-review: not run (${review.why}).`);
  if (draftText && draftText !== rec.output) c.detail('The self-review revised the first draft; the first draft is kept on the record.');
  const spent = processSpentUsd() - c.spentBefore;
  // THE EVALUATION OF THIS RUN, as every run has one (cli/eval-run.ts): stored beside the record, carried by --json, read
  // by report, rate, eval and reproduce. Fault-isolated: it never costs the person the piece.
  let evaluation: EvalSummary | null = null;
  try {
    const ch = seen.checks;
    evaluation = buildRunEval({ L: c.L, rec, std: c.std, sensor: ch?.claimSensor, claimsOff: argv.includes('--allow-unsourced'), answers: false, unmeasured: ch?.listsBecause ?? null,
      ...(ch?.claimAct ? { claimAct: ch.claimAct } : {}), material: ch?.evidence ?? materialText, profile: fid?.profile ?? null, format: { words: null, shape: null, withheld: 0 }, taste: null, costUsd: spent,
      ...(rec.direct?.requestedLength ? { request: {
        asked: rec.direct.requestedLength.asked, met: rec.direct.requestedLength.met,
        detail: `${rec.direct.requestedLength.words} words written. ${lengthInstruction}`,
      } } : {}), durationMs: Date.now() - c.started, spend: spendBetween(ledgerBefore, processSpendByPurpose()), drafts: 1, applicability: [], report: seen.report, contract: false });
    putEval(c.L, evaluation);
  } catch (e) { c.say(`(the evaluation of this run could not be built: ${(e as Error).message.split('\n')[0]})`); }
  for (const l of evaluation?.record ? rulesLines(evaluation.record.entries, style?.by === 'model') : []) c.say(l);
  // WHAT THE GRAMMAR CHECKER WAS UNSURE OF, item by item, as the compiled path says it: listed, never changed.
  for (const l of grammarLines(seen.report)) c.say(l);
  // A TOTAL THE TABLE'S OWN ROWS DO NOT ADD UP TO (core/observers/totals.ts): arithmetic, listed, never changed
  const totals = totalsOff(rec.output);
  if (totals.length) c.say(totalsLine(totals));
  // what was corrected without a model (--fix-grammar, a qualified check's own correction), each change named
  if (fixedHere) c.say(`Repaired: ${fixedHere}.`);
  // HOW MUCH OF THE METHOD THE PIECE CARRIES OUT (core/eval/obligations.ts), the same line the compiled path says
  const mr = seen.report ? methodReading(c.std.requirements, seen.report) : null;
  if (mr) c.say(methodLine(mr));
  // A RULE NO COUNT CHECKS IS NOT READ HERE: the judgement reader runs only on the compiled path (--taste), so say so
  if (evaluation?.record?.entries.some((e) => e.dimension === 'STANDARD' && e.reason === 'NOT_MACHINE_CHECKABLE'))
    c.detail(`Judgement reader: not run (reporting only until your labels qualify it; --taste reads this run and records readings to label: atelier taste --skill ${c.name} --calibrate).`);
  if (style) { const st = style; for (const l of styleLines(styleOf, st.found, st.on, st.draft)) c.say(l); if (st.by !== 'model') c.detail(`(how you write was not read: ${st.why ?? 'no model'})`); }
  const json = {
    ...recordHead({ state: evaluation?.record?.state ?? null, standardVersionHash: c.sv.standardVersionHash, skillVersion: c.sv.skillVersionHash, certificate: rec.settings?.certificate ?? null, record: evaluation?.record ?? null }),
    eval: evaluation,
    // the questions were asked before the piece was written, and are listed before it
    // only the ones still open: an answered question listed here was asked of the person again by a host
    questions: questionsJson(asking.questions.filter((q) => !asking.answers.some((a) => a.id === q.id) && !(asking.passed ?? []).includes(q.id))), answers: asking.answers,
    output: rec.output, answer: rec.output, invocationId: rec.invocationId, skillVersion: c.sv.skillVersionHash, costUsd: Number(spent.toFixed(4)),
    ...(asPoints ? { copied: copiedRecord(rec.output, notesText) } : {}), rulesBroken: violated, brokenAt: Object.fromEntries((seen.report?.checked ?? []).filter((x) => violated.includes(x.requirementId)).map((x) => [x.requirementId, x.result.spans.slice(0, 3)])), cut: rec.repair?.storiesCut ?? [], toCheck, totals, plan: null, inferred, work: rec.work ?? null,
    direct: rec.direct ?? null, model: rec.observedRuntime?.resolvedModel ?? c.binding.requestedModel, maxTokens: runTokens,
  };
  return { rec, json, spent, budget, evaluation, claimAct: checks.claimAct };
}
