// cli/commands/run.ts — `atelier run "<task>"`: the work, and under it the evaluation of it.
//
// `atelier invoke` is the engine and keeps its long report: every reading, what a draft cost, what was tried. `run`
// asks the engine for the same run and prints the work and its evaluation card (core/eval/run-card.ts), drawn from
// the run's one record (core/eval/record.ts): the owner's rules, what the request set, what was traced, each with
// what was observed of it. The engine's whole report is one flag away (--report) and is always kept with the run.
//
// It runs the engine as it is, in a process of its own, and reads the record it writes: there is one way a run
// happens, and this is a way of showing it.

import { deliveryLine } from '../../core/eval/consequence.js';
import { spawn } from 'node:child_process';
import { ASK_FD } from '../direct.js';
import { DATA, VALUED_OPTIONS, argv, die, flag, loadSession, boundMaterial, PROGRESS } from '../runtime.js';
import * as store from '../../core/state/store.js';
import { renderRunCard, type RunCard } from '../../core/eval/run-card.js';
import { OTHER_MODEL_NOTE, DECLINED_NOTE } from '../guided.js';
import { planFor } from '../../core/plan/execution-plan.js';
import type { EvalSummary } from '../../core/eval/summary.js';
import { listEvals } from '../../core/state/eval-store.js';
import type { StandardVersion, InferredItem, DirectRecord } from '../../core/state/canonical-state.js';
import { afterPieceLines, SAID_UNREAD, type StoryFinding } from '../../core/eval/wording.js';
import type { Span } from '../../core/observers/registry.js';
import { inferredLines } from '../../core/loop/inferred.js';

export interface EngineRun { readonly output: string | null; readonly invocationId: string; readonly costUsd: number; readonly cut?: readonly string[]; readonly toCheck: readonly string[];
  readonly report: readonly string[]; readonly eval: EvalSummary | null;
  /** every rule as it fared on the delivered text (cli/commands/invoke.ts, `rulesFared`); absent from a run that was not checked */
  readonly rules?: { readonly checked: readonly { readonly id: string; readonly statement: string; readonly materiality: string | null; readonly verdict: string; readonly detail: string }[];
    readonly unchecked: readonly { readonly id: string; readonly statement: string }[] } | null;
  /** a fix made in place (cli/fix-in-place.ts): what changed, said as the terminal shows it */
  readonly fix?: { readonly lines: readonly string[] };
  /** what the run decided for the person and what it was not given, beside the work (core/loop/inferred.ts) */
  readonly inferred?: readonly InferredItem[];
  /** whether the delivered text was read for talk about its own making, and why not */
  readonly ownWords?: { readonly checked: boolean; readonly why?: string };
  /** the editor's questions of a default run and the answers it had (cli/direct.ts); `direct` marks that run */
  readonly questions?: readonly { readonly id: string; readonly ask: string; readonly options: readonly string[] }[];
  readonly answers?: readonly { readonly id: string }[];
  readonly direct?: unknown }

/**
 * WHAT ONLY THE PERSON CAN SAY, WHERE NOBODY WAS THERE TO ASK (a pipe, a host, a script): said before the piece, which is
 * always written, with the writer deciding them this time and the one way to answer them on the next run.
 */
export function openQuestionLines(r: Pick<EngineRun, 'questions' | 'answers' | 'direct'>): string[] {
  if (!r.direct) return [];
  const open = (r.questions ?? []).filter((q) => !(r.answers ?? []).some((a) => a.id === q.id));
  if (!open.length) return [];
  return [`Only you can say ${open.length === 1 ? 'this' : 'these'}; the writer decided ${open.length === 1 ? 'it' : 'them'} this time:`,
    ...open.map((q) => `  - ${q.id}: ${q.ask}${q.options.length ? ` (${q.options.map((o, i) => `${String.fromCharCode(97 + i)}) ${o}`).join('; ')})` : ''}`),
    `  To answer, run again with --answers "${open.map((q) => `${q.id}=<${q.options.length ? 'letter or ' : ''}your words>`).join(',')}".`];
}

/**
 * WHAT THE PERSON TYPED, SORTED BY WHERE IT STANDS, never by what it says: the task is the first word that is no
 * option's value, the skill is what follows `--skill`, and everything else goes to the engine as it was typed. Read
 * by value, a task that happened to equal a model's name was taken for the model.
 */
export function sortArgs(tokens: readonly string[]): { skill: string | null; task: string | null; report: boolean; machine: boolean; rest: string[] } {
  let skill: string | null = null; let task: string | null = null; let report = false; let machine = false; const rest: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i]; const eq = t.startsWith('--') ? t.indexOf('=') : -1; const name = t.startsWith('--') ? t.slice(2, eq === -1 ? undefined : eq) : null;
    const value = (): string | null => (eq !== -1 ? t.slice(eq + 1) : tokens[i + 1] ?? null);
    const takesNext = name !== null && eq === -1 && (VALUED_OPTIONS.includes(name) || name === 'with');
    if (name === 'skill') skill = value();
    else if (name === 'task') task = value();
    else if (name === 'report') report = true;
    else if (name === 'json' || name === 'answer-only') { machine = true; rest.push(t); }
    else if (name !== null) { rest.push(t); if (takesNext && tokens[i + 1] !== undefined) rest.push(tokens[i + 1]); }
    else if (task === null) task = t;
    else rest.push(t);
    if (name !== null && takesNext) i += 1;
  }
  return { skill, task, report, machine, rest };
}

/**
 * WHAT WAS DONE TO THE DRAFT, in plain words, from what the run recorded: written again and why and whether that
 * worked, what was removed.
 */
export function doneOf(run: Pick<EngineRun, 'report' | 'cut'>): string[] {
  // The engine's sentences name rules by their ids and quote each: here, only what happened, as it ended.
  // A cut is said as a cut (cli/commands/invoke.ts, `redraftOutcome`): never counted as a draft written again.
  const cuts = run.report.filter((l) => l.startsWith('Cut for length') || l.startsWith('The draft runs long'));
  const all = run.report.filter((l) => /^(?:Written again|The draft (?:runs|leaves out|misses))/.test(l) && !cuts.includes(l)); const last = all.at(-1) ?? '';
  // a graded miss is "missed", a rule "left out": either still there is still missing
  const still = Number(/it now (?:leaves out|misses) (\d+)/.exec(last)?.[1] ?? 0); const kept = all.filter((l) => l.startsWith('Written again')).length;
  const times = kept > 1 ? `${kept} times` : 'once';
  const again = !all.length ? '' : !kept ? 'one more draft was tried and was no better, so the first was kept'
    : last.includes('nearer and still outside') || still || !last.startsWith('Written again') ? `written again ${times} for what was missing${still ? `; ${still} thing${still === 1 ? ' is' : 's are'} still missing` : '; the length is nearer and still off'}`
      : `written again ${times}, and it now holds what was missing`;
  const lastCut = cuts.at(-1) ?? '';
  const trimmed = !cuts.length ? '' : !cuts.some((l) => l.startsWith('Cut for length')) ? 'a cut for length was tried and was no better, so the draft before it was kept'
    : lastCut.startsWith('Cut for length') && lastCut.includes('it now holds') ? 'cut to its length' : 'cut for length; it is nearer and still long';
  const cut = run.cut?.length ?? 0;
  const budget = run.report.find((l) => l.startsWith('Repair stopped by the budget'));
  return [again, trimmed, budget ? budget.replace(/^Repair stopped/, 'repair stopped').replace(/\.$/, '') : '', cut ? `${cut} sentence${cut === 1 ? '' : 's'} removed (not found in your material)` : ''].filter(Boolean);
}

/** The card of a run: its record (core/eval/record.ts), what it cost, and what was done to the draft. */
export function cardFor(run: EngineRun): RunCard | null {
  const record = run.eval?.record;
  if (!record) return null;
  return { record, costUsd: run.costUsd, seconds: (run.eval?.durationMs ?? 0) / 1000, drafts: run.eval?.drafts ?? 1, done: doneOf(run), invocationId: run.invocationId };
}

/**
 * CAN THE WORK BE USED AS IT STANDS, AS AN EXIT CODE: the same rule however the run was asked for. Its delivery
 * (core/eval/consequence.ts) decides: BLOCK is 1; shipped, labelled or sent to a person is 0. A record written before
 * delivery was decided is read by its state. A run with no record is judged by the engine's own bar where it has one (a
 * structured output held by its contract), and is 1 where nothing evaluated it at all.
 */
export const exitFor = (e: EvalSummary | null | undefined): number => (e?.record ? ((e.record.delivery ? e.record.delivery.decision === 'BLOCK' : e.record.state === 'BLOCKED') ? 1 : 0) : e ? (e.result.conformant ? 0 : 1) : 1);

/** The evaluation of the run a machine asked for: from its JSON, or (for the bare answer) the one it stored since it began. */
function evalOfMachineRun(stdout: string, L: store.StoreLayout, began: string): EvalSummary | null {
  try { const j = JSON.parse(stdout) as Partial<EngineRun>; if (j && typeof j === 'object' && 'invocationId' in j) return j.eval ?? null; } catch { /* the bare answer */ }
  const last = listEvals(L)[0];
  return last && last.at >= began ? last : null;
}

/** The skill a run is for: the one named, or the one this folder built. Never a guess between two. */
function skillFor(named: string | null): string {
  return named ?? loadSession().skillName ?? die('which skill? This folder has built none. Name it: atelier run --skill <name> "<task>"');
}

/** Does the skill check the work against material, with none given? Said before the draft, and never a refusal. */
const needsMaterial = (std: Pick<StandardVersion, 'requirements'>, L: store.StoreLayout): boolean => planFor(std).readsMaterial && !store.getMaterial(L).length && !boundMaterial().length;

export async function run(): Promise<void> {
  const typed = sortArgs(argv.slice(1));
  const name = skillFor(typed.skill ?? flag('--skill') ?? null);
  const task = typed.task ?? die('give it something to do: atelier run "<your task>"');
  const engineArgs = ['invoke', '--skill', name, `--task=${task}`, ...typed.rest];
  // Asked for a machine's format, it is the engine's own output, untouched. The exit code is the run's all the same:
  // a script that reads only the code must not take a blocked output for a usable one.
  if (typed.machine) {
    const began = new Date().toISOString();
    // a stop asked of this command is passed on to the engine, which records what it has (cli/commands/invoke.ts): it is
    // waited for, never left running behind a script that has gone
    const r = await new Promise<{ stdout: string; status: number }>((done) => {
      const child = spawn(process.execPath, [...process.execArgv, process.argv[1], ...engineArgs], { stdio: ['inherit', 'pipe', 'inherit'] });
      let stdout = '';
      child.stdout.setEncoding('utf8').on('data', (d: string) => { stdout += d; });
      const onTerm = (): void => { child.kill('SIGTERM'); }; const onInt = (): void => { child.kill('SIGINT'); };
      process.on('SIGTERM', onTerm); process.on('SIGINT', onInt);
      const end = (status: number): void => { process.off('SIGTERM', onTerm); process.off('SIGINT', onInt); done({ stdout, status }); };
      child.on('error', () => { end(1); }); child.on('close', (code) => { end(code ?? 1); });
    });
    process.stdout.write(r.stdout);
    const code = r.status;
    process.exitCode = code !== 0 ? code : exitFor(evalOfMachineRun(r.stdout, { root: DATA, skillName: name }, began));
    return;
  }
  const L = { root: DATA, skillName: name };
  const active = store.getActive(L); const sv = active ? store.getSkillVersion(L, active) : null;
  const std = sv ? store.getStandard(L, sv.standardVersionHash) : null;
  // NEVER REFUSED FOR WHAT IS MISSING: the work is written, the rules that needed the material are shown as not
  // checked, and the person is told how to have them checked.
  if (std && needsMaterial(std, L)) process.stderr.write('This skill checks the work against material you give it, and none was given: those rules will show as not checked. To have them checked, add --with <file>.\n');
  // AT A TERMINAL THE EDITOR'S QUESTIONS COME BEFORE THE DRAFT, IN THIS RUN: the engine is handed the person's keyboard and
  // a descriptor onto their screen (cli/direct.ts, ASK_FD), and its two streams are still read whole. Anywhere else (a
  // pipe, a host, a script) nothing is asked, and the open questions are listed beside the piece as before.
  const asking = process.stdin.isTTY && process.stderr.isTTY;
  if (process.stderr.isTTY) process.stderr.write(asking ? 'reading your request…\n' : 'writing…\n');
  const startedAt = new Date().toISOString();
  const engine = await new Promise<{ code: number; out: string; err: string }>((done) => {
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1], ...engineArgs, '--json'],
      { env: { ...process.env, [ASK_FD]: asking ? '3' : '' }, stdio: asking ? ['inherit', 'pipe', 'pipe', process.stderr] : ['ignore', 'pipe', 'pipe'] });
    let out = ''; let err = ''; let partial = '';
    child.stdout?.setEncoding('utf8').on('data', (d: string) => { out += d; });
    // WHAT THE RUN IS DOING IS SHOWN AS IT COMES (cli/runtime.ts, `progress`), to a person and to a script alike; the rest
    // of the engine's stream is its account of the run, read whole afterwards as before. With nothing new for fifteen
    // seconds, one line says the run is still at work, on what, and for how long.
    // (at a terminal the questions come first, and a person answering is not a run at work: nothing is said until the engine's first line)
    const began = Date.now(); let stage = asking ? 'reading your request' : 'writing'; let lastSaid = Date.now(); let atWork = !asking; let quiet = 15_000;
    const tell = (line: string): void => { process.stderr.write(`${line}\n`); lastSaid = Date.now(); };
    // the first after fifteen seconds, then half as often each time up to once a minute: a long draft is five lines, not twenty
    const beat = setInterval(() => {
      if (!atWork || Date.now() - lastSaid < quiet) return;
      const sec = Math.round((Date.now() - began) / 1000);
      tell(`still at work (${Math.floor(sec / 60)}m ${sec % 60}s): ${stage}`); quiet = Math.min(60_000, quiet * 2);
    }, 5_000);
    child.stderr?.setEncoding('utf8').on('data', (d: string) => {
      const lines = (partial + d).split('\n'); partial = lines.pop() ?? '';
      for (const l of lines) { if (l.startsWith(PROGRESS)) { atWork = true; quiet = 15_000; stage = l.slice(PROGRESS.length); tell(stage); } else err += `${l}\n`; }
    });
    // A STOP ASKED OF THIS COMMAND IS PASSED ON, AND THE RUN IS WAITED FOR: the engine ends its model calls and records the
    // piece it has (cli/commands/invoke.ts), so what comes back is the piece with its unfinished checks said.
    const pass = (sig: NodeJS.Signals) => (): void => { stage = 'stopping: saving the piece as it stands'; tell(stage); child.kill(sig); };
    const onTerm = pass('SIGTERM'); const onInt = pass('SIGINT');
    process.on('SIGTERM', onTerm); process.on('SIGINT', onInt);
    const finish = (r: { code: number; out: string; err: string }): void => { clearInterval(beat); process.off('SIGTERM', onTerm); process.off('SIGINT', onInt); done(r); };
    child.on('error', (e) => { finish({ code: 1, out, err: `${err}${partial}atelier: ${e.message}\n` }); });
    child.on('close', (code) => { finish({ code: code ?? 1, out, err: err + partial }); });
  });
  let result: EngineRun | null = null;
  try { result = JSON.parse(engine.out) as EngineRun; } catch { /* the engine said why on its own stream */ }
  const work = result?.output ?? null;
  // A RUN THAT FAILED SAYS WHY, AND ONLY THAT: the engine's error, from its first line on (what to set, what to run again). Its account of the run so far (which reader
  // ran, what was not bound) is the report's, shown whole with --report or where no error line was written.
  if (!result || work === null) {
    const at = engine.err.search(/^atelier: /m);
    process.stderr.write(typed.report || at < 0 ? engine.err : engine.err.slice(at));
    // THE PIECE OF A RUN THAT DID NOT FINISH IS NOT LOST: where it is, and that the same request picks it up
    const left = store.getUnfinished(L);
    if (left && left.at >= startedAt) process.stderr.write(`Your piece was saved before the run stopped (${left.text.trim().split(/\s+/).length} words, ${left.stage === 'draft' ? 'as drafted' : 'as reviewed'}): ${store.unfinishedPath(L)}\nRun the same request again and it starts from that piece, not from nothing.\n`);
    process.exitCode = engine.code || 1; return;
  }
  // the engine's one line on a change of model (cli/commands/invoke.ts, `checkedBinding`) is the person's to read
  for (const l of engine.err.split('\n')) if (l.startsWith(OTHER_MODEL_NOTE) || l.startsWith(DECLINED_NOTE)) process.stderr.write(`${l}\n`);
  const goes = result.eval?.record?.delivery?.decision;
  // The piece is always handed over; what is listed under it is read off the record, and its full account stays behind --report.
  const card = cardFor(result);
  // WHAT ONLY THE PERSON KNOWS COMES BEFORE THE PIECE, wherever it was not asked: on the other stream, so the work is
  // still the only thing on this one, and the piece is always written.
  const open = asking ? [] : openQuestionLines(result);
  if (open.length) process.stderr.write(`${open.join('\n')}\n\n`);
  console.log(`${work.trimEnd()}\n`);
  // A FIX MADE IN PLACE SAYS WHAT CHANGED: sentences changed of total, and each span before and after.
  for (const l of result.fix?.lines ?? []) console.log(l);
  if (result.fix) console.log('');
  // A FIX THAT COULD NOT BE MADE IN PLACE WROTE THE PIECE AGAIN WHOLE, and says so: other sentences may have changed.
  if (!result.fix && typed.rest.includes('--fix-of')) console.log('The whole piece was written again with what you said, not only the sentences you named: other sentences may have changed.\n');
  // BESIDE THE WORK, NEVER IN IT: what the run decided for the person and what it was not given, with what to add (a fix in
  // place says its own, in its lines above)
  // what the run decided for the person and what the review set aside: the full account's (--report)
  if (!result.fix && typed.report) {
    const broke = (result.direct as { review?: { broke?: readonly string[] } } | undefined)?.review?.broke ?? [];
    const beside = [...(broke.length ? [`This is the first draft: the review of it was not used, because it broke a rule the draft held (${broke.join('; ')}).`] : []), ...inferredLines(result.inferred ?? []), ...(result.ownWords && !result.ownWords.checked && result.ownWords.why ? [`Not read for sentences about the piece's own making: ${result.ownWords.why}.`] : [])];
    if (beside.length) console.log(`${beside.join('\n')}\n`);
  }
  // THE EVALUATION IS PART OF WHAT A RUN RETURNS: one line on what the checks found, each thing left to the person, and
  // what to type next. The whole account, rule by rule, is one flag or one command away.
  const without = result.eval ? `  A structured output, held by its contract: ${result.eval.result.conformant ? 'it conforms' : `it does not conform (${result.eval.result.reasons.join('; ')})`}.` : '  This run was not evaluated: nothing is known about whether it holds your rules. See why: add --report';
  const delivery = result.eval?.record?.delivery;
  if (typed.report || !card) {
    for (const l of card ? renderRunCard(card, process.stdout.columns || 100) : ['── Evaluation ──', without]) console.log(l);
    // WHAT WAS DONE WITH IT (core/eval/consequence.ts), and where it waits when it went to a person.
    if (delivery) console.log(`\n${deliveryLine(delivery, result.eval?.record?.state)}${delivery.decision === 'PERSON' ? `\nSent to a person: it waits in atelier report --pending; rule on it with atelier rate ${result.invocationId} yes|no [--rule <id>].` : ''}`);
  } else {
    // AT MOST FOUR LINES UNDER THE PIECE, AND NO VERDICT WORD: a rule still not met, a name or figure nothing given holds,
    // then the way to fix it. Everything else is one flag away (--report).
    // a name or figure nothing given holds is said in the sentence it stands in (the run's list of sentences to check)
    const toCheck = ((result as { toCheck?: readonly unknown[] }).toCheck ?? []).map((x) => (typeof x === 'string' ? x : (x as { sentence?: string }).sentence ?? '')).filter(Boolean);
    const spans = new Map<string, readonly Pick<Span, 'text' | 'why'>[]>([...Object.entries((result as { brokenAt?: Record<string, Span[]> }).brokenAt ?? {}), ['specifics', toCheck.map((text) => ({ text, why: '' }))]]);
    const direct = result.direct as Pick<DirectRecord, 'method' | 'revision' | 'style' | 'review' | 'given'> & { story?: StoryFinding & { readonly strength?: string } } | undefined;
    const length = (result.inferred ?? []).filter((item) => item.kind === 'length').map((item) => `Length: ${item.settled} for ${item.what.replace(/^the request asks for /, '')}.`);
    const method = direct?.revision && direct.method && direct.style?.on === 'piece' && direct.style.by === 'model'
      ? direct.style.found.filter((step) => step.kind === 'step' && step.held === false)
        .map((step) => `Method to review: ${step.text.slice(0, 110)}`)
      : [];
    const review = direct?.review;
    const warning = review && !review.ran && review.why?.startsWith('the review could not run') ? ['Review couldn’t finish. This is the first draft.'] : [];
    // A CHECK THAT DID NOT RUN IS NEVER A CHECK THAT FOUND NOTHING: where the reading of the piece against what was given
    // could not be made, that is said first, and the piece is not left to read as checked.
    const unread = direct?.given?.strength === 'unavailable' || direct?.story?.strength === 'unavailable' ? [SAID_UNREAD] : [];
    const lines = afterPieceLines(card.record, spans, result.invocationId, direct?.story ?? (direct?.given?.added ? { asked: false, answered: false, passed: false, present: null, added: direct.given.added } : null), [...unread, ...warning, ...length, ...method]);
    if (!direct) for (const l of lines) console.log(l);
    else if (warning.length) console.log(`${[...unread, warning[0]].join('\n')} See details: atelier report ${result.invocationId}`);
    else if (lines.length > 1) console.log(lines.join('\n'));
    if (goes === 'PERSON') console.log(`Sent to a person: atelier rate ${result.invocationId} yes|no`);
  }
  if (typed.report) console.log(`\n${result.report.join('\n')}`);
  process.exitCode = engine.code !== 0 ? engine.code : exitFor(result.eval);
}
