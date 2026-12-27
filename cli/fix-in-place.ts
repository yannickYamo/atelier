// cli/fix-in-place.ts — `atelier fix` CHANGES WHAT WAS NAMED AND KEEPS THE REST WORD FOR WORD.
//
// `atelier fix "<what to change>"` writes the run again with `--fix-of <the version of the piece complained of>`. Here the
// run does not draft at all: a reading locates the sentences the person's words are about (core/loop/surgical-fix.ts);
// only those are written again and spliced in by code, so nothing outside them can change; the whole piece is checked
// again against the standard and read against the author's range; and the terminal and the record show the diff
// (sentences changed of total, every span's before and after). Where the reading says the words are about the whole
// piece, or no model can read them, nothing happens here and the run writes the piece again whole, as it always did.
//
// THE SENTENCES IT WROTE ARE READ AS A RUN'S ARE (core/loop/own-words.ts), AND WHAT THE PERSON ASKED FOR IS THEIRS: one
// that leaves a slot or names someone nothing given holds is written again; one read as talk about the piece's own
// making is listed beside the piece and left as written. The person asked for that sentence a moment ago and reads the
// diff: a reading never deletes or rewords it. Only the sentences the fix wrote are open: every other stays word for word.
//
// What each fix removes is kept on its record (core/loop/corrections.ts): the next fix of the piece, or a run that writes
// it again whole, may not bring it back.

import * as store from '../core/state/store.js';
import * as fstore from '../core/state/fidelity-store.js';
import { putEval } from '../core/state/eval-store.js';
import type { InvocationRecord, SkillVersion, StandardVersion } from '../core/state/canonical-state.js';
import type { InferenceClient } from '../core/inference/client.js';
import { processSpentUsd } from '../core/inference/client.js';
import { readContext } from '../core/inference/reading.js';
import { readingAs } from '../core/inference/step-guard.js';
import { readOwnWords, withOwnWords, applyOwnWords, ownWordsNote, listable, type OwnWordsFix } from '../core/loop/own-words.js';
import { inferredItems, inferredLines } from '../core/loop/inferred.js';
import { acts, type VerifyReport } from '../core/observers/verify.js';
import { FIX_SCOPE, askedBack, fixSpans, fixUnitsOf, sentenceDiff, unchangedWhy, type Earlier } from '../core/loop/surgical-fix.js';
import { removedStretches, reintroducedRuns } from '../core/loop/corrections.js';
import { checkDraftAsync } from '../core/loop/run-repair.js';
import { readFidelity } from '../core/fidelity/profile.js';
import { recordHead } from '../core/eval/certificate.js';
import { deliveryLine } from '../core/eval/consequence.js';
import { stateLine } from '../core/eval/run-card.js';
import { checksFor, contextJudgeModel, servedExamples } from './checks.js';
import type { EvaluationRecord } from '../core/eval/record.js';
import { buildRunEval } from './eval-run.js';
import { sha, argv, flag, numericFlag, runFile, contextReaderClient, boundMaterial, claimReaderClient, claimReaderModel } from './runtime.js';
import { STRENGTH_READ } from '../core/direct/strength.js';
import { addedLines, SAID_UNREAD } from '../core/eval/wording.js';
import { writeAtomic } from '../core/state/fs-atomic.js';
import { resolve as resolvePath } from 'node:path';

/**
 * THE OWNER'S OWN WORDS: their method, their standard's statements, and the examples the skill is served. A stretch of them
 * is never a copy and never "removed" wording (core/loop/corrections.ts): it is theirs to use in any piece.
 */
export function ownWordsOf(L: store.StoreLayout, std: Pick<StandardVersion, 'requirements'> | null): string {
  return [store.getMethod(L)?.text ?? '', ...(store.getInferredMethod(L)?.steps ?? []).map((st) => st.text), ...(std?.requirements.map((q) => q.statement) ?? []), servedExamples(L)]
    .filter((t) => t.trim()).join('\n\n');
}

/** Every stretch the fixes of piece `of` have taken out of it so far, oldest first, less what the person asked back since. */
export function removedOfPiece(L: store.StoreLayout, of: string): string[] {
  const out = new Set<string>();
  for (const r of store.listInvocations(L).filter((x) => x.fix?.of === of).reverse()) {
    for (const x of r.fix?.restored ?? []) out.delete(x);
    for (const x of r.fix?.removed ?? []) out.add(x);
  }
  return [...out];
}

/**
 * WHAT WAS ASKED OF THIS PIECE BEFORE THIS FIX (core/loop/surgical-fix.ts, `Earlier`): the person's earlier words about it
 * (`--correcting` holds every complaint so far, this one last), and every span an earlier fix of it wrote, oldest first.
 */
export function earlierOfPiece(L: store.StoreLayout, of: string, instruction: string, correcting = flag('--correcting') ?? ''): Earlier {
  const tried = store.listInvocations(L).filter((x) => x.fix?.of === of).reverse()
    .flatMap((x) => (x.fix?.spans ?? []).map((sp) => ({ asked: x.fix?.instruction ?? '', before: sp.before, after: sp.after })));
  const all = correcting.trim(); const now = instruction.trim();
  const asked = all && now && all !== now && all.endsWith(now) ? all.slice(0, -now.length).replace(/\s*Also:\s*$/, '').trim() : '';
  return { ...(asked ? { asked } : {}), ...(tried.length ? { tried } : {}) };
}

export interface FixInPlace {
  readonly L: store.StoreLayout; readonly sv: SkillVersion; readonly std: StandardVersion; readonly name: string; readonly asked: string;
  /** the version of the piece to change, by its run */
  readonly fixOf: string;
  readonly material: readonly { readonly name: string; readonly text: string }[]; readonly materialText: string;
  /** the writer, made only once the reading has located spans to write */
  readonly writer: () => InferenceClient;
  /** what a run says, as invoke keeps it */
  readonly say: (line: string) => void;
  /** the settings the run was written under, as typed */
  readonly settings: readonly string[];
}

/**
 * The own-words read on a fixed piece, open only to the sentences the fix wrote (`written`): what changed, what was found
 * and left, and whether it was read. Kept on the run's acceptance rule: the fixes together, then one by one, never one
 * that breaks a rule the fixed piece held. Not on --no-repair, and nothing read without a small reader, said.
 */
async function ownWordsOfFix(text: string, written: readonly string[], from: { given: string; own: string }, model: string | null,
  recheck: (t: string) => Promise<VerifyReport | null>): Promise<{ text: string; fixes: OwnWordsFix[]; left: { sentence: string; why: string }[]; note: string; checked: boolean; why?: string }> {
  const none = (why: string) => ({ text, fixes: [], left: [], note: '', checked: false, why });
  if (argv.includes('--no-repair')) return none('--no-repair');
  if (!written.length) return none('the fix wrote no sentence');
  const client = model ? contextReaderClient() : null;
  if (!model || !client) return none('no small reader is set up');
  const read = await readOwnWords({ text, given: from.given, own: from.own, slots: argv.includes('--placeholders'), within: written }, readingAs('own-words', client), model,
    { spentUsd: 0, capUsd: 0.05, maxCalls: 1 });
  if (read.by !== 'model') return none(read.why ?? 'the reading could not be made');
  const left = listable(read.value.dropped);
  // WHAT THE PERSON ASKED FOR IS NEVER TAKEN BACK BY A READING: talk of the piece's own making is listed, not changed
  const making = read.value.fixes.filter((f) => !f.kind || f.kind === 'making');
  left.push(...making.map((f) => ({ sentence: f.sentence, why: ASKED_FOR })));
  const found = read.value.fixes.filter((f) => !making.includes(f));
  if (!found.length) return { text, fixes: [], left, note: '', checked: true };
  const broken = (r: VerifyReport | null): Set<string> => new Set((r?.checked ?? []).filter((x) => acts(x) && x.result.verdict === 'VIOLATED').map((x) => x.requirementId));
  const held = broken(await recheck(text));
  const holds = async (t: string): Promise<boolean> => [...broken(await recheck(t))].every((id) => held.has(id));
  let out = text; const fixes: OwnWordsFix[] = [];
  // ONLY A CHANGE THAT WAS MADE IS SAID AS MADE: a finding that could not be placed is listed as left
  const all = applyOwnWords(out, found, written);
  if (await holds(all.text)) {
    out = all.text; fixes.push(...all.applied);
    left.push(...found.filter((f) => !all.applied.includes(f)).map((f) => ({ sentence: f.sentence, why: 'it could not be placed in the sentences this fix wrote' })));
  } else for (const f of found) {
    // each is placed in the passages as they now stand (an earlier one of these may have changed the passage it is in)
    const open = written.map((w) => (out.includes(w) ? w : fixes.reduce((t, x) => withOwnWords(t, [x]), w)));
    const one = withOwnWords(out, [f], open);
    if (one !== out && await holds(one)) { out = one; fixes.push(f); } else left.push({ sentence: f.sentence, why: one === out ? 'it could not be placed in the sentences this fix wrote' : 'the text with the rewrite breaks a rule that held before' });
  }
  return { text: out, fixes, left, note: fixes.length ? ownWordsNote(fixes) : '', checked: true };
}

/** The most lines a fix says of what its piece says beyond the notes; the rest are counted. */
const GIVEN_LINES_MAX = 5;

/** Why a sentence read as talk about the piece's own making stands in a fix: the person asked for it. */
export const ASKED_FOR = 'you asked for this sentence, so it is left as written';

/** Two short lines a person reads of one span changed. */
const shown = (s: string): string => { const one = s.replace(/\s+/g, ' ').trim(); return one.length > 160 ? `${one.slice(0, 157)}…` : one || '(cut)'; };

/**
 * THE FIX, IN PLACE: null when the piece is to be written again whole (the reading says the words are about the whole
 * piece, no model could read them, or the version to fix is not on record); otherwise the piece as changed, the JSON a
 * machine reads, and the run's exit code.
 */
export async function fixInPlace(c: FixInPlace): Promise<{ output: string; json: Record<string, unknown>; record: EvaluationRecord | null; conformant: boolean } | null> {
  const started = Date.now(); const spentBefore = processSpentUsd();
  const prev: InvocationRecord | null = store.getInvocation(c.L, c.fixOf);
  if (!prev?.output.trim()) { c.say('(The version of the piece to change is not on record, so it is written again whole.)'); return null; }
  const instruction = (flag('--complaint') ?? flag('--correcting') ?? '').trim();
  const of = flag('--corrections-of') ?? prev.fix?.of ?? prev.invocationId;
  const piece = prev.output;
  // every sentence and every table row: a cell is something a person asks to change
  const sentences = fixUnitsOf(piece).map((s) => s.text);
  const model = contextJudgeModel();
  const scope = await readContext(FIX_SCOPE, { instruction, sentences }, model ? contextReaderClient() : null, model, { spentUsd: 0, capUsd: 0.05, maxCalls: 1 });
  if (scope.value.kind === 'WHOLE') {
    c.say(scope.by === 'model' ? 'What you asked is about the whole piece, so it is written again whole.'
      : `Which sentences "${instruction.slice(0, 80)}" is about could not be read (${scope.why ?? 'nothing to read'}), so the piece is written again whole.`);
    return null;
  }
  const ids = scope.value.ids;
  const ownText = ownWordsOf(c.L, c.std);
  // WHAT THE PERSON ASKS BACK, quoting it, is theirs again: no longer kept out of this fix or any later one.
  const kept = removedOfPiece(c.L, of); const restored = askedBack(instruction, kept, piece, ownText);
  const removed = kept.filter((x) => !restored.includes(x));
  const budget = { spentUsd: 0, capUsd: numericFlag('--cap', 1), maxCalls: numericFlag('--max-calls', 3 * ids.length + 2) };
  const earlier = earlierOfPiece(c.L, of, instruction);
  // AN ADDITION ("put that sentence back") goes beside the sentence the reading placed it after: nothing else is written
  const after = scope.value.after;
  const r = await fixSpans(c.writer(), budget, piece, ids, instruction, removed, { material: c.materialText, own: ownText, ...(after === undefined ? {} : { after, ownParagraph: scope.value.ownParagraph === true }) }, earlier);
  // A PROVIDER OR BUDGET ERROR on the spans: nothing was spliced, and the piece is written again whole, said.
  if (r.error) { c.say(`The sentences you named could not be written (${r.error}), so the piece is written again whole.`); return null; }
  // A span given back word for word changed nothing: it is not shown or recorded as a change (it is said below, with why).
  const written = r.applied.filter((a) => a.before.trim() !== a.after.trim());
  // THE CHECKS, made once: the own-words step is kept on them, and the whole piece is checked on them after
  // WHAT THIS FIX BROUGHT BACK is the person's again (their words now are the last): not held against the piece, here or later
  const broughtBack = r.back.length ? removed.filter((x) => reintroducedRuns(r.text, [x], piece, ownText).length > 0) : [];
  const keptOut = removed.filter((x) => !broughtBack.includes(x));
  const checks = { ...checksFor(c.L, { material: c.materialText, task: c.asked, context: { request: c.asked, material: c.material }, guardClaims: !argv.includes('--allow-unsourced') }),
    ...(keptOut.length ? { removed: { phrases: keptOut, previous: piece, own: ownText } } : {}) };
  // what was given: what the person asked of this fix, the request the piece was written for, its material, and the
  // author's own words (a name the person used in any of them is theirs)
  const given = [instruction, prev.input, c.materialText].filter(Boolean).join('\n\n');
  const own = await ownWordsOfFix(r.text, r.added !== undefined ? [r.added] : written.map((a) => a.after), { given, own: ownText }, model, (t) => checkDraftAsync(c.name, c.std, t, checks).catch(() => null));
  const text = own.text;
  const diff = sentenceDiff(piece, text, ids);
  const spans = written.map((a) => ({ before: a.before, after: own.fixes.length ? withOwnWords(a.after, own.fixes) : a.after })).reverse();
  const removedNow = removedStretches(spans, text);
  const named = ids.length === 1 ? `sentence ${ids[0]}` : `sentences ${ids.join(', ')}`;
  const lines: string[] = [];
  const outside = diff.outside === 0 ? 'nothing outside them changed' : `${diff.outside} outside them changed`;
  // WHAT DID NOT HAPPEN IS SAID FIRST: a fix that made one of three asked changes never opens on what it changed
  const notMade = r.targets.length - written.length;
  if (after !== undefined) {
    const where = after === 0 ? 'before the first sentence' : `after sentence ${after}`;
    lines.push(!written.length ? `Nothing was added ${where} (why is below).`
      : `Added what you asked ${where}; ${diff.outside === 0 ? 'nothing else changed' : `${diff.outside} other sentence(s) changed`}.`);
  } else {
    if (notMade > 0) lines.push(`${written.length} of the ${r.targets.length} passages your words are about ${written.length === 1 ? 'was' : 'were'} changed; ${notMade} could not be, and ${notMade === 1 ? 'stands' : 'stand'} as before (why is below).`);
    lines.push(`Changed ${diff.changed} of ${diff.total} sentences (${scope.by === 'code' ? 'you named' : 'your words were read as about'} ${named}); ${outside}.`);
  }
  for (const s of spans) lines.push(`  - ${shown(s.before)}`, `  + ${shown(s.after)}`);
  // A NAMED SENTENCE THAT STILL STANDS AS IT WAS is said with why, never passed over (its span kept, or given back word for
  // word). The sentence an addition stands beside is meant to stand: it is not one of them.
  const unchanged = after !== undefined && written.length ? [] : unchangedWhy(diff.unchangedNamed, r.targets, r.reverted);
  for (const u of unchanged) lines.push(`Sentence ${u.id}, which your words are about, is as it was: ${u.why}.`);
  if (r.retried.length) lines.push(`${r.retried.length === 1 ? `Sentence ${r.retried[0]} was` : `Sentences ${r.retried.join(', ')} were`} written again for you before; the writer was shown that try and what you asked then.`);
  if (restored.length) lines.push(`You asked for wording an earlier fix took out, so it may come back: ${restored.map((x) => `"${shown(x)}"`).join(', ')}.`);
  if (r.reintroduced.found.length) lines.push(`Wording an earlier fix took out came back in ${r.reintroduced.rewritten} span(s) and was written again${r.reintroduced.keptAsItWas ? `; ${r.reintroduced.keptAsItWas} span(s) brought it back again and were kept as they were` : ''}: ${r.reintroduced.found.map((x) => `"${shown(x)}"`).join(', ')}.`);
  else if (removed.length && !broughtBack.length) lines.push(`Nothing earlier fixes of this piece took out (${removed.length} stretch(es)) came back.`);
  if (broughtBack.length) lines.push(`Wording an earlier fix took out is back, because what you asked now brought it: ${broughtBack.map((x) => `"${shown(x)}"`).join(', ')}.`);
  // THE FIXED PIECE IS READ AGAINST WHAT WAS GIVEN, AS A RUN'S IS (core/direct/strength.ts): what this fix was asked counts
  // as given. Nothing is changed for it: what the person asked for stands, and what says more than, or other than, their
  // notes is shown beside them. A fix used to deliver its sentences unread ("faster" in the notes became "cheaper").
  const reader = argv.includes('--no-style') ? null : claimReaderClient();
  const strength = reader ? await readContext(STRENGTH_READ, { piece: text, given }, reader, claimReaderModel(), { spentUsd: 0, capUsd: 0.3, maxCalls: 1 }, 'other') : null;
  const said = strength?.by === 'model' ? [...strength.value.found.map((f) => ({ sentence: f.sentence, says: f.says })),
    ...(strength.value.unsure ?? []).map((u) => ({ sentence: u.sentence, says: u.says, check: true as const, ...(u.given ? { given: u.given } : {}) }))] : null;
  if (strength && !said) lines.push(SAID_UNREAD);
  const saidLines = addedLines({ asked: false, answered: false, passed: false, present: null, added: said ?? [] });
  lines.push(...(saidLines.length > GIVEN_LINES_MAX ? [...saidLines.slice(0, GIVEN_LINES_MAX - 1), `…and ${saidLines.length - GIVEN_LINES_MAX + 1} more sentence(s) to check against your notes: atelier report`] : saidLines));
  if (own.note) lines.push(own.note);
  lines.push(...inferredLines(inferredItems({ ownWords: own.fixes, ownWordsLeft: own.left })));
  if (!own.checked && own.why && own.why !== 'the fix wrote no sentence') lines.push(`The sentences written were not read for talk about the piece's own making: ${own.why}.`);
  if (r.work.some((w) => w.outside)) lines.push('(What the writer said outside its work field is kept on the record, never in the piece.)');
  // THE WHOLE PIECE, CHECKED AGAIN: the standard, and the author's range where the skill has one.
  const report = await checkDraftAsync(c.name, c.std, text, checks).catch(() => null);
  const profile = fstore.getProfile(c.L);
  // THE FULL ACCOUNT'S OWN LINES (--report): the range and where the record stands. What a person reads of the checks is
  // said once, by the run, in the words every run uses (core/eval/wording.ts).
  const account: string[] = [];
  if (profile) {
    const a = readFidelity(piece, profile); const b = readFidelity(text, profile);
    account.push(b.measured ? `Your range: ${b.inBand} of ${b.measured} of your counted features inside it (before the fix: ${a.inBand} of ${a.measured}).` : 'Your range: none of your counted features steer on this skill yet.');
  }
  const at = new Date().toISOString();
  const back = keptOut.length ? reintroducedRuns(text, keptOut, piece, ownText).map((x) => x.text) : [];
  const rec: InvocationRecord = { ...prev, invocationId: `i${sha(`${c.sv.skillVersionHash}|fix|${prev.invocationId}|${instruction}|${at}`).slice(0, 10)}`, at,
    provenance: 'FIX_EVALUATION', outputHash: sha(text), output: text, repair: undefined, selection: undefined,
    // what the earlier run's reading said of the piece is not this piece's: this fix's own reading, or none
    ...(prev.direct ? { direct: (({ story, given: _given, ...kept }) => ({ ...kept, ...(story ? { story: (({ added: _added, ...rest }) => rest)(story) } : {}), ...(strength ? { given: { strength: said ? 'read' as const : 'unavailable' as const, ...(said?.length ? { added: said } : {}) } } : {}) }))(prev.direct) } : {}),
    // A fix composes no repair chain: the invoking run's profile and route (core/loop/route.ts) are that run's, not this record's.
    settings: prev.settings ? (({ profile: _profile, route: _route, ...kept }) => kept)(prev.settings) : undefined,
    work: r.work.every((w) => w.delimited) ? { delimited: true, ...(r.work.some((w) => w.outside) ? { outside: r.work.map((w) => w.outside ?? '').filter(Boolean).join('\n\n').slice(0, 2000) } : {}) } : { delimited: false },
    fix: { of, from: prev.invocationId, instruction, by: scope.by, sentences: ids, diff: { total: diff.total, changed: diff.changed, outside: diff.outside }, spans, removed: removedNow, reintroduced: r.reintroduced, ...(unchanged.length ? { unchanged } : {}), ...(restored.length || broughtBack.length ? { restored: [...restored, ...broughtBack] } : {}), ...(after === undefined ? {} : { added: { after } }), ...(earlier.asked || r.retried.length ? { earlier: { asked: Boolean(earlier.asked), retried: r.retried } } : {}) },
    ...(keptOut.length ? { corrections: { removed: keptOut.length, reintroduced: back } } : {}),
    ...(own.fixes.length || own.left.length ? { inferred: inferredItems({ ownWords: own.fixes, ownWordsLeft: own.left }) } : {}) };
  store.putInvocation(c.L, rec);
  const spent = Math.max(budget.spentUsd, processSpentUsd() - spentBefore);
  let evaluation: ReturnType<typeof buildRunEval> | null = null;
  try {
    evaluation = buildRunEval({ L: c.L, rec, std: c.std, sensor: checks.claimSensor, claimsOff: argv.includes('--allow-unsourced'), answers: checks.format?.claims === 'list', unmeasured: checks.listsBecause ?? null,
      claimAct: checks.claimAct, material: checks.evidence ?? '', profile, format: { words: null, shape: null, withheld: 0 }, taste: null, costUsd: spent, durationMs: Date.now() - started,
      drafts: 1, report, contract: false, applicability: [] });
    putEval(c.L, evaluation);
  } catch (e) { lines.push(`(the evaluation of the fixed piece could not be built: ${(e as Error).message.split('\n')[0]})`); }
  const record = evaluation?.record ?? null;
  if (record) account.push(`${record.state.replace('_', ' ')} · ${stateLine(record)}${record.delivery ? ` · ${deliveryLine(record.delivery, record.state)}` : ''}`);
  for (const l of [...lines, ...account]) c.say(l);
  // What `atelier fix` needs to change this piece again: this version, what was asked, and the files given with it.
  writeAtomic(runFile('last-invocation.json'), JSON.stringify({ invocationId: rec.invocationId, skillName: c.name, input: rec.input, at, asked: c.asked,
    with: boundMaterial().filter((m) => m.path).map((m) => ({ name: m.name, path: resolvePath(m.path) })), settings: c.settings, skillVersion: c.sv.skillVersionHash }, null, 1));
  const json = { ...recordHead({ state: record?.state ?? null, standardVersionHash: c.sv.standardVersionHash, skillVersion: c.sv.skillVersionHash, certificate: rec.settings?.certificate ?? null, record }),
    output: text, answer: text, invocationId: rec.invocationId, skillVersion: c.sv.skillVersionHash, costUsd: Number(spent.toFixed(4)),
    rulesBroken: [], cut: [], toCheck: [],
    brokenAt: Object.fromEntries((report?.checked ?? []).filter((x) => acts(x) && x.result.verdict === 'VIOLATED').map((x) => [x.requirementId, x.result.spans.slice(0, 3)])), work: rec.work ?? null, report: [...lines, ...account], eval: evaluation, fix: { ...rec.fix, lines },
    inferred: rec.inferred ?? [], ownWords: { checked: own.checked, ...(own.why ? { why: own.why } : {}) } };
  return { output: text, json, record, conformant: evaluation?.result.conformant ?? false };
}
