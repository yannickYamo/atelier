// cli/commands/invoke.ts — Serving the package and recording what came back.
//
// Split out of a 1,700-line entry point. The shared ground — session, run transitions,
// the provider factory, host selection — lives in ../runtime.js and is imported, so a
// command file reads as one job rather than as a slice of everything.

import { wordsOf as overlapWords } from '../../core/observers/overlap.js';
import { inRepairChain, stepGuarded, outOfStepCalls, readingAs } from '../../core/inference/step-guard.js';
import { existsSync, readFileSync, writeSync } from 'node:fs';
import { methodReading, methodLine } from '../../core/eval/obligations.js';
import type { CheckContext } from '../../core/observers/registry.js';
import { checksFor, claimInstrumentOf, contextJudgeFor, contextJudgeModel, smallReaderFor, CLAIMS_MODEL_DEFAULT, shortFormRequest, staleChecks } from '../checks.js';
import { regressions, readAtLength, featureParamsOf, ruleParamsOf, applyStep, unmeasuredIn, type ParamsOf, type Proposed, type Vetoes } from '../../core/loop/repair.js';
import { answerSentences, judgedSituations } from '../../core/loop/answer-claims.js';
import { groundCarried, carriedClaims, groundingNote, type GroundingResult } from '../../core/loop/grounding.js';
import { readOwnWords, withOwnWords, ownWordsNote, listable, type OwnWordsFix } from '../../core/loop/own-words.js';
import { inferredItems, inferredLines } from '../../core/loop/inferred.js';
import { withoutServedNotes } from '../../core/loop/echo.js';
import { profileOf, asksParts, type Profile } from '../../core/loop/profile.js';
import { routeOf, routeOn, type Route, type PassName } from '../../core/loop/route.js';
import { certificateFor, claimStandingOf, recordHead, RECORD_SCHEMA } from '../../core/eval/certificate.js';
import { deliveryLine, deliveryOutcome, STRICT_EXIT } from '../../core/eval/consequence.js';
import { runLatitude, type RunLatitude } from '../latitude.js';
import { latitudeBrief } from '../../core/observers/latitude.js';
import { SLOT_NOTE } from '../../renderers/agent-skill/render.js';
import { EXECUTION_BRIEF, briefNote, applyingSteps, setAsideSteps, unresolvedSteps, type BriefStep, selectMoves, type MoveSelection } from '../../core/loop/execution-brief.js';
import { MOVE_CASES, eligibleMoves } from '../../core/loop/move-cases.js';
import { MOVE_READER, countOutcomes } from '../../core/taste/move-reader.js';
/** Reading calls a run makes by default on a long request: two batches of twelve rules, each read twice. */
const READ_CALLS_DEFAULT = 4;
import { readContext } from '../../core/inference/reading.js';
import { METHOD_UNITS, unitFloor } from '../../core/method/decision-units.js';
import { stepsOf } from '../../core/method/standard.js';
import { needsNote, needsNothing } from '../../core/loop/task-needs.js';
import { beforeTheDraft, questionsJson } from '../prewrite.js';
import { deepAsked, deepFacts, deepDirection, bandsFor, goldenOf, excerptsOf, reviewKit, reviewEnrichment, deepRunId, enricherFor, deepRecord, deepLines, reviewNote, regatherNote, DEEP_USD, DEEP_CALLS, type DeepBands, type DeepReader, type DeepTrace } from '../deep.js';
import { readLoops } from '../../core/story/loops.js';
import { readNovelty, thinTargets } from '../../core/story/novelty.js';
import { storyTargets } from '../../core/story/checks.js';
import { reviewDraft, type Review, type ReviewInput } from '../../core/review/reviewer.js';
import { runFixLoop, FIXES_APPLIED, type FixLoopResult, type SpanWriter } from '../../core/review/fix-loop.js';
import { chooseDraft } from '../../core/review/choose.js';
import { writeSpan } from '../../core/loop/surgical-fix.js';
import type { Card, Rubric } from '../../core/library/schema.js';
import { withoutPlanLines, figuresAndNames, type PiecePlan } from '../../core/loop/piece-plan.js';
import { checkReadsMaterial } from '../../core/observers/written.js';
import { writtenAsSentences, copiedRecord, POINTS_LINE, POINTS_NOTE, pointsNote } from '../../core/loop/material-points.js';
import { refineToStandard, checkDraft, checkDraftAsync, withWaivers, enforceClaims, heavyCut, listedClaims, brokenByCut, gradedRules, PUBLIC_FACTS, INCONCLUSIVE, UNREAD, REPAIR_PASSES, repairVetoes, type CheckOptions } from '../../core/loop/run-repair.js';
import { signalChecks, displacement, isSignal, ownerWords, authorRatesNote, ruledFeatures } from '../../core/loop/graded.js';
import { steeredShape, steersMiss, shapeLengthAim } from '../../core/loop/shape-steer.js';
import { packageHashOf } from '../../core/state/receipt.js';
import { signalDistance } from '../../core/observers/selection.js';
import { featureOf, featureMove } from '../../core/observers/features.js';
import { acts, notRun, verifyText, type VerifyReport } from '../../core/observers/verify.js';
import { isGrammarNote, readGrammar, toCheckList, grammarListed } from '../../core/observers/grammar.js';
import { readFidelity } from '../../core/fidelity/profile.js';
import { factLedger, factCoverage, type Fact } from '../../core/loop/fact-ledger.js';
import { claimUnitsOf } from '../../core/loop/claims.js';
import { steerTowardRange, type Application } from '../../core/fidelity/structural.js';
import { LOOP_SETTINGS, DIVERSITY_TEMPERATURES, type FidelityProfile, type FidelityReading, type FidelityRecord, type ImplementationSettings, type ControllerSettings } from '../../core/fidelity/types.js';
import { isGeneralScope } from '../../core/state/canonical-state.js';
import type { RepairRecord, RepairEdits, GradedRecord, Requirement, ControllerRecord, ControllerDecisionRecord, ShapeRoundSteps, StandardVersion } from '../../core/state/canonical-state.js';
import { askedForRedraft, redraftHandOff, controllerRecord, recordTarget, stepLedger, stepsTaken, stepWords, type StepLedger, DEFAULT_COST, DEFAULT_EFFECT, ENFORCED_WEIGHT, SETTLED_ERROR, TARGETS_PER_STEP } from '../../core/loop/controller.js';
import { releaseFor, implementationBlock } from '../fidelity.js';
import { buildRunEval, copyLimit, guardPiecesOf } from '../eval-run.js';
import { fixInPlace, removedOfPiece, ownWordsOf } from '../fix-in-place.js';
import { reintroducedRuns } from '../../core/loop/corrections.js';
import { needsReview } from '../../core/eval/record.js';
import { renderPanel, type EvalSummary } from '../../core/eval/summary.js';
import { putEval } from '../../core/state/eval-store.js';
import { renderRetrieved } from '../../core/fidelity/retrieval.js';
import { lexicalNearness, readerNearness, nearWeight, referenceWeight, retrieveNear, type Nearness } from '../../core/fidelity/nearness.js';
import { gradeSubjects, SUBJECT_READER_VERSION } from '../../core/fidelity/subject-reader.js';
import type { ContextJudge } from '../../core/loop/context-judge.js';
import { spendOneWithResult, type DraftVariant, type Written } from '../../core/loop/run-once.js';
import { planSections, sectionBlock, joinSections, MAX_SECTIONS, type SectionPlan } from '../../core/fidelity/sections.js';
import * as fstore from '../../core/state/fidelity-store.js';
import * as vstore from '../../core/state/voice-store.js';
import { decideRegister, registerDistance, registerThreshold, type RegisterDecision } from '../../core/voice/register.js';
import { featureTrait, split, type TransferPolicy } from '../../core/voice/transfer.js';
import { voicePass, MAX_PARAGRAPHS, type VoiceParagraph } from '../../core/voice/pass.js';
import { MIN_PAIRS, type PairBank } from '../../core/voice/pairs.js';
import { typicalityOf, typicalityInContext, type TypicalityCalibration } from '../../core/fidelity/typicality.js';
import { valuesOf } from '../../core/fidelity/profile.js';
import { localContext, type LocalContext } from '../../core/fidelity/context.js';
import { densityRatio, drawIndex, seedOf } from '../../core/fidelity/sampling.js';
import { scoreDetector } from '../../core/fidelity/stylometry.js';
import { chainOf, sampleSkeleton, skeletonBlock, followed, NEAR_WEIGHT, type MoveChain } from '../../core/structure/skeleton.js';
import { readStructure, STRUCTURE_READER_VERSION, type StructureMove } from '../../core/structure/moves.js';
import { structureModel } from './fidelity.js';
import { checkClass } from '../../core/observers/doc-class.js';
import { readTaste, tasteRules, describeTaste, applicabilityFor, vetoMisses, readCoverage, type TasteReading, type ReadBounds } from '../../core/taste/reader.js';
import { tastePermissions } from '../../core/taste/calibration.js';
import { refineTaste } from '../../core/taste/repair.js';
import { overlapIndex, formTokensOut, sentencesKept, sentencesAdded } from '../../core/observers/overlap.js';
import { recordTaste, readerModel, readerClient as readerClientFor } from './taste.js';
import { processSpentUsd, stopInferenceNow, processSpendByPurpose, spendBetween, type Budget, type InferenceClient, type SpendPurpose } from '../../core/inference/client.js';
import { countWords, wordsWritten } from '../../core/eval/size.js';
import { MATERIAL_NOT_BOUND, CONDITIONAL_NOT_BOUND } from '../../core/eval/record-build.js';
import { statedLength, statedLengths, againstStated, statedBounds, notHeldBecause, inWords, ownLengthBand, againstBand, type StatedLength } from '../../core/intake/length.js';
import { proseWords } from '../../core/observers/style.js';
import { citesLines, numbered, citedLines } from '../../core/loop/locators.js';
import { composeServed, forThisRequest, withoutPersonaBlocks } from '../served.js';
import { servedLayersOf } from '../../core/eval/stages.js';
import { findOwnershipBreaches, describeBreaches } from '../../core/state/output-ownership.js';
import { assertHistoryNotServed, foldRepairs } from '../../core/architecture/repair-memory.js';
import type { SkillVersion, InvocationSettings, InferredItem } from '../../core/state/canonical-state.js';
import * as store from '../../core/state/store.js';
import { formatOf } from '../../core/observers/formats.js';
import { planFor } from '../../core/plan/execution-plan.js';
import { checkSatisfiable, describeSatisfiability, type SatisfiabilityVerdict, describeAssumed } from '../../core/state/prerequisite.js';
import { resolveProvenance } from '../../core/fidelity/provenance.js';

import { runOnce, draftMaxTokens } from '../../core/loop/run-once.js';
import { inferenceTrace } from '../runtime.js';
import { runDirect, directWhyNot, withDirectLimits, askedByRun, askOut } from '../direct.js';
import { version } from '../help.js';
import { writeAtomic } from '../../core/state/fs-atomic.js';
import { compareBindings, describeMismatch, describeNewSurface, detectResolvedModelDrift, bindingHash } from '../../core/runtime/binding.js';
import { resolve as resolvePath } from 'node:path';
import { sha, DATA, VALUED_OPTIONS, die, argv, flag, flagEach, clientAndBinding, describeBinding, numericFlag, positional, boundResources, boundMaterial, assertSkillName, runFile, clientFor, callsSeen, thinkingOfCalls, thinkingBlocksOfCalls, contextReaderClient, contextReaderModel, canReach } from '../runtime.js';import { howHeld } from '../how-held.js';
export { howHeld };


/**
 * What a skill serves, resolved once and shared.
 *
 * EXTRACTED rather than copied. The held-out reference test needs to generate from exactly the payload
 * `invoke` generates from — same package, same routing, same delivery proof — and a second composition
 * path would be two owners of one question. If they ever disagreed, the reference result would describe
 * a payload no user ever received, which is the confound this whole module exists to rule out.
 */
export interface ServedSkill {
  readonly L: store.StoreLayout;
  readonly sv: SkillVersion;
  readonly servedText: string;
  readonly servedHash: string;
  readonly contractFile: string | null;
  readonly delivery: ReturnType<typeof deliveryOf>;
}

const deliveryOf = (materializedHash: string, servedHash: string, files: string[], servedExamples: string[], withheld: string[]) => ({
  expectedPackageHash: materializedHash, servedPackageHash: servedHash,
  matched: servedHash === materializedHash, servedFiles: files, servedExamples, withheldByContext: withheld
});

export function resolveServedSkill(name: string, opts: { readonly index?: boolean } = {}): ServedSkill {
  const L: store.StoreLayout = { root: DATA, skillName: name };
  // A CANDIDATE is served by explicit id and is NOT active. That asymmetry is the product: a person
  // must be able to run the thing being proposed WITHOUT it having been adopted first.
  const wanted = flag('--candidate') ?? store.getActive(L) ?? die(`no active version for ${name}. Build it first.`);
  return resolveServedVersion(L, wanted, flag('--context') ?? '', opts);
}


/**
 * What a SkillVersion serves a model, exactly as `invoke` serves it: SKILL.md and every example file
 * whose condition holds, fenced as reference material. `fix`'s candidate run and the regression floor's
 * runs serve through this too, so a comparison between two versions is never a comparison between two
 * ways of serving them.
 */
export function resolveServedVersion(L: store.StoreLayout, wanted: string, context: string, opts: { readonly index?: boolean } = {}): ServedSkill {
  const sv = store.getSkillVersion(L, wanted) ?? die(`SkillVersion ${wanted} is missing from the store.`);
  const pkg = store.getPackage(L, sv.materializedHash)
    ?? die(`package ${sv.materializedHash} is not in the store — this SkillVersion was built before packages were persisted, so what it served cannot be reconstructed. Rebuild it.`);
  if (pkg.files['SKILL.md'] === undefined) die('the stored package has no SKILL.md.');
  const { servedText, servedExamples, withheld } = composeServed(pkg.files, context, opts);
  const contractFile = pkg.files['contracts/output.schema.json'] ?? null;
  // WHAT WAS TRIED ON THE WAY TO A SKILL IS NOT PART OF THE SKILL. Nobody ratified it, and
  // independent measurement says showing an accumulated knowledge layer to the component doing the
  // work makes the work worse (63.7% -> 60.9%, arXiv 2608.27454) while showing it to the component
  // proposing changes makes it better. Checked here rather than trusted, because the two live in
  // the same store and one careless template is all it would take.
  assertHistoryNotServed(servedText, foldRepairs(store.readEvents(L)));
  // THE ONE PACKAGE HASH (core/state/receipt.ts, `packageHashOf`). A version built before 1.1 recorded the hash of
  // its files in writing order, which the stored package keeps: it is served by that hash, never refused for it.
  const canonical = packageHashOf(pkg.files);
  const servedHash = canonical !== sv.materializedHash && sha(JSON.stringify(pkg.files)) === sv.materializedHash ? sv.materializedHash : canonical;
  const delivery = deliveryOf(sv.materializedHash, servedHash, Object.keys(pkg.files), servedExamples, withheld);
  if (!delivery.matched) {
    die(`DELIVERY FAILURE: SkillVersion ${sv.skillVersionHash} expects package ${sv.materializedHash} but the stored artefact hashes to ${servedHash}. Nothing was invoked. The implementation on disk is not the implementation on record.`);
  }
  return { L, sv, servedText, servedHash, contractFile, delivery };
}

// ── invoke ──────────────────────────────────────────────────────────────────────────────────
/**
 * RUN THE SKILL, FOR REAL, AND RECORD WHAT RAN.
 *
 * This is the first execution surface Atelier has ever owned, and it exists because nothing else
 * can answer the question a repair depends on: *what exact implementation produced the output the
 * person disliked?* Until now a skill was built, installed, and then left; whatever happened next
 * happened inside a host Atelier never saw.
 *
 * ─── IT SERVES THE STORED PACKAGE. IT DOES NOT RE-DERIVE ONE. ───────────────────────────────────
 *
 * `study test` builds its arm by re-rendering rule statements out of the standard — no architecture,
 * no carriers, no sections. That is a second, quieter renderer, and anything measured through it is
 * measured on an artefact the product never installs. Doing the same here would make every carrier
 * escalation invisible to the very loop built to exercise it. So the bytes come from the package on
 * record, and the hash of what we serve is checked against the hash the SkillVersion claims.
 *
 * That check IS `deliveryEvidence`. It is also the whole of the DELIVERY_FAILURE route: a tampered
 * or stale artefact is caught here, deterministically, before any model is asked anything.
 */
/**
 * WHERE THE AUTHOR'S OWN LENGTH APPLIES. The request states no length and asks for no detail or brevity; it asks
 * for no shape of its own (code, a list, one line); the skill writes pieces, not answers, whose length belongs to
 * the request; the request is in the register the pieces are in; and the run is not a contract check or a long
 * piece planned section by section; nor is it a short form (a post on X) from a standard read from longer pieces, whose
 * length those pieces cannot speak to. Anywhere else the span of the pieces says nothing about this output.
 */
export const ownLengthApplies = (c: { stated: boolean; asked: boolean; shape: boolean; contract: boolean; answers: boolean; outOfRegister: boolean; sections: boolean; ruled?: boolean; shortForm?: boolean }): boolean =>
  !c.stated && !c.asked && !c.shape && !c.contract && !c.answers && !c.outOfRegister && !c.sections && !c.ruled && !c.shortForm;
/** Does the owner require a length of the whole work, in words? Then that is the length, and their pieces' span adds no second one. */
export const lengthIsRuled = (std: Standard | null): boolean => (std ? planFor(std).rulesLength : false);

/**
 * GRADED BY DEFAULT. A counted feature your pieces hold (a FEATURE rule of the standard, a SIGNAL band of the profile)
 * acts on every draft: it is repaired toward your range and never fails a draft (core/loop/run-repair.ts,
 * `CheckOptions.graded`). `--graded none` is the one switch, and turns it off for a run; anything else is refused.
 */
export function gradedFeatures(spec: string | undefined): CheckOptions['graded'] | undefined {
  if (spec === undefined) return 'all';
  if (spec.trim() === 'none') return undefined;
  return die(`--graded takes only none, which turns off the steering of your counted features and of your pieces' shape for this run; it is on by default (got "${spec}").`);
}
/** How many words a count is outside a band; 0 inside it. */
export const wordsOutside = (n: number, band: readonly [number, number]): number => (n < band[0] ? band[0] - n : n > band[1] ? n - band[1] : 0);

/**
 * A LENGTH THE METHOD STATES IS ITS DEFAULT: a request that states its own, in the same unit, sets it for the run,
 * and these are the method's rules it then sets aside. "A detailed answer" names no number and moves no cap; a
 * request for 600 words says nothing about a limit in characters.
 */
export function lengthRulesTheRequestSets(std: Standard | null, stated: StatedLength | null, held = true): Requirement[] {
  if (!std || !stated) return [];
  // The length of the whole work only: a request for 600 words says nothing about how long one section runs.
  return std.requirements.filter((q) => q.measurement?.observer === 'LENGTH' && !q.measurement.params.in
    // A request in pages is held in words (core/intake/length.ts, `inWords`), so it sets aside the method's words too,
    // where it is held: a length shown as not counted replaces nothing.
    && [stated.unit, held ? inWords(stated)?.unit : undefined].includes(((q.measurement.params.unit as readonly string[] | undefined)?.[0] ?? 'words').toLowerCase() as StatedLength['unit']));
}

/** What a run says of the places its output cites, for a skill that cites lines (core/loop/locators.ts). */
export function lineCitationsLine(output: string, material: readonly { name: string; text: string }[]): string {
  const cited = citedLines(output, material); const off = cited.filter((c) => c.why);
  if (!cited.length) return 'Line citations: none found in the output in the form path:line, though this skill cites lines.';
  return `Line citations: ${cited.length - off.length} of ${cited.length} point at a line of the material with something on it${off.length ? `; not: ${off.slice(0, 6).map((c) => `${c.path}:${c.line} (${c.why})`).join(', ')}` : ''}.`;
}

/** What a run says of its length, where the request named none and the author's own pieces set it. */
export function ownLengthLine(output: string, band: readonly [number, number], span: readonly [number, number]): string {
  const written = proseWords(output); const how = againstBand(written, band);
  return `Length: ${written.toLocaleString('en-US')} words. The request names none; your pieces run ${span[0]} to ${span[1]}, shortest to longest${how === 'met' ? '' : `, and this is ${how} of what they span (${band[0]} to ${band[1]})`}.`;
}

/**
 * WHAT THE PERSON SAID WAS WRONG WITH THE LAST VERSION OF THIS PIECE (`atelier fix`), told to the writer beside the
 * task. It is no part of what was asked: a number in a complaint is not a length, and the complaint is not material.
 */
export const correctionFor = (said: string | undefined): string => (said?.trim()
  ? `\n\n(An earlier version of this piece was not right. The person who asked for it said, in their words: "${said.trim().replace(/"/g, "'")}". Write the piece so that this is put right, and change nothing else about what was asked.)` : '');

/** What a length asked in pages comes to in words, as the writer and the person are told it: " (about 500 to 1,000 words)". */
export function pagesInWords(s: StatedLength | null): string {
  const w = s?.unit === 'pages' ? inWords(s) : null;
  if (!w) return '';
  const [lo, hi] = statedBounds(w); const n = (x: number): string => Math.round(x).toLocaleString('en-US');
  return ` (about ${lo !== null && hi !== null && lo !== hi ? `${n(lo)} to ${n(hi)}` : n(hi ?? lo ?? 0)} words)`;
}

/**
 * WHERE INSIDE THE LENGTH ASKED THE WRITER AIMS. Told "about 500 to 1,000 words", eight writers aimed at the top and
 * ran 1,006 to 1,104; six then had sentences cut, and four of those read broken. A writer who plans the piece to a
 * length keeps it whole; a cut after the fact does not. So a range is aimed at three fifths of the way up, a ceiling
 * at about 85% of it, a target at itself: drafts run past what they aim for, and the aim leaves that room.
 */
function writingAim(w: StatedLength): number | null {
  const [lo, hi] = statedBounds(w); const tens = (x: number): number => Math.max(10, Math.round(x / 10) * 10);
  if (w.kind === 'target' || w.kind === 'exact') return w.target;
  if (hi !== null) return tens(lo !== null ? lo + 0.6 * (hi - lo) : 0.85 * hi);
  return lo;
}

/** What the writer is told of the length the request states: as it was said, in words where it was said in pages, and, where it is held, where to aim. */
export function lengthToWriteTo(asked: string, stated: StatedLength): string {
  const held = notHeldBecause(asked, stated) === null ? inWords(stated) : null; const aim = held ? writingAim(held) : null;
  return `\n\nThe request states its length: ${statedLengths(asked).map((x) => x.raw).join(', ')}${pagesInWords(stated)}. Write to that length${aim ? `: aim for about ${aim.toLocaleString('en-US')} words, since drafts run past what they aim for` : ''}. The length my own pieces run does not apply to this request.`;
}

/** The length a request states in words, against what was written: the request's own constraint on this one output. */
export function requestLength(output: string, asked: StatedLength): { asked: string; met: boolean | null; detail: string } {
  const written = wordsWritten(output); const how = againstStated(written, asked);
  const [lo, hi] = statedBounds(asked); const n = (x: number): string => Math.round(x).toLocaleString('en-US');
  const allows = lo !== null && hi !== null ? (lo === hi ? `exactly ${n(lo)}` : `${n(lo)} to ${n(hi)}`) : lo !== null ? `${n(lo)} or more` : hi !== null ? `${n(hi)} or fewer` : '';
  // THE LENGTH AND THE RANGE, EITHER WAY: inside, the record says what the request allows beside what was written.
  return { asked: asked.raw, met: how === 'met', detail: `${written.toLocaleString('en-US')} words written${how === 'met' ? (allows ? `, within the ${allows} it allows` : '') : `: too ${how}, it allows ${allows}`}${asked.read ? ` (${asked.read})` : ''}` };
}

/** Each rule as it fared on the delivered text, and the rules no check reads: the evaluation, rule by rule. */
export function rulesFared(report: VerifyReport | null): { checked: { id: string; statement: string; materiality: string | null; verdict: string; detail: string; listed?: { text: string; why: string }[] }[]; unchecked: { id: string; statement: string }[] } | null {
  if (!report) return null;
  // The grammar checker's uncertain constructions are listed item by item: each stretch, and why it was only listed.
  return { checked: report.checked.map((c) => ({ id: c.requirementId, statement: c.statement ?? c.requirementId, materiality: c.materiality ?? null, verdict: c.result.verdict, detail: c.result.detail,
    ...(isGrammarNote(c) || grammarListed(c) ? { listed: c.result.spans.map((sp) => ({ text: sp.text, why: sp.why })) } : {}) })),
    unchecked: report.unchecked.map((u) => ({ id: u.requirementId, statement: u.statement })) };
}

/** One draft's counts, as `invoke --drafts N` ranks them. */
export interface DraftScore {
  readonly req: number; readonly taste: number; readonly tells: number; readonly all: number; readonly signal: number | null; readonly style: number;
  /** the owner's written checks (qualified or not) the draft fails: the method's own reading of the work, ranked before any count */
  readonly method?: number;
  /** steering features outside the author's range, and how far in total (core/fidelity/profile.ts); 0 without a profile */
  readonly outside?: number; readonly outsideBy?: number;
  /** the style detector's P(model-written), when the skill has one: a tie-breaker, never more */
  readonly detector?: number | null;
  /** words outside the span of the author's own pieces, when the request names no length (`ownLengthApplies`); absent where that does not apply */
  readonly lengthOff?: number;
  /** how many of the facts the person supplied the draft uses (../../core/loop/fact-ledger.ts): only supplied facts count */
  readonly facts?: number;
}

/**
 * THE ORDER DRAFTS ARE CHOSEN IN. REQUIRED rules first: the owner said an output breaking one is worse,
 * and that is a count. The taste reader's VETO misses come second, because the reader is a model's
 * reading, calibrated but still a reading; it ranked first, so a draft breaking a REQUIRED rule could
 * win on the reader's opinion — a judge's taste outranking the owner's rule, which the comment on the
 * choice said could not happen. Then machine-writing moves, all rules, the author's signals (an unread
 * distance ranks last), and style (higher margin is better).
 */
export const draftOrder = (a: DraftScore, b: DraftScore): number =>
  // THE METHOD'S OWN CHECKS BEFORE COUNTED STYLE. On the stage baseline (27 Oct, analysis t4) the first draft named the
  // wrong vendor and the unchosen draft the right one; selection chose by rule counts and fidelity features and never
  // by the written check that reads the method's step. A draft that fails a step the skill can read is never chosen over
  // one that holds it, whatever its counts: hard checks first, the method's checks second, the soft score after.
  a.req - b.req || (a.method ?? 0) - (b.method ?? 0) || a.taste - b.taste || a.tells - b.tells || a.all - b.all
  // THE AUTHOR'S RANGE, AFTER THE RULES. How many steering features fall outside the range the author's own
  // pieces span, then by how much: never a pull toward their average (core/fidelity/types.ts).
  // THE LENGTH THEIR PIECES RUN, when the request names none: how many words a draft is outside it. After every
  // rule, before the finer features: a draft at the author's length that breaks a rule does not win on length.
  // (Words outside the span of the author's pieces, and features outside their range, no longer rank drafts: they
  // measure closeness to the examples, not the work asked for, and ranking on them chose a sixty-word fix over "Glad
  // it works" for a thank-you. They are still recorded, and still steered after the draft by graded notes.)
  // THE PERSON'S FACTS USED. Real writing carries more specifics than an imitation written from the same
  // facts; the way to that density is using what was supplied, so only ledger facts count. Specific-looking
  // text that was not supplied earns nothing here and is the claim floor's to cut.
  || (b.facts ?? 0) - (a.facts ?? 0)
  || (a.signal ?? Infinity) - (b.signal ?? Infinity) || b.style - a.style
  // The detector is a monitor: it only breaks what is left, and only on a clear difference.
  || detectorTie(a.detector ?? null, b.detector ?? null);

// Bucketed to tenths so the order stays transitive: a threshold on the difference made 0.00 ≈ 0.08 ≈ 0.16 with 0.00 < 0.16.
const detectorTie = (a: number | null, b: number | null): number => (a !== null && b !== null ? Math.round(a * 10) - Math.round(b * 10) : 0);

export async function invoke(): Promise<void> {
  // FOR A PROGRAM, THE ANSWER ALONE ON STDOUT. The report, notices and cost were printed around the answer,
  // so a caller could not take the answer cleanly. With --answer-only or --json every line a person reads
  // goes to stderr, and stdout carries the answer, or one JSON object, and nothing else.
  const machine = argv.includes('--json') ? 'json' as const : argv.includes('--answer-only') ? 'answer' as const : null;
  const log = console.log;
  if (machine) console.log = (...a: unknown[]) => { console.error(...a); };
  // A RUN ASKED FOR JSON THAT STOPS BEFORE ITS RECORD IS WRITTEN still answers with one object: the record head, the
  // state ERROR, and why. Said on the way out, so a stop anywhere (a refusal, a provider that cannot be reached) is covered.
  let why: string | null = null; const startedAt = Date.now();
  const err = console.error;
  const onExit = (code: number): void => {
    if (machine !== 'json' || jsonWritten || code === 0) return;
    // what it had spent and how long it ran, so a run that stopped is counted at its cost, never at none
    writeSync(1, `${JSON.stringify({ schema: RECORD_SCHEMA, state: 'ERROR', error: why ?? 'the run stopped before its record was written', costUsd: Number(processSpentUsd().toFixed(4)), durationMs: Date.now() - startedAt })}\n`);
  };
  if (machine === 'json') {
    console.error = (...a: unknown[]) => { const m = a.map(String).join(' '); if (m.startsWith('atelier: ')) why = m.slice('atelier: '.length).trim(); err(...a); };
    process.on('exit', onExit);
  }
  // A thrown stop is recorded whole: a refusal says what it refused, one per line, and the record is where a caller reads it.
  try { await invokeRun(machine); } catch (e) { why = e instanceof Error ? e.message : String(e); throw e; } finally { console.log = log; console.error = err; }
}
/** Set once the run's JSON object is on stdout: nothing more is said there. */
let jsonWritten = false;

async function invokeRun(machine: 'json' | 'answer' | null): Promise<void> {
  const started = Date.now();
  const name = assertSkillName(flag('--skill') ?? argv[1] ?? die('usage: atelier invoke --skill <name> "<your task>"'));
  const asked = flag('--task') ?? positional([name])
    ?? die('give it something to write: atelier invoke --skill <name> "<your task>"');
  const { L, sv, servedText, servedHash, contractFile, delivery } = resolveServedSkill(name);
  // A standard measures one kind of document; asking it for another is refused before anything is spent.
  const cls = checkClass(store.getDocClass(L), flag('--class'));
  // A SHORT PIECE FROM A STANDARD READ FROM LONGER ONES (core/observers/short-form.ts): asked for a post on X, or for
  // `--limit <chars>`, a long-form standard keeps its method and its bans, and its counted bands do not apply.
  const shortAsked = shortFormRequest(store.getStandard(L, sv.standardVersionHash)?.requirements ?? null, flag('--class'), flag('--limit'));
  const short = typeof shortAsked === 'string' ? die(shortAsked) : shortAsked;
  const transfer = short.transfer;
  if (!cls.ok && !transfer) die(cls.why);
  // A SKILL THAT CITES LINES IS SHOWN THE LINE NUMBERS (core/loop/locators.ts), read from the skill as served.
  const lineCiting = citesLines(servedText);
  const { material, materialText, task } = taskWithMaterial(L, asked, lineCiting);

  // ── CAN THIS STANDARD BE EXECUTED TRUTHFULLY ON THIS INVOCATION ───────────────────────────
  //
  // BEFORE the model, before the budget, before anything is spent. A REQUIRED rule whose evidence is
  // not bound cannot be satisfied honestly, and the model will satisfy it anyway by inventing the
  // evidence: a standard requiring "one counted observation from our own records" produced "I pulled
  // our last 200 tickets. 63% of them are…" from a runtime holding no tickets.
  const std = store.getStandard(L, sv.standardVersionHash);
  const satisfiable = checkSatisfiable(std?.requirements ?? [], boundResources(), { subjectBound: boundMaterial().length > 0 });
  const shortfall = describeSatisfiability(satisfiable);
  const assumedLine = describeAssumed(satisfiable);
  // A run is never refused for material it was not given (core/state/prerequisite.ts): said where it is seen.
  const report = new RunReport();
  if (shortfall) { if (satisfiable.kind === 'MISSING_REQUIRED_EVIDENCE') report.say(shortfall.trim()); else report.detail(shortfall); }
  if (assumedLine) report.detail(assumedLine);
  // Rules that cannot fire without material the person has not bound: said once, near the top, and read
  // by the taste reader as waiting rather than missed.
  const waiting = waitingForMaterial(satisfiable);
  // A FIX IN PLACE (`atelier fix`, cli/fix-in-place.ts): the sentences the person's words are about are written again and
  // spliced in, and nothing else of the piece changes. Where the words are about the whole piece, the run goes on below
  // and writes it again whole, as it always did.
  const fixOf = flag('--fix-of');
  if (fixOf && std) {
    const fixed = await fixInPlace({ L, sv, std, name, asked, fixOf, material, materialText, say: (l) => { report.say(l); }, settings: settingsOfRun(), writer: () => checkedBinding(L, sv).client });
    if (fixed) {
      // DELIVERED AS A RUN IS: the same decision, refusal and strict branch (core/eval/consequence.ts, `deliveryOutcome`).
      const strictFix = argv.includes('--strict') || (!argv.includes('--no-fidelity') && fstore.getActiveRelease(L)?.release.settings.delivery === 'strict');
      const o = deliveryOutcome(strictFix, fixed.record?.delivery, fixed.conformant, argv.includes('--allow-nonconformant'));
      if (o.exit) process.exitCode = o.exit;
      if (machine === 'json') {
        jsonWritten = true;
        process.stdout.write(`${JSON.stringify({ ...fixed.json, output: o.refused ? null : fixed.output, answer: o.refused ? null : fixed.output, ...(strictFix ? { delivered: !o.refused } : {}) }, null, 1)}\n`);
      } else if (machine === 'answer') { if (!o.refused) process.stdout.write(`${fixed.output}\n`); }
      else if (!o.refused) console.log(`\n${o.head}${fixed.output}\n`);
      if (o.refused) console.error(`atelier: not delivered (strict delivery): ${fixed.record?.delivery ? deliveryLine(fixed.record.delivery) : 'the fixed piece could not be evaluated'}. The text is kept with the record: atelier report ${String(fixed.json.invocationId)}. To deliver it anyway, marked: --allow-nonconformant.`);
      return;
    }
  }

  // A skill built from someone's corpus writes TWO drafts by default and keeps the better one: the
  // author's habits and the machine-writing count choose between drafts and nothing else can use them.
  // `--drafts 1` turns this off.
  // THE IMPLEMENTATION RELEASE (cli/fidelity.ts): how many drafts, how many structural edits, which of the
  // author's passages and which experience notes are served. Below the standard, recorded with the output.
  const tryRelease = flag('--try-release') ?? null;
  if (tryRelease && (!std || argv.includes('--no-fidelity'))) die(`--try-release runs a stored release, and this run has none to run${argv.includes('--no-fidelity') ? ' (--no-fidelity)' : ': the skill has no standard'}.`);
  const fid = std && !argv.includes('--no-fidelity') ? releaseFor(L, sv, tryRelease) : null;
  if (tryRelease && fid?.release.id !== tryRelease) die(`release ${tryRelease} could not be served (its profile is not stored); nothing was run.`);
  // `--fidelity` runs the full loop for this run (LOOP_SETTINGS), over whatever the release says.
  const runSettings = fid ? (argv.includes('--fidelity') ? { ...fid.release.settings, ...LOOP_SETTINGS } : fid.release.settings) : null;
  // THE VOICE LAYER (core/voice), only for a skill whose owner declared the corpus's register under this
  // standard (`atelier voice register`). Without that policy nothing below runs and the skill is as it was.
  const storedPolicy = fid && std ? vstore.getPolicy(L) : null;
  const policy = storedPolicy?.standardVersionHash === std?.standardVersionHash ? storedPolicy : null;
  if (flag('--register') && !policy) die(`--register needs the corpus's own register first: atelier voice register --skill ${name} <register>`);
  const voiceFlag = flag('--voice');
  if (voiceFlag && !['incontext', 'off'].includes(voiceFlag)) die(`--voice is incontext or off, got "${voiceFlag}".`);
  const voiceMode: 'incontext' | 'off' = voiceFlag ? (voiceFlag === 'incontext' ? 'incontext' : 'off') : runSettings?.voice ?? 'off';
  const bank = voiceMode === 'incontext' && fid ? vstore.getBank(L) : null;
  if (voiceFlag === 'incontext' && !policy) die(`the voice pass needs the corpus's register declared first: atelier voice register --skill ${name} <register>`);
  if (voiceFlag === 'incontext' && (!bank || bank.pairs.length < MIN_PAIRS)) die(`the voice pass needs a pair bank of at least ${MIN_PAIRS} pairs: atelier voice pairs --skill ${name}`);
  // Whether the voice pass could run, before the request's register is read (below, once the run has a budget):
  // its calls are reserved in the budget either way.
  const voiceCould = voiceMode === 'incontext' && policy !== null && bank !== null && bank.pairs.length >= MIN_PAIRS
    && contractFile === null && !argv.includes('--no-repair');
  // ONE MORE DRAFT UNTIL THE SHAPE IS THE AUTHOR'S (`--until-typical <p>`): after the output is checked, its
  // typicality is read (core/fidelity/typicality.ts); below the target, another draft is written and checked, up
  // to --shape-rounds. Steers on the control instrument only; the two-sample test that evaluates never sees it.
  const shapeTarget = flag('--until-typical') === undefined ? null : numericFlag('--until-typical', 0.2);
  if (shapeTarget !== null && !(shapeTarget > 0 && shapeTarget < 1)) die(`--until-typical takes a share between 0 and 1 (how typical of your own pieces), got ${flag('--until-typical')}.`);
  if (shapeTarget !== null && !fid?.typicality) die(`--until-typical needs the skill's typicality calibration: rebuild it from its corpus, or run atelier fidelity --skill ${name} --calibrate-from <folder of your pieces>.`);
  // AND UNTIL THE STYLE DETECTOR READS IT AS YOURS (`--until-author <p>`): the detector is the instrument that
  // separates an author's pieces from model text where one-text typicality does not (decision 0010), so it is the
  // control the loop steers on; the counted-feature two-sample test that evaluates never sees it.
  const authorTarget = flag('--until-author') === undefined ? null : numericFlag('--until-author', 0.5);
  if (authorTarget !== null && !(authorTarget > 0 && authorTarget < 1)) die(`--until-author takes a probability between 0 and 1, got ${flag('--until-author')}.`);
  if (authorTarget !== null && !fid?.profile.detector) die(`--until-author needs the skill's style detector, trained at discovery against model drafts; rebuild ${name} from its corpus.`);
  const shapeAsked = shapeTarget !== null || authorTarget !== null;
  // STRICT DELIVERY (`--strict`, or `fidelity --set delivery=strict`): an output is delivered only when its verdict
  // is conformant. A reply that leaves out part of what the request asks is completed once; a draft that still
  // breaks a REQUIRED rule is written again (--redraws, default 2); what still does not conform is refused, with
  // its reasons and a failing exit. `--allow-nonconformant` delivers it anyway, marked, and still exits failing.
  const strict = (argv.includes('--strict') || runSettings?.delivery === 'strict') && std !== null && contractFile === null;
  if (argv.includes('--strict') && argv.includes('--no-repair')) die('--strict delivers only a checked output, and --no-repair turns the checks off: drop one of them.');
  const redraws = strict && !argv.includes('--no-repair') ? Math.max(0, Math.floor(numericFlag('--redraws', 2))) : 0;
  // THE DIRECT WRITER (cli/direct.ts): a skill that writes documents from the author's pieces writes from those pieces, the
  // material and the task, with one self-review, and the checks listed beside the piece. The compiled path below is for
  // what that does not cover (a contract, strict delivery, replies, a deep run) and for `--pipeline legacy`.
  // HOW STRICTLY THIS RUN IS HELD, read once here (cli/latitude.ts): a request that tightens the skill to strict takes the
  // compiled path, and the compiled path below reuses this reading rather than paying for it again.
  const spentAtRoute = processSpentUsd();
  const directNot = directWhyNot({ voice: store.getVoice(L), std, contract: contractFile !== null, strict, shortForm: transfer !== null, exemplar: store.getExemplar(L),
    carried: store.getCarry(L) !== null, settings: runSettings,
    vetoEarned: std !== null && !argv.includes('--no-taste') && tastePermissions(tasteRules(std), store.readEvents(L), readerModel()).veto.size > 0 });
  // A SKILL WHOSE CHECKS AN EARLIER CHECK READER READ is said on every run, on either path, until it is built again.
  const stale = std ? staleChecks(L) : null;
  if (stale) report.say(`Note: ${stale}.`);
  if (!(directNot === null && std) && askedByRun()) askOut().write('writing…\n');
  if (directNot === null && std) {
    const { client, binding } = checkedBinding(L, sv, false);
    const spentBefore = spentAtRoute;
    const ledgerBefore = processSpendByPurpose();
    const traceFrom = inferenceTrace().length;
    // A STOP ASKED OF THE RUN ENDS ITS MODEL CALLS, NOT THE RUN: what it has written is recorded and handed over, with the
    // checks it could not finish said as not made. A second signal ends it at once, as before.
    // (a terminal's Ctrl-C reaches this process twice, once from the terminal and once passed on by the front door: the
    // same stop, so a signal within two seconds of the first is that one again)
    let stoppedAt = 0;
    const stop = (): void => { if (!stoppedAt) { stoppedAt = Date.now(); stopInferenceNow(); } else if (Date.now() - stoppedAt > 2000) process.exit(130); };
    process.on('SIGTERM', stop); process.on('SIGINT', stop);
    const d = await withDirectLimits(async () => {
      const held = std.latitude ? await runLatitude(std, asked, contextJudgeModel()) : null;
      return runDirect({ L, sv, std, name, asked, material, client, binding, spentBefore,
        settings: (checks, maxTokens) => Object.assign(settingsFor(checks, null, 1, '', null, std, held), { maxTokens }),
        say: (l) => { report.say(l); }, detail: (l) => { report.detail(l); }, started, held: held?.level ?? null,
        interactive: (machine === null && process.stdin.isTTY && process.stdout.isTTY) || askedByRun() }, ledgerBefore, traceFrom);
    });
    const spent = finish(report, { rec: d.rec, sv, name, task: d.rec.input, asked, budget: d.budget, spentBefore });
    // `answer` is the piece with the specifics left for the person to check listed under it, as on the compiled path
    const lists = d.claimAct !== 'cut' || formatOf(flag('--class') ?? store.getDocClass(L))?.claims === 'list';
    const bound = store.getMaterial(L).length > 0 || boundMaterial().length > 0;
    const shipped = markUnsupported(d.rec.output, markAsked() && lists && bound ? d.rec.repair?.claimsToCheck ?? [] : []);
    if (machine === 'json') {
      jsonWritten = true;
      process.stdout.write(`${JSON.stringify({ ...d.json, answer: shipped, costUsd: Number(spent.toFixed(4)), report: report.lines }, null, 1)}\n`);
    }
    // WHAT IS DONE WITH THE WORK IS THE RECORD'S DELIVERY, as on every run: a run never strict here, so nothing is refused;
    // a BLOCK exits 1 and is headed as such, a PERSON run is said and waits in report --pending.
    const decided = d.evaluation?.record?.delivery ?? null;
    const { exit, head } = deliveryOutcome(false, decided, d.evaluation?.result.conformant ?? false, false);
    if (exit) process.exitCode = exit;
    if (machine === 'answer') process.stdout.write(`${shipped}\n`);
    else if (!machine) console.log(`\n${head}${d.rec.output}\n`);
    if (decided && !machine) console.error(`atelier: ${deliveryLine(decided, d.evaluation?.record?.state)}.`);
    if (decided?.decision === 'PERSON') {
      const toRead = decided.why.filter((w) => w.action === 'person').flatMap((w) => w.entries);
      console.error(`atelier: sent to a person: read ${toRead.join(', ') || 'the entries named above'}. It waits in atelier report --pending; rule on it with atelier rate ${d.rec.invocationId} yes|no [--rule <id>].`);
    }
    if (d.evaluation && !argv.includes('--quiet') && (argv.includes('--panel') || (!machine && process.stdout.isTTY))) console.log(`\n${renderPanel(d.evaluation, { width: process.stdout.columns || 110, color: !process.env.NO_COLOR && process.stdout.isTTY && !machine })}\n`);
    return;
  }
  const heldFirst = std?.latitude ? await runLatitude(std, asked, contextJudgeModel()) : null;
  const latitudeUsd = processSpentUsd() - spentAtRoute;
  if (directNot) report.detail(`Written by the compiled path: ${directNot}.`);
  // STRICT DELIVERY AND THE CLAIM CHECK. What an untraced specific meets is the skill's latitude (core/loop/claim-extract.ts,
  // `claimAction`): on a strict skill it blocks, and strict delivery refuses it; on a grounded or creative one it is
  // flagged or listed, and the verdict says so. The run is never stopped before it starts for it.
  const materialBound = store.getMaterial(L).length > 0 || boundMaterial().length > 0;
  const shapeRounds = Math.max(shapeAsked ? Math.floor(numericFlag('--shape-rounds', 3)) : 0, redraws);
  if (shapeAsked && shapeRounds < 1) die('--shape-rounds must be at least 1: each round is one more draft.');
  if (shapeAsked && argv.includes('--no-repair')) die('--until-typical and --until-author check each round before keeping it, and --no-repair turns the checks off: drop one of them.');
  // PLAN-FIRST (`--structure plan`, core/structure/skeleton.ts): each draft is written against its own skeleton of
  // paragraph moves, sampled from the author's chain with their pieces nearest the request counted more.
  const structureFlag = flag('--structure');
  if (structureFlag && structureFlag !== 'plan') die(`--structure takes plan, got "${structureFlag}".`);
  if (structureFlag && !fid) die('--structure plan needs the skill\'s fidelity profile (built from a corpus, and not with --no-fidelity).');
  const authorStructure = structureFlag && fid ? fstore.getStructure(L, fid.profile.hash) : null;
  if (structureFlag && !authorStructure) die(`--structure plan needs your pieces read for structure first: atelier fidelity --skill ${name} --read-structure-from <folder of your pieces>`);
  if (structureFlag && argv.includes('--sections')) die('--structure plan and --sections both decide the shape of the piece: use one.');
  if (structureFlag && argv.includes('--no-repair')) die('--structure plan asks for stories and evidence paragraphs, and --no-repair turns off the check that cuts invented ones: drop one of them.');
  if (authorStructure && authorStructure.reader !== STRUCTURE_READER_VERSION) die(`your pieces were read by structure reader ${authorStructure.reader}, and this is ${STRUCTURE_READER_VERSION}: read them again (atelier fidelity --skill ${name} --read-structure-from <folder>).`);
  const selectFlag = flag('--select');
  if (selectFlag && !['sample', 'best'].includes(selectFlag)) die(`--select is sample or best, got "${selectFlag}".`);
  const sampling = (selectFlag ?? runSettings?.selection ?? 'best') === 'sample' && Boolean(fid?.profile.detector);
  if (selectFlag === 'sample' && !fid?.profile.detector) report.say('(--select sample needs the skill\'s style detector, trained at discovery; drafts are chosen the usual way.)');
  // THE AUTHOR'S RANGE ON THIS KIND OF SUBJECT (`--context local`, core/fidelity/context.ts): the SIGNAL bands moved
  // toward the author's pieces nearest the request, by how many of them are near. RULE bands never move.
  const contextFlag = flag('--context');
  if (contextFlag && !['local', 'off'].includes(contextFlag)) die(`--context is local or off, got "${contextFlag}".`);
  const contextWanted = (contextFlag ?? runSettings?.context ?? 'off') === 'local' && fid !== null;
  // The per-piece values come from the calibration, and a calibration made before it kept its pieces' ids cannot say
  // which piece is near the request.
  const contextReady = Boolean(fid?.typicality?.ids && fid.index);
  const recalibrate = `rebuild it from its corpus, or run atelier fidelity --skill ${name} --calibrate-from <folder of your pieces>`;
  if (contextFlag === 'local' && !contextReady) die(`--context local needs the skill's retrieval index and a typicality calibration that knows its pieces: ${recalibrate}.`);
  // HOW THE REQUEST'S NEAREST PIECES ARE FOUND (`--nearness reader`, core/fidelity/nearness.ts): by shared words, or
  // by a small model's reading of the subject against the skill's subject cards, with the words as its floor.
  const nearnessFlag = flag('--nearness');
  if (nearnessFlag && !['reader', 'lexical'].includes(nearnessFlag)) die(`--nearness is reader or lexical, got "${nearnessFlag}".`);
  const nearnessWanted = (nearnessFlag ?? runSettings?.nearness ?? 'lexical') === 'reader' && fid !== null;
  const subjectCards = nearnessWanted && fid?.index ? fstore.getSubjects(L, fid.index.hash) : null;
  if (nearnessFlag === 'reader' && !subjectCards) die(`--nearness reader needs your pieces read for their subjects first: atelier fidelity --skill ${name} --read-subjects`);
  // HOW THE METHOD IS CARRIED, as the self-improvement loop left it (`atelier evolve`): a default for the drafts and a
  // note on what earlier drafts missed. A flag on this run wins. Where the skill has a release, the number of drafts
  // is the release's (and `--fidelity`'s): the search does not change it there, and nothing here overrides it.
  // One adopted under another standard is not used: its note quotes requirements as they then were.
  const adoptedCarry = store.getCarry(L); const methodCarry = adoptedCarry?.standardVersion === sv.standardVersionHash ? adoptedCarry : null;
  const carryNoteFile = flag('--carry-note');
  const carryNote = (carryNoteFile !== undefined ? (existsSync(carryNoteFile) ? readFileSync(carryNoteFile, 'utf8') : die(`--carry-note ${carryNoteFile}: there is no such file.`)) : methodCarry?.note ?? '').trim();
  // A DEEP RUN (cli/deep.ts): `--deep`, or the release's `mode=deep`. It writes two drafts unless --drafts says otherwise.
  const deepWant = deepAsked(runSettings?.mode) && std !== null && contractFile === null;
  const draftsDefault = runSettings ? runSettings.drafts : methodCarry?.drafts ?? 1;
  const nDrafts = Math.max(1, Math.floor(numericFlag('--drafts', deepWant ? Math.max(2, draftsDefault) : draftsDefault)));
  const editBudget = runSettings && !argv.includes('--no-repair') ? Math.max(0, Math.floor(numericFlag('--edits', runSettings.editBudget))) : 0;
  // THE TASTE READER IS A MODEL'S OPINION OF THE OWNER'S RULES, and has not earned a say (docs/TASTE.md). It reads the
  // delivered text against every rule no count checks, in reporting mode, wherever a model can be reached: what it
  // finds is shown, counted toward the labels that earn it a say, and never a reason to cut or redraft until then.
  // Bounded (`setBounds`, after the request is read): a short request gets no reading unless asked (--taste), a long
  // one at most a few calls, --strict every rule. --no-taste turns it off. A run is held to what code can read and
  // what the owner judges.
  const readerAsked = argv.includes('--taste');
  let taste = std && !argv.includes('--no-taste') && (readerAsked || canReach('discovery')) ? TasteSession.open(L, std, asked, waiting) : null;
  // The bounds grow with the drafts and the taste reader's calls, and a request the cap cannot cover is
  // refused before anything is spent rather than failing halfway with nothing delivered.
  // GRADED FEATURES, ON BY DEFAULT: the standard's FEATURE rules and the profile's far-out SIGNAL features are repair
  // targets, never failures; --graded none turns it off, and --no-repair (no rewrite at all) turns it off with the rest.
  // A graded miss may have the piece written once more (`withRedraft`), one draft per round at most, and the loop may
  // rewrite that draft twice: the bounds below are raised by exactly that, GRADED_DRAFT_CALLS calls and
  // GRADED_DRAFT_USD per round, and the record states what they were raised by (`GradedRecord.allowance`).
  const graded = argv.includes('--no-repair') ? undefined : gradedFeatures(flag('--graded'));
  const gradedRounds = graded !== undefined ? 1 + shapeRounds : 0;
  const gradedTrace: GradedTrace | null = graded === undefined ? null : { notes: [], redrafts: 0, edits: { accepted: 0, rejected: 0, reasons: [] }, first: null, displacedBefore: null, displaced: [],
    allowance: { calls: flag('--max-calls') === undefined ? gradedRounds * GRADED_DRAFT_CALLS : 0, usd: flag('--cap') === undefined ? gradedRounds * GRADED_DRAFT_USD : 0 } };
  const budget: Budget = { spentUsd: 0, capUsd: numericFlag('--cap', Math.max(1.0, 0.3 * nDrafts + 0.15 * editBudget + 0.4
      + (argv.includes('--sections') ? 0.1 * MAX_SECTIONS * nDrafts : 0)) + (voiceCould ? 0.03 * MAX_PARAGRAPHS : 0) + shapeRounds * (0.3 + 0.15 * editBudget + (voiceCould ? 0.03 * MAX_PARAGRAPHS : 0)) + (strict ? (shapeRounds + 1) * 0.4 : 0)
      + gradedRounds * GRADED_DRAFT_USD + (deepWant ? DEEP_USD : 0)),
    // Edits come last; their calls are reserved on top of the repair's (up to five), so a release's edit
    // budget is not silently starved by the rewrites before it.
    // Long form by section: a plan, and up to MAX_SECTIONS calls per draft instead of one.
    // A skill built from a method may write once more with what is missing named, and check that draft like the first.
    maxCalls: numericFlag('--max-calls', nDrafts + editBudget + 4 + (editBudget ? 5 : 0) + (taste?.callsFor(nDrafts) ?? 0) + (std?.requirements.some((r) => r.obligation === 'DELIVERABLE' && r.measurement) ? 6 : 0)
      + (argv.includes('--sections') ? 1 + MAX_SECTIONS * nDrafts : 0) + (nearnessWanted ? 1 : 0) + (voiceCould ? MAX_PARAGRAPHS * 2 + 4 : 0) + shapeRounds * (1 + 5 + editBudget + (voiceCould ? MAX_PARAGRAPHS + 4 : 0) + (taste?.callsFor(1) ?? 0)) + (structureFlag ? 2 : 0)
      + (strict ? (shapeRounds + 1) * (9 + editBudget + (taste?.callsFor(1) ?? 0)) + 1 : 0) + gradedRounds * GRADED_DRAFT_CALLS + (deepWant ? DEEP_CALLS : 0)) };
  // FROM HERE ON, EVERYTHING SPENT IS THIS RUN'S. Taken where the budget is made, before the first call that can
  // draw on it: the reading of the request and the grading of its subject are paid for before any draft, and a
  // snapshot taken at the first draft left them out of the lines by purpose, and out of the total whenever the claim
  // reader, on a meter of its own, cost more than they did.
  const spentBefore = processSpentUsd() - latitudeUsd;
  const ledgerBefore = processSpendByPurpose();
  if (nDrafts * 0.2 > budget.capUsd) die(`--drafts ${nDrafts} needs roughly $${(nDrafts * 0.2).toFixed(2)} and the cap is $${budget.capUsd.toFixed(2)}. Nothing was spent. Raise --cap or ask for fewer drafts.`);
  taste?.bind(budget);
  // Made before any draft is paid for: building the reader's client can refuse a configuration, and a
  // refusal after the drafts were written would cost the person their output.
  if (taste?.acts) taste.client();
  const { client, binding } = checkedBinding(L, sv);
  // WHAT THE REQUEST ITSELF SAYS: its length, its format and the kind of document it names. Read by the context
  // judge when there is one (core/loop/context-judge.ts); the word patterns are the floor. On the run's own budget,
  // so its calls count against the cap the person set.
  const judge = !argv.includes('--allow-unsourced') ? contextJudgeFor(budget) : undefined;
  // WHAT THE REQUEST ASKS FOR IS READ ON EVERY RUN THAT ASKS FOR MORE THAN A LINE (the task first): a reply that leaves a
  // part out is written again once. A request of a few words is one ask, and its reply is read as a whole by the checks.
  const coverageOn = judge?.covers !== undefined && !argv.includes('--no-coverage') && (strict || asksParts(asked));
  // the reading sees the names of the files bound for this run, so a subject may be one of them (core/loop/task-needs.ts)
  const intent = judge ? await judge.requestIntent(asked, boundMaterial().map((m) => m.name)) : null;
  // THE REGISTER OF THE REQUEST (core/voice/register.ts): the person's flag, else the request's own words for its
  // document type as the judge quoted them, else the word table.
  const register = policy ? decideRegister(policy.corpusRegisters, asked, flag('--register'), null, intent?.document) : null;
  // Never out of register: pairs carry the whole voice of the register they were written in.
  const voiceRuns = voiceCould && register?.status !== 'out';
  // WHICH OF THE AUTHOR'S PIECES THIS REQUEST IS NEAR, read once and used by every step that weighs them: the
  // passages shown, the typical-of-you reading, the range for the subject and the skeleton. Recorded with the run.
  const subjectReader = nearnessWanted && subjectCards ? smallReaderFor() : undefined;
  let nearness: Nearness | null = null;
  // An index with no passage (every paragraph of the corpus under 40 words) has nothing to be near.
  if (fid?.index?.passages.length) {
    if (nearnessWanted) {
      const stale = subjectCards && !subjectCards.reader.startsWith(`${SUBJECT_READER_VERSION}:`);
      const grades = subjectCards && subjectReader && !stale ? await gradeSubjects(subjectReader.client, budget, asked, subjectCards) : null;
      nearness = grades && subjectCards && subjectReader ? readerNearness(fid.index, grades, `${SUBJECT_READER_VERSION}:${subjectReader.model}`, subjectCards.hash)
        : lexicalNearness(fid.index, asked, !subjectCards ? `your pieces are not read for their subjects yet (atelier fidelity --skill ${name} --read-subjects)`
          : stale ? `your subject cards were read by ${subjectCards.reader}, and this is ${SUBJECT_READER_VERSION}: read them again (atelier fidelity --skill ${name} --read-subjects)`
            : !subjectReader ? 'no small model to read the subject (offline, or no key)' : 'the subject reader could not answer');
      if (nearness.fellBack) report.say(`(nearness=reader: ${nearness.fellBack}; your nearest pieces were found by shared words.)`);
    } else nearness = lexicalNearness(fid.index, asked);
  }
  const readNear = nearness?.source === 'reader' ? nearness : null;
  const local = contextWanted && contextReady && fid?.typicality && fid.index
    ? localContext(asked, fid.typicality, fid.index, readNear ? (id) => nearWeight(readNear, id) : undefined) : null;
  if (contextWanted && !local) report.say(contextReady ? '(context=local: this request is near too few of your pieces to set a range of its own; your range for its length is used.)'
    : `(context=local is set, but the skill's calibration does not know its pieces; your range for its length is used: ${recalibrate}.)`);

  // ASKED FOR, NOT INVENTED. A story, a named source or a figure the person did not supply is cut from
  // the output (core/loop/claims.ts). Said before anything is spent, with how to supply the real ones.
  // NO SLOTS UNLESS ASKED FOR. A piece with a bracketed slot in it ("[Your own story, figure or source goes here.]")
  // shows its reader a gap, and a person who gave only a title is better served by a piece written whole from what is
  // given, wrong where it must be, than by a piece that waits on them. So an invented story, source or figure is listed
  // for them, beside the work (by the skill's latitude where material is bound), and the last read writes again any slot
  // a writer leaves (core/loop/own-words.ts). `--placeholders` asks for slots; without it there are none.
  const placeholdersOn = argv.includes('--placeholders');
  const needsLine = materialLine(satisfiable, material.length > 0, !argv.includes('--allow-unsourced'), name, placeholdersOn);
  if (needsLine) report.say(needsLine);
  if (nDrafts > 1 && (!std || contractFile !== null)) {
    console.log(`(--drafts ${nDrafts} does not apply here: ${!std ? 'the standard is missing' : 'this skill has an output contract, so there is one shape to produce'}; writing one draft.)`);
  }
  // ASKED ONLY FOR WHAT CAN BE DONE HONESTLY. A move that needs material nobody bound ("name the design
  // alternative we rejected") was still sent, and the writer met it by inventing: 16 "we considered / we
  // rejected" lines against 7 without the skill. Such rules are withheld from this run's prompt and named
  // in the record; the compiled skill is untouched. A REQUIRED one applies only under a condition (a
  // general one refused the run above), so it is also not counted against this output.
  const withheld = std ? std.requirements.filter((q) => waiting.has(q.requirementId)).map((q) => q.statement) : [];
  // These stay CUT out of the skill, as measured: told to set them aside, a writer still shown "name the design
  // alternative we rejected" was the one that invented. They turn on whether material is bound, not on the request, so
  // the skill stays the same bytes across a run's requests. Every rule set aside below because of what one request
  // says is named after the skill instead (cli/served.ts, `forThisRequest`), and the skill stays whole for the cache.
  const needMaterial = [...withheld];
  const waived = new Map<string, string>();
  for (const [id, why] of heldBackReasons(satisfiable)) waived.set(id, why);
  // SET ASIDE BY THE OWNER FOR THIS RUN (`--set-aside p3,p10`). The rules named are left out of this run's prompt and not
  // counted against its output, as a rule short of material is; the skill is untouched and the record names each one.
  // Why: the same request with and without a rule is how a rule earns its place, and that test is the owner's to run
  // without building a version. An id the standard does not hold is refused (`setAsideIds`), never guessed.
  for (const id of setAsideIds(std)) {
    const q = std?.requirements.find((r) => r.requirementId === id);
    if (!q) continue;
    waived.set(id, SET_ASIDE_BY_OWNER);
    if (!waiting.has(id)) { withheld.push(q.statement); needMaterial.push(q.statement); }
  }
  // OUT OF REGISTER, ONLY WHAT THE OWNER'S POLICY CARRIES (core/voice/transfer.ts). A rule learned from blog
  // posts is evidence about blog posts: asked for a contract, a rule whose transfer is unknown is withheld from
  // the prompt and from the count for this run, and named. Nothing is waived in register.
  const traits = std && policy && register?.status === 'out' ? split(policy, std.requirements.filter((q) => q.authority !== 'EXPERT_REJECTED').map((q) => q.requirementId)) : null;
  if (traits && std && register) {
    for (const q of std.requirements) {
      if (!traits.unknown.includes(q.requirementId) || waived.has(q.requirementId)) continue;
      waived.set(q.requirementId, `out of register (${register.request} vs ${register.corpus.join(', ')}): not marked to carry`);
      withheld.push(q.statement);
    }
    report.say(`Out of register (${register.request}; your pieces are ${register.corpus.join(', ')}): ${traits.carried.length} rule(s) carried by your policy, ${traits.unknown.length} withheld. Mark what should carry with: atelier voice transfer --skill ${name} --add <rule id>`);
  }
  // THE REQUEST SETS THE LENGTH WHEN IT SAYS ONE. "I want a detailed explanation" met a learned "my pieces
  // run about 100 words" and lost; so did "one line, please" against a long one. The learned length is
  // withheld from this run's prompt when the request asks for detail or brevity, and said in the record.
  // Read by the context judge above when there is one; the word patterns are the floor.
  // The judge's reading and the word pattern together: either one finding a stated length or format counts.
  // A NUMBER IN THE REQUEST IS A LENGTH TOO (core/intake/length.ts). "About 2,000 words" was not seen: only words
  // like "detailed" were, so the usual length stayed in the prompt and the chapter came back short.
  const stated = statedLength(asked);
  // The judge's reading is decisive when it ran, a null included: `??` let the word pattern overrule a judge that had read the request and found no length asked.
  const lengthAsked = intent ? intent.length : requestedLength(asked);
  for (const q of lengthRulesTheRequestSets(std, stated, stated !== null && contractFile === null && !notHeldBecause(asked, stated))) {
    waived.set(q.requirementId, `the request states its own length (${stated?.raw})`);
    withheld.push(q.statement);
    report.say(`The request states its own length (${stated?.raw}): "${q.statement}" is withheld for this run.`);
  }
  const lengthLine = lengthAsked || stated ? servedText.split('\n').find((l) => /^My (?:pieces of this kind|answers usually) run about /.test(l.trim())) : undefined;
  if (lengthLine) withheld.push(lengthLine.trim());
  // AND ITS FORMAT, WHEN IT STATES ONE. "Return only the code block" met a learned "end every piece with a
  // line starting Next:" and lost in 3 of 3 trials. The request is the one thing in the room written today:
  // when it asks for a SHAPE (code, JSON, a number, one line, yes or no, a list), the skill's presentation
  // rules are withheld from the prompt and from the count for this run, and named.
  // A BARE request is not a shape. "Return only the post" asks for no preamble, not for a post without the
  // author's paragraphs: read as a shape, it switched off every pace and rhythm rule on exactly the long
  // pieces those rules exist for. Then the standard stays whole and only the wrapping is dropped.
  const formatAsked = intent ? intent.format : requestedFormat(asked);
  // The judge's shape where it said one (it read the words); the word list only where no judge did.
  const shape = formatAsked ? (intent?.shape ?? formatShape(formatAsked)) : null;
  let presentationWithheld = 0;
  if (formatAsked && shape === 'SHAPE' && std) {
    const p = presentationRules(std.requirements);
    presentationWithheld = p.measured.length + p.prose.length;
    for (const q of p.measured) waived.set(q.requirementId, `the request states its own format ("${formatAsked}")`);
    withheld.push(...p.prose.map((q) => q.statement));
    report.say(`The request states its own format ("${formatAsked}"): ${p.measured.length + p.prose.length} presentation rule(s) withheld for this run.`);
  }
  // Out of register the author's range steers only on the features the policy carries; the rest are read, not steered by.
  const carried = fid && policy && register?.status === 'out' ? carriedProfile(fid.profile, policy) : fid?.profile ?? null;
  if (transfer) {
    report.say(transfer.said);
    for (const q of std?.requirements ?? []) if (transfer.doesNotApply.has(q.requirementId)) withheld.push(q.statement);
  }
  // THE EXECUTION BRIEF (core/loop/execution-brief.ts): which of the method's stated steps this request asks for, read
  // once against the request where a step's own words make it conditional; the decisions they ask for; what was given;
  // what to leave open. A step set aside is withheld from the writer by name and marked set aside in the evaluation
  // (a required one keeps the run at NEEDS REVIEW). A short request gets no brief: the method as served says it all.
  // Whether a step is enforced is the plan's to say (core/plan/execution-plan.ts), never read off the rule's own field.
  const enforcedSteps = new Set(std ? planFor(std).rules.filter((p) => p.enforced).map((p) => p.id) : []);
  const unitsOf = store.getUnits(L, sv.standardVersionHash);
  const statedBare: BriefStep[] = (std?.requirements ?? []).filter((q) => q.provenance === 'EXPERT_STATED' && q.authority !== 'EXPERT_REJECTED' && !waived.has(q.requirementId))
    .map((q, i) => ({ id: q.requirementId, n: i + 1, statement: q.statement, required: enforcedSteps.has(q.requirementId), unit: unitsOf[q.requirementId] ?? null }));
  // WITH NO NOTE OF THE OWNER'S, the steps read off the pieces at build (core/method/infer.ts) brief the run instead: a habit
  // of the pieces, none of them required, said to the writer as not confirmed; the standard holds none of them.
  const inferredRecord = statedBare.length ? null : store.getInferredMethod(L);
  const inferredMethod = inferredRecord?.steps.length ? inferredRecord : null;
  const methodBare: BriefStep[] = statedBare.length ? statedBare : (inferredMethod?.steps ?? []).map((st, i) => ({ id: st.id, n: i + 1, statement: st.text, required: false, unit: st.unit }));
  // THE STANDARD'S OWN CONDITIONAL RULES ARE PLACED BY THE SAME READING. A rule read off the pieces that applies under a
  // case in its own words ("the proposal names a metric for a rollback signal") was served on every request that bound a
  // text, and the writer decided alone whether this was the case: on review work that pulled the review toward questions
  // nobody asked. The brief reads its case against this request and its material and sets it aside where the case is
  // not shown (core/loop/execution-brief.ts, `readFromPieces`). Nothing here names a kind of work: the case is the
  // rule's own words, and the owner's stated steps are placed as they always were.
  const learnedRules = conditionalRuleSteps(std, waived, enforcedSteps, methodBare.length);
  // WHETHER THE REQUEST NEEDS THE METHOD decides the brief, not its word count: "Review this change" with a diff bound is
  // the method's work, and so is "The import stalls. Why?"; "Thanks, that solved it." is not. Material bound is need;
  // otherwise what the request asks for, as the intent reading quoted it from the request (core/loop/task-needs.ts);
  // with no reading, a request long enough to ask for parts.
  const needsMethod = material.length > 0 || (intent?.needs ? !needsNothing(intent.needs) : lengthAsked !== 'SHORT' && asksParts(asked));
  const briefOn = methodBare.length + learnedRules.length > 0 && contractFile === null && needsMethod && !argv.includes('--no-brief');
  // WHAT EACH STEP ASKS THE WRITER TO DECIDE (core/method/decision-units.ts) is read here, on the first run whose brief
  // needs it, and kept beside the standard: the default run never reads it, so a build no longer pays for it.
  const methodSteps = briefOn ? await withUnits(L, sv.standardVersionHash, methodBare, statedBare.length > 0) : methodBare;
  const briefSteps: BriefStep[] = [...methodSteps, ...learnedRules];
  // THE AUTHOR'S MOVES (core/compiler/moves.ts), read with the brief: the profile of the persona this skill serves, the
  // eligible moves (never unknown, never provisional) placed by the same reading, selected by code. Under 'observe' (the
  // default, or the release's setting) the selection is recorded and nothing is served; under 'serve' (--moves serve,
  // or the release) the placed moves are said to the writer in the brief. The standard is untouched either way.
  // THE PROFILE THE BUILD NAMED, by the receipt of the version this run serves: never one looked up by the persona
  // on disk now, which a later build may have moved. A version built before profiles were kept has none.
  const receiptNow = store.getReceipt(L, sv.skillVersionHash);
  const profile = receiptNow?.movesHash ? store.getMovesByHash(L, receiptNow.movesHash) : null;
  const movesFlag = flag('--moves');
  if (movesFlag !== undefined && movesFlag !== 'observe' && movesFlag !== 'serve') die(`--moves is observe or serve, got "${movesFlag}".`);
  // EXAMPLES FIRST: the writer is served the author's pieces, the method and the rules, and no description of the author
  // (no "How I sound" points, no repertoire, no move in the brief); the profile reads the work afterwards as it would,
  // and nothing of it authorises a repair. One run's choice, recorded on the run; nothing in the build changes.
  const examplesFirst = argv.includes('--examples-first');
  const movesMode: 'observe' | 'serve' = examplesFirst ? 'observe' : (movesFlag as 'observe' | 'serve' | undefined) ?? runSettings?.moves ?? 'observe';
  const eligible = profile ? eligibleMoves(profile.units) : [];
  // A learned rule's case is shown in the material or not at all (the request line of a review names no metric), so the
  // reading sees enough of each text to find it; with none to place, the heads that briefed the method's steps suffice.
  const given = { request: asked, material: material.map((m) => ({ name: m.name, head: m.text.slice(0, learnedRules.length ? 12_000 : 600) })) };
  const brief = briefOn ? await readContext(EXECUTION_BRIEF, { ...given, steps: briefSteps },
    contextJudgeModel() ? contextReaderClient() : null, contextJudgeModel(), { spentUsd: 0, capUsd: 0.05, maxCalls: 1 }) : null;
  // The moves' cases are their own reading (core/loop/move-cases.ts): a second small call only when a move has a case.
  // The moves' placement is read only where it is served, or where --moves observe asks for the record.
  const placement = brief && profile && (movesMode === 'serve' || movesFlag !== undefined) ? await readContext(MOVE_CASES, { ...given, moves: eligible },
    contextJudgeModel() ? contextReaderClient() : null, contextJudgeModel(), { spentUsd: 0, capUsd: 0.03, maxCalls: 1 }) : null;
  const selection: MoveSelection | null = brief && placement ? selectMoves(placement.value, brief.value, eligible, briefSteps) : null;
  // The note briefs the method's steps; a learned rule set aside is named with the other rules set aside for this request.
  const briefNoteText = brief ? briefNote(brief.value, methodSteps, material, movesMode === 'serve' ? selection : null) : '';
  // HOW STRICTLY THIS RUN IS HELD (cli/latitude.ts): the skill's latitude, tightened by the request where the reading quotes
  // it, never loosened. Said to the writer in this request's notes, recorded on the run's certificate, and the level the
  // claim check acts by. A standard minted before latitude existed is held as it always was, and told nothing new.
  const held = heldFirst;
  if (held && held.level !== held.skill) report.say(`Held ${held.level.toLowerCase()} for this request (the skill is ${held.skill.toLowerCase()}): "${held.quote ?? ''}".`);
  const briefText = briefNoteText && inferredMethod ? `(My usual steps, named below, were read from my own pieces and are not rules I wrote: follow them as my habit, not as requirements.)\n${briefNoteText}` : briefNoteText;
  if (selection && profile && placement) report.say(`Moves of mine for this request: ${selection.placed.length} placed (${movesMode === 'serve' ? 'served to the writer' : 'observed, not served'}; about ${selection.budget} a piece), ${selection.standing.length} standing (how I always am, in the skill), ${selection.notPlaced.length} not this case, ${selection.unresolved.length} unresolved and never served; read by ${placement.by === 'model' ? 'the context reader' : placement.by}; profile ${profile.hash}.`);
  // HOW MUCH THE READER MAY READ THIS RUN: nothing on a short request unless asked, four calls on a long one (two
  // batches of twelve rules, the brief's applying steps and the required rules first), every rule under --strict.
  // A READER THAT CAN CHANGE NOTHING IS NOT RUN UNASKED: where the reader holds no VETO on this skill its reading is a
  // report, and a report on every run doubled the cost of short work without touching the text (the v6 study). --taste
  // runs it and records readings to label; once the labels qualify it, it reads by default where the method is needed.
  if (taste) {
    const maxCalls = readerAsked || strict ? Infinity : needsMethod && taste.acts ? READ_CALLS_DEFAULT : 0;
    if (maxCalls === 0) {
      if (needsMethod && !taste.acts) report.say(`Judgement reader: not run (reporting only until your labels qualify it; --taste reads this run and records readings to label: atelier taste --skill ${name} --calibrate).`);
      taste = null;
    } else taste.setBounds({ maxCalls, first: new Set(brief ? applyingSteps(brief.value, briefSteps).filter((s) => s.required).map((s) => s.id) : []) });
  }
  if (brief) {
    for (const s of setAsideSteps(brief.value, briefSteps)) { waived.set(s.id, `set aside for this request: ${brief.value.placed[s.id].why ?? 'not this case'}`); withheld.push(s.statement); }
    const off = setAsideSteps(brief.value, briefSteps); const open = unresolvedSteps(brief.value, briefSteps);
    if (off.length || open.length || brief.value.unsupported.length || brief.value.contradicted.length) report.say(`For this request: ${off.length ? `${off.length} step(s) of the method set aside (${off.map((s) => s.n).join(', ')})` : 'every step applies'}${open.length ? `; ${open.length} not decided by the request, held as applying (${open.map((s) => s.n).join(', ')})` : ''}${brief.value.unsupported.length ? `; ${brief.value.unsupported.length} decision(s) need a specific not given (said, and decided on what is given)` : ''}${brief.value.contradicted.length ? `; the request asks against ${brief.value.contradicted.length} step(s), which stand` : ''} (${brief.by === 'model' ? 'read' : brief.by === 'code' ? 'nothing to read' : `by default: ${brief.why ?? ''}`}).`);
  }
  // MATERIAL WRITTEN AS SENTENCES IS POINTS (core/loop/material-points.ts): said once, served to the writer as points, and a
  // stretch of 8 words or more the work copies from it is a finding the repair rewrites. Not for a structured output.
  // A text the request names as what the work comments on (a review of it, a check of it) is not notes: quoting it is the
  // work. Read in the request's intent reading (core/loop/task-needs.ts), tied to the request's words or to the name of a
  // file bound for this run; no reading, no change. Only a file bound for the run (--with) can be that text: the skill's
  // standing notes (`atelier material`) are notes on every run, and stay points, checked for copying, beside it.
  const boundNames = new Set(boundMaterial().map((m) => m.name));
  const worksOn = boundNames.size ? intent?.needs?.subject ?? null : null;
  // The text is one file: the one the reading named, or the one file bound where the request's words named it. Every other
  // file, bound or standing, is notes beside it.
  const subjectName = worksOn ? (boundNames.has(worksOn) ? worksOn : [...boundNames][0]) : null;
  const notesMaterial = subjectName ? material.filter((m) => m.name !== subjectName) : material;
  const asPoints = contractFile === null && writtenAsSentences(notesMaterial);
  if (worksOn && contractFile === null) report.say(`The material is the text this request works on (${worksOn}): quoting it is part of the work, not a copy.`);
  if (asPoints) report.say(worksOn ? `Your standing notes (${notesMaterial.map((m) => m.name).join(', ')}) hold finished sentences: they are served to the writer as points to write from, and the work is checked for stretches copied from them.` : POINTS_LINE);
  const materialOnly = notesMaterial.map((m) => m.text).join('\n\n');
  // WHAT EARLIER FIXES OF THIS PIECE TOOK OUT STAYS OUT (core/loop/corrections.ts): a piece written again whole for a fix is
  // read for it, and a stretch brought back is a finding the repair rewrites. Only on a run `atelier fix` makes.
  const correctionsOf = flag('--corrections-of');
  const removedPhrases = correctionsOf ? removedOfPiece(L, correctionsOf) : [];
  const removed = correctionsOf && removedPhrases.length ? { phrases: removedPhrases, previous: store.getInvocation(L, fixOf ?? correctionsOf)?.output ?? '', own: ownWordsOf(L, std) } : null;
  if (removed) report.say(`Earlier fixes of this piece took out ${removed.phrases.length} stretch(es) of wording: brought back, one is written again.`);
  // the owner's own words (the method's steps, the standard's statements): a stretch of them is never a copy from the notes
  const ownWords = [...briefSteps.map((s) => s.statement), ...(std?.requirements.map((q) => q.statement) ?? [])].join('\n');
  // A DEEP RUN'S FACTS, BEFORE THE CHECKS ARE MADE: what the web pass found is a source the claim check may trace a specific to.
  // Not for a structured output, a request that states its own shape, or a skill whose work is a reply.
  const deepOn = deepWant && shape !== 'SHAPE' && store.getWorkForm(L) !== 'REPLY';
  if (deepWant && !deepOn) report.say(`(--deep does not apply here: ${shape === 'SHAPE' ? 'the request states its own shape' : 'the skill\'s work is a reply in a conversation'}; the run is written as usual.)`);
  const deepReader: DeepReader = { client: contextJudgeModel() ? contextReaderClient() : null, model: contextJudgeModel() };
  const deepTrace: DeepTrace = {};
  const deepF = deepOn ? await deepFacts({ runId: deepRunId(asked, started), request: asked, material, reader: deepReader, budget,
    ...((e) => ({ enricher: e.enricher, ...(e.off ? { enrichOff: e.off } : {}) }))(enricherFor()), say: (l) => { report.say(l); } }) : null;
  const deepDocs = deepF?.enrichment?.docs ?? [];
  const checks = { ...checksFor(L, { material: materialText, task: asked, ...(deepDocs.length ? { enriched: deepDocs } : {}), context: { request: asked, material, ...(subjectName ? { worksOn: material.find((m) => m.name === subjectName)?.text ?? '' } : {}) }, guardClaims: !argv.includes('--allow-unsourced'), placeholders: placeholdersOn, ...(judge ? { judge } : {}), ...(held ? { level: held.level } : {}) }),
    ...(asPoints ? { copiedFrom: materialOnly, copiedOwn: ownWords } : {}),
    ...(removed ? { removed } : {}),
    ...(short.format ? { format: short.format } : {}),
    ...(transfer ? { doesNotApply: transfer.doesNotApply } : {}),
    ...(waived.size ? { waived } : {}), ...(graded !== undefined ? { graded, gradedProfile: carried } : {}),
    // A CUT CLAIM THE PIECE STANDS ON IS WRITTEN AGAIN WITHOUT ITS UNSUPPORTED SPECIFIC (core/loop/gap-lines.ts), on every
    // run with a small reader, instead of leaving a hole; never a line saying what is not known
    ...(deepReader.client ? { gapLines: { client: readingAs('gap lines', deepReader.client), model: deepReader.model, budget: { spentUsd: 0, capUsd: 0.1, maxCalls: 6 } } } : {}) };
  // DRAFTS THAT DIFFER (core/fidelity/types.ts, `diversity`): each draft its own temperature and its own slice of
  // the author's closest passages, so the shared block carries only the notes.
  const diverse = Boolean(runSettings?.diversity) && nDrafts > 1 && fid !== null;
  // DRAFTS ON DEMAND (core/loop/run-once.ts, `enough`): the drafts a release setting plans are written only as far as
  // the first wants a rival. Drafts the person asked for by `--drafts`, and drafts sampled or varied to keep the author's
  // spread, are all written, as asked.
  const draftsOnDemand = nDrafts > 1 && !argv.includes('--drafts') && !sampling && !diverse && !deepWant;
  const impl = fid && runSettings ? implementationBlock({ ...fid.release, settings: diverse ? { ...runSettings, retrievalK: 0 } : runSettings }, fid.index, asked, readNear) : { retrieved: [], notes: '', passages: '' };
  const pool = diverse && fid?.index && runSettings && runSettings.retrievalK > 0 ? retrieveNear(fid.index, asked, runSettings.retrievalK * nDrafts, readNear) : [];
  // A run whose flags changed what the release would have done is recorded with the settings that ran and
  // no release: credited to the release, it would make the settings search compare arms that never ran.
  // Compared, not inferred from flags: `--fidelity` on a release that already runs the loop overrides nothing,
  // and `--sections` changes what ran though it changes no setting.
  const ran = runSettings ? { ...runSettings, drafts: nDrafts, editBudget } : null;
  const rel = fid?.release.settings;
  const overridden = !ran || !rel || argv.includes('--sections') || argv.includes('--no-repair')
    || ran.drafts !== rel.drafts || ran.editBudget !== rel.editBudget || ran.retrievalK !== rel.retrievalK || ran.notesCap !== rel.notesCap
    || Boolean(ran.diversity) !== Boolean(rel.diversity) || voiceMode !== (rel.voice ?? 'off') || shapeTarget !== null || authorTarget !== null || sampling !== (rel.selection === 'sample' && Boolean(fid?.profile.detector)) || Boolean(structureFlag)
    || contextWanted !== (rel.context === 'local') || nearnessWanted !== (rel.nearness === 'reader') || strict !== (rel.delivery === 'strict');
  const trace: FidelityTrace = { drafts: [], edits: [], variants: [] };
  const steerProfile = carried && local ? { ...carried, context: local } : carried;
  const editProfile = fid && local ? { ...fid.profile, context: local } : fid?.profile ?? null;
  // What each draft call was given, by the index it was asked for; the record keeps only the calls that came back
  // (selectDraft), with the temperature the provider was actually sent.
  const retrievedFor: number[][] = [];
  let perDraftWords = 0;
  const variantOf = (i: number): DraftVariant => {
    const mine = pool.filter((_, j) => j % nDrafts === i).slice(0, runSettings?.retrievalK ?? 0);
    retrievedFor[i] = mine;
    const stableExtra = mine.length && fid?.index ? `\n\n${renderRetrieved(fid.index, mine)}` : '';
    // With drafts made to differ each draft is given its own passages; the largest such block is what a draft was sent.
    perDraftWords = Math.max(perDraftWords, countWords(stableExtra));
    return { temperature: DIVERSITY_TEMPERATURES[i % DIVERSITY_TEMPERATURES.length], stableExtra };
  };
  // The facts the person supplied, in the request and the bound material: what a draft may be specific with.
  const ledger = factLedger(materialText);
  // Said to the writer in so many words, after the pieces it is shown: they run at the author's length, and without
  // this line they set the length whatever the request says.
  const lengthNote = stated && contractFile === null ? lengthToWriteTo(asked, stated) : '';
  // Served under its own heading, as what it is: what earlier runs showed, not a rule of the standard.
  const carryBlock = carryNote && contractFile === null ? `\n\n## From earlier runs of this skill (not a rule of the standard)\n\n${carryNote}` : '';
  // THE SKILL WHOLE AND THE SAME ON EVERY REQUEST, THEN THIS REQUEST'S NOTES (cli/served.ts, `forThisRequest`): rules set
  // aside for it are named there, never cut out of the skill, so the skill is cached once and read from the cache after.
  // WHAT THIS REQUEST NEEDS (core/loop/task-needs.ts), read in the call that read its form: said after the skill, uncached.
  // NEVER FOR A REQUEST THAT ASKS FOR A DOCUMENT. Said to the writer of an article, "assume it and say the assumption" came
  // back as an out-of-voice note on the article's assumptions in three papers of five. A request that names the kind of
  // document it wants ("a technical paper", "a post": the same reading's `document`, in the request's own words) is a
  // piece to write, not someone to answer, and its form is the author's.
  const needs = intent?.document ? undefined : intent?.needs;
  if (needs && !needsNothing(needs)) report.say(`Read before writing: ${[needs.deliver.length ? `${needs.deliver.length} thing(s) asked for` : '', needs.unknowns.length ? `turns on ${needs.unknowns.map((u) => u.what).join('; ')}` : '', needs.actOn ? `could act on "${needs.actOn}"` : '', needs.irreversible ? `cannot be undone: "${needs.irreversible}"` : ''].filter(Boolean).join(' · ')}.`);
  // WHAT ONLY THE AUTHOR KNOWS, THEN THE PLAN (cli/prewrite.ts): before the first draft of a piece, where a reader is set up.
  // Not for a structured output, a request that states its own shape, or a skill whose work is a reply; --no-questions and
  // --no-plan turn either off. The answers and the plan are said to the writer after the skill, never in the work.
  const piece = contractFile === null && shape !== 'SHAPE' && store.getWorkForm(L) !== 'REPLY';
  // A plan serves its points in place of the material, in the writer's own words: for a text the work comments on, the
  // whole text is what the writer needs, so no plan is made (the questions still are).
  if (piece && worksOn && !argv.includes('--no-plan')) report.say('No plan: the request works on the text it supplies, which is served whole.');
  const before = piece && (!argv.includes('--no-questions') || (!argv.includes('--no-plan') && !worksOn)) ? await beforeTheDraft({ L, request: asked, material, method: briefSteps.map((s) => s.statement),
    examples: (checks.examples ?? '').split(/\n{3,}|\n-{3,}\n/).map((e) => e.trim()).filter(Boolean).slice(0, 3),
    questions: !argv.includes('--no-questions'), plan: !argv.includes('--no-plan') && !worksOn, answers: flag('--answers'),
    ...(worksOn && !argv.includes('--no-plan') ? { noPlan: 'no plan: the request works on the text it supplies' } : {}),
    interactive: machine === null && process.stdin.isTTY && process.stdout.isTTY,
    ...(deepF ? { gaps: { inventory: deepF.inventory.value.facts, wording: deepF.wording } } : {}),
    client: contextJudgeModel() ? contextReaderClient() : null, model: contextJudgeModel() }) : null;
  for (const line of before?.said ?? []) report.say(line);
  // A DEEP RUN'S DIRECTION, AND THE BANDS ITS STORY CHECKS HOLD THE DRAFT TO (read from the author's pieces the first time).
  const deepD = deepF ? await deepDirection({ L, facts: deepF, request: asked, reader: deepReader, budget, say: (l) => { report.say(l); } }) : null;
  const deepB: DeepBands | null = deepF ? await bandsFor(L, deepF.lib, deepF.kind, goldenOf(L), deepReader, budget) : null;
  if (deepB && deepB.from !== 'stored') report.say(`Story bands: ${deepB.from === 'read now' ? 'read from your pieces and kept with the skill' : `assumed (${deepB.why ?? ''})`}.`);
  const deepKit = deepF ? reviewKit(deepF.lib, deepF.kind) : null;
  // WHY THERE IS NO PLAN where nothing was read before the draft: on the record, as the reading says it where it ran.
  const noPlan = before ? null : contractFile !== null ? 'no plan: the output is structured' : shape === 'SHAPE' ? 'no plan: the request states its own shape'
    : !piece ? 'no plan: the skill\'s work is a reply in a conversation' : worksOn ? 'no plan: the request works on the text it supplies' : 'no plan: --no-plan was given';
  const prewriteRecord = before?.record ?? (noPlan ? { questions: [], answers: [], questionsBy: 'floor' as const, plan: null, planBy: 'off' as const, noPlan } : null);
  // THE AUTHOR'S RATES (core/loop/graded.ts, `authorRatesNote`): where the counted features steer this run, the writer is told
  // the author's own first person, sentence length and short sentences as rates, before the draft that is then held to them.
  // Not where a short form sets the counted bands aside.
  const ratesNote = graded !== undefined && !transfer && contractFile === null ? authorRatesNote(carried, ruledFeatures(std)) : '';
  if (ratesNote) report.detail(ratesNote);
  // The slot shape is said for the run that wants slots (a document, no material bound), never in the skill (SLOT_NOTE).
  // THE WRITER IS SERVED THE PLAN'S POINTS, NOT THE NOTES (core/loop/piece-plan.ts): where a plan chose points from the
  // material, the request goes to the writer without the material, and the plan's points, in the plan's words, are what it
  // writes from; what the plan left out is not served. The checks still read the material as given. Not for a skill that
  // cites lines, which needs the numbered lines.
  const planServes = Boolean(before?.plan?.points.length) && material.length > 0 && !lineCiting;
  if (planServes) report.detail('Served to the writer: the plan\'s points, each with the material\'s words it comes from; the notes themselves are read by the checks, not served.');
  // WHAT THE RULES THAT READ THE MATERIAL CHECK STAYS SERVED. A rule held against the whole material (every figure looked up
  // in it; a written check that reads it) stays required with a plan, and a plan serves only its points: the figures (and,
  // for a written check, the names) of the material are served beside the plan, as the material writes them.
  const readers = planServes && std ? planFor(std).rules.filter((r) => r.role !== 'HABIT' && r.check && !withheld.includes(r.statement)
    && (r.check.reads === 'BOUND_MATERIAL' || (r.check.observer === 'CHECK' && checkReadsMaterial(((std.requirements.find((q) => q.requirementId === r.id)?.measurement?.params.source as readonly string[] | undefined) ?? []).join('\n'))))) : [];
  const inMaterial = readers.length ? figuresAndNames(material, readers.some((r) => r.check?.observer === 'CHECK')) : null;
  const inMaterialNote = inMaterial && (inMaterial.figures.length || inMaterial.names.length)
    ? `A rule of this skill reads the work against the whole of the material. Where the piece gives a figure or a name, give it exactly as the material writes it:${inMaterial.figures.length ? `\n- figures: ${inMaterial.figures.slice(0, 60).join('; ')}` : ''}${inMaterial.names.length ? `\n- names: ${inMaterial.names.slice(0, 60).join('; ')}` : ''}` : '';
  const requestNotes = forThisRequest(withheld.filter((w) => !needMaterial.includes(w)), briefText, impl.passages, lengthNote, needsNote(needs), placeholdersOn ? SLOT_NOTE : '', held ? latitudeBrief(held.level) : '',
    asPoints && !planServes ? (worksOn ? pointsNote(notesMaterial.map((m) => m.name)) : POINTS_NOTE) : '', before?.note ?? '', inMaterialNote, ratesNote, deepD?.note ?? '');
  const servedBase = examplesFirst ? withoutPersonaBlocks(servedText) : servedText;
  if (examplesFirst) report.say(`Examples first: served without the description of how I sound or my repertoire${servedBase === servedText ? ' (the skill carried none)' : ''}; my moves are read on the work and never served.`);
  const servedForRun = `${needMaterial.length ? withoutRules(servedBase, needMaterial) : servedBase}${impl.notes ? `\n\n${impl.notes}` : ''}${carryBlock}${requestNotes}`;
  const deliveryForRun = withheld.length ? { ...delivery, withheldRules: withheld } : delivery;
  // What the person said was wrong with an earlier version (`atelier fix`) goes to the writer whatever shape was asked for.
  // The material is not in the request a plan serves; the writer is still told it holds every specific (`NO_SLOTS`).
  const corrected = `${planServes ? `${asked}${argv.includes('--placeholders') ? '' : NO_SLOTS}` : task}${correctionFor(flag('--correcting'))}${transfer?.note ?? ''}`;
  const taskForRun = shape === 'SHAPE' ? `${corrected}\n\n(The request's own format instruction overrides any presentation rule in the skill: follow the request exactly.)`
    : shape === 'BARE' ? `${corrected}\n\n(Deliver only the piece itself: no preamble, no note about it, no commentary after it.)` : corrected;
  // LONG FORM BY SECTION (core/fidelity/sections.ts), behind --sections: planned once, each section written with
  // the whole standard served, joined, then checked and steered as one piece. Not for a structured output.
  // A REQUEST THAT STATES ITS OWN LENGTH OR SHAPE GETS NO SKELETON: the request sets the shape then.
  // A LONG request still gets a plan, at the length its word count sets; a SHORT one or a stated shape does not.
  const planState = authorStructure && contractFile === null && lengthAsked !== 'SHORT' && shape !== 'SHAPE'
    ? newPlanState(authorStructure, nearness, asked, nDrafts, started,
      fid ? paragraphsFor(asked, fid.profile) : null) : null;
  if (authorStructure && !planState) trace.structure = { plans: [], read: null, followed: null, note: 'no skeleton: the request asks for something short, or states its own format' };
  const sectionWriter = argv.includes('--sections') && contractFile === null
    ? writeBySections({ client, budget, servedText: servedForRun, task: taskForRun, trace })
    : planState ? writeByPlan({ client, budget, servedText: servedForRun, task: taskForRun, state: planState }) : null;
  // ONE CLAIM VERDICT PER RUN. The report the repair counted on the text it delivered (two reads agreed, and each
  // sentence's verdict held for the run by claimMemory) is the one the panel shows: a fresh read of the same text
  // is another sample of a noisy reader, and two samples of one run disagreed (7, 2 and 5 flags in a live test).
  const completions: string[] = [];
  // THE AUTHOR'S OWN LENGTH, WHERE IT APPLIES (`ownLengthApplies`): one more thing the drafts are chosen by.
  const ownBand = ownLengthApplies({ shortForm: Boolean(transfer), stated: Boolean(stated), asked: Boolean(lengthAsked), shape: shape === 'SHAPE', contract: contractFile !== null,
    answers: checks.format?.claims === 'list' || (std ? store.getWorkForm(L) === 'REPLY' : false), outOfRegister: register?.status === 'out', sections: argv.includes('--sections'), ruled: lengthIsRuled(std) })
    ? ownLengthBand(store.getVoice(L)?.lengthSpan) : null;
  // THE AUTHOR'S LENGTH IS NEVER A REASON TO WRITE A DRAFT AGAIN: the task decides how much is
  // needed, and the method how it is done. Their usual length is said to the writer as guidance and reported against
  // the output; a draft is written again only for what the request, the method or the evidence requires.
  // A length the request states in words is held as the request's own: a draft that misses it is written again.
  // Only where it can be read one way (core/intake/length.ts, `notHeldBecause`); otherwise it is shown as not counted.
  const notHeld = stated && contractFile === null ? notHeldBecause(asked, stated) : null;
  // A length in pages is held in words, at the number of words a page that it says (core/intake/length.ts, `inWords`).
  const askedWords = stated && contractFile === null && !notHeld ? inWords(stated) : null;
  const unmet = std && !argv.includes('--no-redraft') ? unmetReader(std, askedWords, graded, graded !== undefined ? carried : null, formatAsked ?? null) : null;
  // THE ROUTE (core/loop/route.ts): which passes of the chain this run composes, decided once here from the profile of the run
  // (core/loop/profile.ts), what was computed above and the flags; recorded with the run (`settings.profile`, `settings.route`)
  // and read by every site below. No site recomputes a condition: the value beside a route's answer is read for its type alone.
  const runProfile: Profile = profileOf({ std, contractFile, lengthAsked, shape, asked, fid, bank, authorStructure, examples: checks.examples, register, judge });
  const route: Route = routeOf(runProfile,
    { redraft: unmet !== null, editBudget, voice: { mode: voiceMode, could: voiceCould, runs: voiceRuns }, coverage: coverageOn, shapeRounds, redraws, shapeAsked, strict,
      notes: requestNotes.trim() !== '', plan: Boolean(before?.plan), skeleton: planState !== null, graded: graded !== undefined },
    { noRepair: argv.includes('--no-repair'), noRedraft: argv.includes('--no-redraft'), fidelity: argv.includes('--fidelity'), noCoverage: argv.includes('--no-coverage'),
      allowUnsourced: argv.includes('--allow-unsourced'), structure: Boolean(structureFlag) });
  const isOn = routeOn(route);
  const ifOn = <T>(name: PassName, v: T | null | undefined): T | null => (isOn(name) ? v ?? null : null);
  let delivered: Delivered | null = null;
  const keepDelivered = (refine: (draft: string) => Promise<Delivered>) => async (draft: string): Promise<Delivered> => (delivered = await refine(draft));
  // THE BOUNDED CONTROLLER (core/loop/controller.ts): the release's settings, whether a draft can be written again when it
  // asks (only where `withRedraft` runs), the run's spend from its start, for what a step costs, and the run's one step
  // ledger (core/loop/controller.ts, rule B), which `withRedraft` creates once per run and hands to every refinement.
  const refineFor = (held: Standard | null = std): Refine => trackGraded(refineDraft({ client, budget, name, std: held ?? die('no standard to refine against'), taste,
    checks: { ...checks, controller: { settings: runSettings?.controller ?? null, redraft: unmet !== null, ledgerFrom: ledgerBefore } } }), ifOn('graded', gradedTrace));
  // What the run's one ledger reads (`withShape` makes it, once per run or shape round): the settings and the budget as it stands.
  const runSteps: RunSteps = { settings: runSettings?.controller ?? null, source: materialText,
    ...(std ? { check: (text: string) => checkDraft(name, std, text, { ...checks, claimSensor: undefined }) } : {}),
    budget: () => ({ usdLeft: budget.capUsd - budget.spentUsd - (budget.inFlightUsd ?? 0), callsLeft: budget.maxCalls !== undefined ? budget.maxCalls - (budget.calls ?? 0) : null }) };
  // Under --until-typical, the shape round being written (`withShape` sets it): every line `withRedraft` says names it.
  const shapeRoundNow: { current: number | null } = { current: null };
  // What each pass's config needs, where the route has the pass on, and null where it is off: the standard for the chain,
  // the unmet reader, the range, the pair bank, the judge, the skeleton state, the examples. The route decided; these only carry.
  const refining = ifOn('repair', std); const redrafting = ifOn('redraft', unmet); const editing = ifOn('edits', fid); const voicing = ifOn('voice', bank);
  const covering = ifOn('coverage', judge); const skeleton = ifOn('structure', planState); const grounding = ifOn('grounding', checks.examples); const situating = ifOn('situations', judge);
  // THE PIECE SPEAKS TO ITS READER (core/loop/own-words.ts): the last step on the delivered prose of every run that repairs,
  // and a read of its own where no chain runs (a skill with no standard). Not for a structured output, and not under
  // --no-repair, which turns every change to the text off.
  const ownState: { checked: boolean; why?: string } = { checked: false };
  const ownKept: OwnWordsFix[] = [];
  const ownLeft: { sentence: string; why: string }[] = [];
  const ownGate: OwnWordsGate | null = contractFile === null && !argv.includes('--no-repair')
    ? { client: deepReader.client, model: deepReader.model, budget: { spentUsd: 0, capUsd: 0.05, maxCalls: 2 },
      // what was given: the request and material, the person's answers, the research a deep run read, and the author's own
      // pieces and voice the skill serves (a name of theirs is theirs)
      given: [materialText, before?.note ?? '', ...deepDocs.map((d) => d.text)].filter(Boolean).join('\n\n'), own: servedText, slots: placeholdersOn, kept: ownKept, left: ownLeft, notes: completions, state: ownState,
      ...(std ? { recheck: (text: string) => checkDraftAsync(name, std, text, checks), paramsOf: ruleParamsOf(std) } : {}), steps: runSteps } : null;
  if (!ownGate) ownState.why = contractFile !== null ? 'a structured output' : '--no-repair';
  const ownAlone = ownGate ? async (draft: string): Promise<{ output: string; repair: null }> => ({ output: await ownWordsAlone(draft, ownGate), repair: null }) : null;
  // WHAT THE RUN DECIDED FOR THE PERSON, BESIDE THE PIECE (core/loop/inferred.ts): read once the work is delivered.
  const inferredOf = () => inferredItems({ questions: before?.questions ?? [], answers: before?.record?.answers ?? [],
    specifics: brief ? brief.value.unsupported.map((u) => ({ step: briefSteps.find((x) => x.id === u.id)?.n ?? u.id, missing: u.missing })) : [], ownWords: ownKept, ownWordsLeft: ownLeft,
    // a deep run's claims with no proof given that were not the one asked: argued from what is given all the same
    proofs: (before?.record?.questionLog ?? []).filter((q) => q.kind === 'PROOF' && !q.asked && !/its proof is stated|own position/.test(q.why)).map((q) => q.what) });
  const rec = await runOnce(L, sv, servedForRun, servedHash, deliveryForRun, taskForRun, client, budget, binding,
    resolveProvenance(flag('--provenance'), process.env), contractFile,
    flag('--task') ? 'FLAG' : 'POSITIONAL',
    refining ? keepDelivered(withOwnWordsStep(withDeep(withSituations(withGrounding(withGradedRecord(withStructureRead(withoutEcho(repairChain(refineFor(),
      redrafting ? { unmet: redrafting, notes: completions, resume: refineFor(), paramsOf: ruleParamsOf(refining), vetoes: repairVetoes(refining, checks), round: shapeRoundNow, protect: store.getVoice(L)?.standardWording ?? [], check: (text: string) => checkDraft(name, refining, text, { ...checks, claimSensor: undefined }), redraft: async (note, purpose) => (await spendOneWithResult(client, budget, servedForRun, taskForRun, null, note, {}, purpose)).piece, graded: gradedTrace,
        steps: { usdPerCall: () => { const ls = spendBetween(ledgerBefore, processSpendByPurpose()).filter((l) => l.purpose === 'writing' || l.purpose === 'graded'); const n = ls.reduce((k, l) => k + l.calls, 0); return n ? ls.reduce((k, l) => k + l.usd, 0) / n : undefined; } },
        displaced: (from: string, to: string) => displacement(from, to, graded !== undefined ? carried : null, new Set())?.refusedFor ?? [] } : null,
      editing ? { client, budget, name, std: refining, checks, profile: editProfile ?? editing.profile, editBudget, trace, taste } : null,
      voicing ? { client, budget, name, std: refining, checks, bank: voicing, copied: fid?.index ? overlapIndex(fid.index.passages.map((p) => p.text)) : null, trace, taste, reader: smallReaderFor()?.client ?? null, gate: runSettings?.voiceGate === 'reader' ? 'reader' as const : 'lists' as const } : null,
      covering ? { client, budget, judge: covering, asked, servedText: servedForRun, task: taskForRun, notes: completions, paramsOf: ruleParamsOf(refining), redraft: strict,
        ...(checks.guardClaims !== false ? { readsWith: { material: checks.evidence ?? '' } } : {}) } : null,
      isOn('shape') ? { client, budget, std: refining, round: shapeRoundNow, graded, gradedProfile: graded !== undefined ? carried : null, gradedTrace, calibration: fid?.typicality ?? null, detector: fid?.profile.detector ?? null, target: shapeTarget, authorTarget, rounds: shapeRounds, servedText: servedForRun, task: taskForRun, trace, taste, notes: completions,
        fresh: planState ? (round: number) => freshPlannedDraft(client, budget, servedForRun, taskForRun, planState, round) : null } : null,
      runSteps), isOn('echo') ? { notes: requestNotes, say: completions, plan: before?.plan ?? null } : null),
      skeleton ? { budget, trace, state: skeleton } : null), ifOn('graded-record', gradedTrace), ledgerBefore),
      grounding ? { client, budget, request: asked, evidence: `${checks.evidence ?? ''}\n${checks.approved ?? ''}`, examples: grounding, notes: completions,
        recheck: (text: string) => checkDraftAsync(name, refining, text, checks), paramsOf: ruleParamsOf(refining), steps: runSteps, ...(deepDocs.length ? { enriched: deepDocs } : {}) } : null),
      situating ? { judge: situating, request: asked, material: checks.evidence ?? '' } : null),
      // A DEEP RUN AFTER THE CHAIN: the story and thin targets, then the isolated review and the one pass its verdict asks for.
      deepF && deepB ? { client, budget, writerModel: binding.requestedModel, reader: deepReader, bands: deepB, kit: deepKit, trace: deepTrace,
        review: { request: asked, material: materialText, enrichment: reviewEnrichment(deepF), goldenExcerpts: excerptsOf(goldenOf(L)), contract: `${deepD?.note ?? ''}\n\n${before?.note ?? ''}`.trim() },
        recheck: (text: string) => checkDraftAsync(name, refining, text, checks), paramsOf: ruleParamsOf(refining), steps: runSteps,
        deepRedraft: async (note: string) => (await spendOneWithResult(client, budget, servedForRun, taskForRun, null, note, {}, 'writing')).piece,
        regather: (missing: readonly string[]) => regatherNote({ facts: deepF, missing, request: asked, material, reader: deepReader, budget }) } : null), ownGate)) : ownAlone,
    std && nDrafts > 1 ? withSections(withDeepChoice(selectDraft({ n: nDrafts, onDemand: draftsOnDemand, name, std, checks, taste, ownBand, signals: store.getSignals(L), profile: steerProfile, trace, ledger, sampling, ...(diverse ? { variant: variantOf, retrievedFor } : {}) }),
      deepF && deepKit ? { kit: deepKit, trace: deepTrace, check: (text: string) => checkDraft(name, std, text, { ...checks, claimSensor: undefined }),
        model: { client: readingAs('reviewer', client), model: binding.requestedModel, budget }, request: asked, material: materialText,
        enrichment: reviewEnrichment(deepF), goldenExcerpts: excerptsOf(goldenOf(L)) } : null), sectionWriter)
      : sectionWriter ? { n: 1, write: sectionWriter, choose: () => ({ index: 0, why: '' }) } : null,
    std && checks.guardClaims !== false ? async (text: string) => {
      const r = await checkDraftAsync(name, std, text, checks);
      return (r.checked.find((c) => c.requirementId === 'UNSOURCED' && acts(c))?.result.spans ?? []).map((sp) => sp.text);
    } : null, settingsFor(checks, taste, nDrafts, carryBlock ? carryNote : '', brief ? { by: brief.by, applies: applyingSteps(brief.value, briefSteps).map((s) => s.id), setAside: setAsideSteps(brief.value, briefSteps).map((s) => s.id),
      unresolved: unresolvedSteps(brief.value, briefSteps).map((s) => s.id), unsupported: brief.value.unsupported.map((u) => u.id), contradicted: brief.value.contradicted.map((c) => c.id),
      ...(examplesFirst ? { served: 'examples-first' as const } : {}),
      ...(inferredMethod ? { inferred: true as const } : {}),
      ...(selection && profile && placement ? { moves: { by: placement.by, mode: movesMode, profile: profile.hash, placed: selection.placed.map((u) => u.id), standing: selection.standing.map((u) => u.id), notPlaced: selection.notPlaced.map((x) => x.id), unresolved: selection.unresolved, budget: selection.budget } } : {}) } : null, std, held, runProfile, route),
    // A structured output is JSON, not prose: no reading of it means anything against a prose range.
    fid && std && contractFile === null ? (output: string) => fidelityRecord(fid, output, trace, impl.retrieved, applicability(name, std, output, waived, withheld, checks.context, transfer?.doesNotApply), ledger,
      { ...(runSettings ?? fid.release.settings), drafts: nDrafts, editBudget, ...(voiceMode === 'incontext' ? { voice: 'incontext' as const } : { voice: undefined }),
        ...(sampling ? { selection: 'sample' as const } : { selection: undefined }), ...(contextWanted ? { context: 'local' as const } : { context: undefined }), ...(nearnessWanted ? { nearness: 'reader' as const } : { nearness: undefined }),
        ...(strict ? { delivery: 'strict' as const } : { delivery: undefined }) }, overridden,
      policy && register ? { L, policy, register, traits, mode: voiceMode,
        note: voiceMode === 'incontext' && !voiceRuns ? (register.status === 'out' ? 'not run out of register: pairs carry the whole voice of the register they were written in'
          : !bank || bank.pairs.length < MIN_PAIRS ? `not run: the pair bank holds fewer than ${MIN_PAIRS} pairs (atelier voice pairs)` : 'not run on this kind of output') : null } : null, local,
      nearness ? { ...nearness, usedFor: [...(impl.retrieved.length || pool.length ? ['passages' as const] : []), ...(fid.typicality?.ids && nearness.pieces.length ? ['typicality' as const] : []),
        ...(local ? ['range' as const] : []), ...(planState ? ['skeleton' as const] : [])] } : null) : null,
    // what was settled before the draft, and what the delivered work copied from material written as sentences
    // WHAT THE WRITER WAS SERVED IS ON EVERY RECORD, by its layers (core/eval/stages.ts): a layer is off only where the bytes show it absent.
    (output: string) => ({ served: servedLayersOf(servedForRun), ...(prewriteRecord ? { prewrite: prewriteRecord } : {}),
      ...((items) => (items.length ? { inferred: items } : {}))(inferredOf()),
      ...(deepF && deepD && deepB ? { deep: deepRecord(deepF, deepD, deepB, deepTrace, output, processSpentUsd() - spentBefore) } : {}), ...(asPoints ? { copied: copiedRecord(output, materialOnly, ownWords) } : {}),
      ...(worksOn ? { worksOn } : {}),
      ...(removed ? { corrections: { removed: removed.phrases.length, reintroduced: reintroducedRuns(output, removed.phrases, removed.previous, removed.own).map((r) => r.text) } } : {}) }));

  reportDrift(report, L, sv, rec);
  // Under strict delivery nothing is printed until the verdict is known.
  // WHAT A HOST READS IS THE TEXT, NOT THE REPORT. Where material is bound and the claim check lists and never
  // cuts, the sentences it could not find in the material close the delivered text, after everything the checks
  // read; the record keeps the text without them. With nothing bound the list is every specific the writer chose,
  // which tells a reader nothing: it stays in the report.
  // MARKED WHERE IT STANDS ONLY WHEN ASKED (--mark-unverified, `markAsked`): a finding the material does not support is
  // then labelled in place as one to verify, for a draft the person reads. By default the text stays clean: what a run
  // hands back is what gets published, and a mark in it reached a live site once. The list beside the text carries it.
  // A sentence that cannot be found as written is listed after the text, as before.
  // Only where the claim check lists and does not cut (a kind nobody measured, or one that lists by design): where it
  // cuts, what it leaves is what a qualified reading kept, and marks in finished prose are noise.
  const lists = checks.claimAct !== 'cut'
    || formatOf(flag('--class') ?? store.getDocClass(L))?.claims === 'list';
  const listed = markAsked() && lists && materialBound ? rec.repair?.claimsToCheck ?? [] : [];
  const shipped = markUnsupported(rec.output, listed);
  // The work is printed once its delivery is decided (core/eval/consequence.ts), below: marked where it goes to a person.
  if (adoptedCarry && !methodCarry) report.say(store.CARRY_RETIRED);
  for (const c of completions) report.say(c);
  for (const l of deepLines(deepTrace)) report.say(l);
  // A SPECIFIC LEFT IN FOR THE PERSON TO CHECK (nothing of theirs to check it against, or the latitude lists it) stays in
  // the piece, wrong where it must be rather than missing, and is listed beside it with what to give to settle it
  const inferredAll = [...(rec.inferred ?? []), ...(rec.repair?.claimsToCheck ?? []).filter((t) => rec.output.includes(t.slice(0, 60)))
    .map((t): InferredItem => ({ kind: 'specific', what: t.slice(0, 160), settled: 'left in the piece for you to check', add: 'your source for it, given with --with' }))];
  for (const l of inferredLines(inferredAll)) report.say(l);
  if (!ownState.checked && ownState.why) report.detail(`Not read for sentences about the piece's own making: ${ownState.why}.`);
  reportChecks(report, rec, std, checks);
  if (lineCiting && material.length) report.say(lineCitationsLine(rec.output, material));
  const tasteMonitor = taste ? await taste.report(report, rec, name) : null;
  // THE MOVES, READ ON THE WORK (core/taste/move-reader.ts): its own small call, under the taste reader's own gate, so
  // the reader's coverage of the method's steps is never spent on a move. A reading, never a gate: recorded, shown, summed.
  const movesMonitor = selection && profile && placement && !argv.includes('--no-taste') && (readerAsked || movesFlag !== undefined || movesMode === 'serve') && canReach('discovery') ? await readMovesOnWork(L, rec, asked, selection, profile.hash, movesMode, report) : null;
  reportIntegrity(report, rec, cls.ok ? cls.note : null, std, L);
  reportFidelity(report, rec);
  if (ownBand) report.say(ownLengthLine(rec.output, ownBand, store.getVoice(L)?.lengthSpan ?? ownBand));
  // A length in words is said beside what was written whether or not it was held; one in pages only where it was.
  const statedWords = stated && contractFile === null ? (stated.unit === 'words' ? stated : notHeld ? null : inWords(stated)) : null;
  if (statedWords) {
    const written = wordsWritten(rec.output); const how = againstStated(written, statedWords);
    report.say(`Length asked: ${statedWords.raw}${pagesInWords(stated)}. Written: ${written.toLocaleString('en-US')} words${how === 'met' ? '' : ` (${how} of what was asked)`}.`);
  }
  // A review that quotes the text it works on is no restyle of it: the notice reads only the material that is notes.
  reportRestyle(report, rec.output, notesMaterial);
  const spent = finish(report, { rec, sv, name, task, asked, budget, spentBefore });
  // Taken where the total is, so the lines by purpose sum to it: what the evaluation below reads is not this run's writing.
  const spentBy = spendBetween(ledgerBefore, processSpendByPurpose());
  // THE EVALUATION OF THIS RUN (core/eval/summary.ts): stored beside the record, carried by --json, and drawn as
  // the panel on a terminal (or with --panel); --quiet leaves it out of the terminal, never out of the record.
  // FAULT-ISOLATED: the evaluation never costs the person a paid output. If it cannot be built, the run is
  // delivered as it stands and says so.
  let evaluation: EvalSummary | null = null;
  try {
    // The full check of the delivered text, as `verify` runs it: the verdict is counted on what ships, whatever
    // repair did or did not record (--no-repair records nothing). The claim reader reads it from cache.
    // Read fresh only when no repair ran (--no-repair) or the text changed after it.
    const kept = delivered as Delivered | null;
    const finalReport = !std || contractFile !== null ? null : kept?.output === rec.output ? kept.report
      : await checkDraftAsync(name, std, rec.output, checks).catch(() => null);
    evaluation = buildRunEval({ L, rec, std, sensor: checks.claimSensor, claimsOff: argv.includes('--allow-unsourced'), readings: taste?.readingsOf(rec.output),
      answers: checks.format?.claims === 'list', unmeasured: checks.listsBecause ?? null, claimAct: checks.claimAct, material: checks.evidence ?? '', profile: fid?.profile ?? null,
      format: { words: formatAsked ?? null, shape, withheld: presentationWithheld }, taste: tasteMonitor, moves: movesMonitor, costUsd: spent,
      // Where the cost went (core/inference/client.ts, `SpendPurpose`) and what the writer was sent, in words.
      spend: spentBy,
      sent: { skill: countWords(needMaterial.length ? withoutRules(servedText, needMaterial) : servedText), added: countWords(impl.notes) + countWords(carryBlock) + countWords(requestNotes) + perDraftWords, request: countWords(taskForRun) },
      durationMs: Date.now() - started, drafts: nDrafts, report: finalReport, contract: contractFile !== null,
      request: askedWords ? requestLength(rec.output, askedWords) : stated && notHeld ? { asked: stated.raw, met: null, detail: notHeld } : null,
      applicability: rec.fidelity?.applicability ?? (std ? applicability(name, std, rec.output, waived, withheld, checks.context, transfer?.doesNotApply) : []),
      // WHAT THE REQUEST ASKED FOR, AGAINST THE DELIVERED TEXT: read under strict delivery, from the run's cache when
      // the loop already read this text. A monitor on the panel: it never decides the verdict.
      coverage: coverageOn && judge?.covers ? await judge.covers(asked, rec.output).catch(() => null) : null,
      strict: strict ? { redraws, allowed: argv.includes('--allow-nonconformant') } : null });
  } catch (e) {
    report.say(`(the evaluation of this run could not be built: ${(e as Error).message.split('\n')[0]})`);
  }
  if (evaluation) putEval(L, evaluation);
  const showPanel = evaluation && !argv.includes('--quiet') && (argv.includes('--panel') || (!machine && process.stdout.isTTY));
  // STRICT DELIVERY: THE VERDICT DECIDES. An output that does not conform (or whose evaluation could not be built) is
  // not delivered: the reasons are, with a failing exit. The record keeps the text, for `atelier report`.
  // WHAT IS DONE WITH THE WORK IS THE RECORD'S DELIVERY (core/eval/consequence.ts): SHIP and SHIP LABELLED go out, PERSON
  // goes out marked for the owner's review and waits in `atelier report --pending`, BLOCK exits 1. Under --strict only what
  // shipped is delivered. A run with no record (a structured output held by its contract) keeps its contract's verdict.
  const decided = evaluation?.record?.delivery ?? null;
  // ONE RUN, ONE EXIT CODE, the same however it was asked for (run.ts, `exitFor`): a blocked run exits 1, so a script that
  // reads only the code never takes it for a usable one; a run sent to a person exits 0, and says so.
  const { refused, exit, head } = deliveryOutcome(strict, decided, evaluation?.result.conformant ?? false, argv.includes('--allow-nonconformant'));
  if (exit) process.exitCode = exit;
  if (!machine && !refused) console.log(`\n${head}${strict ? rec.output : shipped}\n`);
  if (decided && !machine) console.error(`atelier: ${deliveryLine(decided, evaluation?.record?.state)}.`);
  if (decided?.decision === 'PERSON' && !refused) {
    const toRead = decided.why.filter((w) => w.action === 'person').flatMap((w) => w.entries);
    console.error(`atelier: sent to a person: read ${toRead.join(', ') || 'the entries named above'}. It waits in atelier report --pending; rule on it with atelier rate ${rec.invocationId} yes|no [--rule <id>].`);
  }
  if (refused) {
    const why = evaluation ? [...evaluation.result.reasons, ...(decided ? [deliveryLine(decided)] : [])].join('; ') : 'the run could not be evaluated';
    console.error(`atelier: not delivered (strict delivery): ${why}. The text is kept with the record: atelier report ${rec.invocationId}. To deliver it anyway, marked: --allow-nonconformant.`);
  }
  // DELIVERED UNDER STRICT IS NOT VERIFIED. Strict refuses what was seen to fail and what could not be evaluated;
  // what no check read in full is delivered, and said: a script that asked for strict must not read it as a pass of everything.
  const left = strict && !refused && evaluation?.record?.state === 'NEEDS_REVIEW' ? evaluation.record.entries.filter(needsReview).length : 0;
  if (left) console.error(`atelier: delivered (strict delivery): nothing required was seen to fail, and ${left} required thing${left === 1 ? ' was' : 's were'} not read in full by a check. Not verified: atelier report ${rec.invocationId}`);
  if (showPanel && evaluation) console.log(`\n${renderPanel(evaluation, { width: process.stdout.columns || 110, color: !process.env.NO_COLOR && process.stdout.isTTY && !machine })}\n`);
  if (machine === 'answer' && !refused) process.stdout.write(`${shipped}\n`);
  if (machine === 'json') {
    jsonWritten = true;
    process.stdout.write(`${JSON.stringify({
      // THE ONE RECORD HEAD every door prints (core/eval/certificate.ts): the same keys `atelier verify --json` gives.
      ...recordHead({ state: evaluation?.record?.state ?? null, standardVersionHash: sv.standardVersionHash, skillVersion: sv.skillVersionHash, certificate: rec.settings?.certificate ?? null, record: evaluation?.record ?? null }, rec.settings?.route ?? null),
      // `answer` is what --answer-only prints: the output with its list of specifics not found in the material.
      output: refused ? null : rec.output, answer: refused ? null : shipped, ...(strict ? { delivered: !refused } : {}), invocationId: rec.invocationId, skillVersion: sv.skillVersionHash, costUsd: Number(spent.toFixed(4)),
      rulesBroken: rec.repair?.violatedAfter ?? [], cut: rec.repair?.storiesCut ?? [], toCheck: rec.repair?.claimsToCheck ?? [],
      // the record's work field (core/loop/work-field.ts): whether the piece came inside <work>, and what stood outside it
      work: rec.work ?? null,
      // WHAT WAS SETTLED BEFORE THE DRAFT (cli/prewrite.ts): the questions as structured choices, answered on the next call
      // with --answers "<id>=<choice>,..."; the answers the draft was written with; the plan it was written from
      questions: questionsJson(before?.questions ?? []), answers: before?.record?.answers ?? [], plan: before?.plan ?? null,
      // WHAT WAS INFERRED FOR THE PIECE, BESIDE IT (core/loop/inferred.ts): every decision the run made for the person, every
      // specific it was not given, every sentence about the piece's own making it wrote again; never in `output`
      inferred: inferredAll, ownWords: { checked: ownState.checked, ...(ownState.why ? { why: ownState.why } : {}) },
      // stretches copied from material written as sentences (core/loop/material-points.ts), read on the delivered work
      ...(rec.copied ? { copied: rec.copied } : {}),
      // the text this request works on (core/loop/task-needs.ts): served whole, no plan, and quoting it is no copy
      ...(rec.worksOn ? { worksOn: rec.worksOn } : {}),
      // what a deep run did (cli/deep.ts), with every question it considered; `output` above stays the piece alone
      ...(rec.deep ? { deep: { ...rec.deep, questions: rec.prewrite?.questionLog ?? [] } } : {}),
      ...(rec.repair?.graded ? { graded: rec.repair.graded } : {}),
      // every repair step the controller chose, what it moved and cost, and why it stopped (core/loop/controller.ts)
      ...(rec.repair?.controller ? { controller: rec.repair.controller } : {}),
      // Every rule of the standard as it fared on the text delivered, in the owner's words: what `atelier run` shows.
      rules: rulesFared((delivered as Delivered | null)?.report ?? null),
      withheld: rec.delivery.withheldRules ?? [], report: report.lines, eval: evaluation,
      // as the provider said: the model that answered the writer's calls, and the thinking setting the run's calls were sent with
      model: [...new Set(callsSeen().filter((c) => c.role === 'target').map((c) => c.modelId))].join(', ') || (rec.observedRuntime?.resolvedModel ?? binding.requestedModel),
      thinking: thinkingOfCalls(callsSeen()),
      // and the thinking blocks the run's calls were returned, summed: a comparison's preflight stops above zero
      thinkingBlocks: thinkingBlocksOfCalls(callsSeen()),
      // the writer's token limit, and whether the counted features steered this run ('all', the default) or not ('none'):
      // what a comparison holds every arm to
      maxTokens: draftMaxTokens(), steering: graded === undefined ? 'none' : 'all',
      // what a short-form request set down as not applying, said once (core/observers/short-form.ts)
      ...(transfer ? { note: transfer.said } : {}),
      ...(rec.fidelity ? { fidelity: { release: rec.fidelity.release, inBand: rec.fidelity.reading?.inBand ?? null, measured: rec.fidelity.reading?.measured ?? null,
        outside: rec.fidelity.reading?.outside.map((o) => o.id) ?? [], detector: rec.fidelity.reading?.detector?.p ?? null,
        edits: rec.fidelity.edits ?? [], applicability: rec.fidelity.applicability ?? [] } } : {}),
    }, null, 1)}\n`);
  }
}

/** Said to the writer wherever material is bound: nothing is missing, so no slot is left for the person to fill. */
export const NO_SLOTS = '\n\n(The material holds every specific this piece names. Leave no bracketed slot for me to fill: what the material does not give, the piece does without.)';
/** Said to the writer of a piece with no material and no slots asked for: write it whole from what is given. */
export const NO_SLOTS_BARE = '\n\n(Leave no bracketed slot for me to fill. Where the piece wants a specific nobody gave, make the point with the reasoning, or with an example plainly framed as one ("say a team ships weekly"), never as a story, figure or name of mine.)';

/**
 * The task as served: what was asked, plus the person's standing material for this skill (`atelier
 * material`) and anything bound for this task (`--with`), the only places a first-person story or a cited
 * figure in the output may come from. The request itself is material too: a story typed into the task
 * is theirs to tell.
 */
export function taskWithMaterial(L: store.StoreLayout, asked: string, lineCiting = false, slots = argv.includes('--placeholders')): { material: readonly { name: string; text: string }[]; materialText: string; task: string } {
  const material = [...store.getMaterial(L), ...boundMaterial()];
  const materialText = [asked, ...material.map((m) => m.text)].join('\n\n');
  // What the checks read is the material as given; what the writer sees, for a skill that cites lines, carries
  // each line's number, so a citation is read off the page and never counted. The skill's own text shows the
  // writer how to leave a slot ([link: …]) for a specific no one gave; with material bound, nothing is missing,
  // and a code review once named "[person: who owns the shipping policy]" as a Must fix. So the writer is told.
  const noSlots = slots ? '' : NO_SLOTS;
  const task = !material.length ? `${asked}${slots ? '' : NO_SLOTS_BARE}`
    : lineCiting ? `${asked}\n\n${material.map((m) => `<material name="${m.name}" lines="numbered">\n${numbered(m.name, m.text)}\n</material>`).join('\n\n')}\n\n`
      + '(Each line of the material is shown with its line number in front of it. When you cite a line, use that number; do not count.)' + noSlots
      : `${asked}\n\n${material.map((m) => `<material name="${m.name}">\n${m.text}\n</material>`).join('\n\n')}${noSlots}`;
  return { material, materialText, task };
}

/**
 * WHICH RUNTIME, AND IS IT THE ONE THIS VERSION'S EVIDENCE CAME FROM. The delivery check proves the bytes
 * are the ones on record; this proves who reads them. A person may run their skill on another model (that
 * is the point of owning the standard), but knowingly, on a fresh record, never inheriting conclusions
 * drawn on another binding. Deterministic, and before the call.
 */
function checkedBinding(L: store.StoreLayout, sv: SkillVersion,
  /** false on the default path: the skill is the person's on whatever model they run, so a change of model is said in one line and the run goes on */
  stops = true): ReturnType<typeof clientAndBinding> {
  const found = clientAndBinding('target');
  const { binding } = found;
  const verdict = compareBindings(store.expectedBinding(L, sv.skillVersionHash, binding), binding);
  if (verdict.kind === 'TARGET_BINDING_MISMATCH' && stops && !argv.includes('--accept-new-binding')) {
    die(describeMismatch(verdict, sv.skillVersionHash));
  }
  if (verdict.kind === 'TARGET_BINDING_MISMATCH' && !stops && !argv.includes('--accept-new-binding')) {
    // One line, to the person and never into a --json answer. NOT recorded as accepted: nobody was asked, so a path
    // that stops on a change of model (a strict skill, --deep) still stops, and the line is said on every such run.
    const built = store.expectedBinding(L, sv.skillVersionHash, binding)?.requestedModel;
    console.error(built && built !== binding.requestedModel
      ? `(written on ${binding.requestedModel}; this skill was built on ${built}. Your skill is unchanged, and what was measured before describes ${built}.)`
      : `(written with model settings other than the ones this skill was built with. Your skill is unchanged, and what was measured before describes those.)`);
  } else if (verdict.kind === 'TARGET_BINDING_MISMATCH') {
    console.log(`\nRunning on a new runtime binding — ${describeBinding(binding)}.`);
    console.log(`Observations from here are recorded against this binding and are not evidence about the other one.`);
    // The style detector learned the habits of the model the skill was built with; another family's are not its.
    if (fstore.getProfile(L)?.detector) console.log(`The style detector was trained on the model this skill was built with, so its readings on this one mean little. Rebuild the skill with this model to retrain it.`);
    console.log('');
    // Recorded now, not when the run completes: the next invoke on this binding is a configuration the
    // person already said yes to, and must not be refused again.
    store.recordBinding(L, sv.skillVersionHash, binding);
    store.appendEvent(L, { kind: 'BINDING_ACCEPTED', at: new Date().toISOString(), skillVersionHash: sv.skillVersionHash, bindingHash: bindingHash(binding) });
  }
  if (verdict.kind === 'BINDING_UNRECORDED') {
    const note = describeNewSurface(binding, store.bindingsElsewhere(L, sv.skillVersionHash, binding));
    if (note) console.log(`(${note})`);
  }
  return found;
}

// ── THE TASTE READER (docs/TASTE.md) ────────────────────────────────────────────────────────────
//
// The rules no count can check are read on every output, twice and with quotes, and the reading is
// recorded. Only rules where the reader has EARNED VETO from the owner's labels let it act: rewrite a
// passage it quotes, and prefer drafts that miss fewer of them. A rule waiting for material is never
// acted on: with nothing bound, a rewrite toward "give the real figure" could only invent one.
//
// The reader never costs the person their output: if it fails, the draft is delivered as the counted
// checks left it, and the failure is said.

class TasteSession {
  /** readings by text, so a draft read to rank it is not read again to repair or record it */
  private readonly readings = new Map<string, TasteReading[]>();
  /** what went wrong with the reader, said after the output */
  readonly notes: string[] = [];
  /** the reading of the delivered text, when the repair already made it */
  taken: readonly TasteReading[] | null = null;
  private budget: Budget | null = null;
  private decided: Promise<boolean[]> | null = null;
  private reader: InferenceClient | null = null;
  private bounds: ReadBounds = {};

  private constructor(
    private readonly L: store.StoreLayout, private readonly std: Standard, readonly asked: string,
    private readonly waiting: ReadonlySet<string>, readonly veto: ReadonlySet<string>,
    /** what the reader has earned across its rules: labelled misses so far and the bound on its false blocks */
    readonly pooled: { readonly trials: number; readonly upper95: number },
  ) {}

  /** A session when the standard has reading-based rules; null when there is nothing to read. */
  static open(L: store.StoreLayout, std: Standard, asked: string, waiting: ReadonlySet<string>): TasteSession | null {
    const rules = tasteRules(std);
    if (!rules.length) return null;
    const earned = tastePermissions(rules, store.readEvents(L), readerModel());
    return new TasteSession(L, std, asked, waiting, withoutWaiting(earned.veto, rules, waiting), { trials: earned.pooled.trials, upper95: earned.pooled.upper95 });
  }

  /** Whether the reader has earned the right to act on any rule this run. */
  get acts(): boolean { return this.veto.size > 0; }

  /** What this run may spend on readings (core/taste/reader.ts, `ReadBounds`); set once the request has been read. */
  setBounds(b: ReadBounds): void { this.bounds = b; }

  /**
   * Calls reserved in the ceiling from the start, so a repair is never dropped for want of one: every
   * output is read twice; once it acts, each draft, the repaired one and a rewrite too (3 per draft, 7 more).
   */
  callsFor(nDrafts: number): number { return this.acts ? 3 * nDrafts + 7 : 3; }

  bind(budget: Budget): void { this.budget = budget; }

  /** The reader's client, made once for the run. */
  client(): InferenceClient { return (this.reader ??= readerClientFor()); }

  private get meter(): Budget { return this.budget ?? die('the taste reader was used before its budget was set'); }

  /** Applicability depends on the task alone: decided once for every draft and re-read. */
  applies(): Promise<boolean[]> { return (this.decided ??= applicabilityFor(this.client(), this.meter, this.std, this.asked)); }

  async read(text: string): Promise<TasteReading[]> {
    const had = this.readings.get(text);
    if (had) return had;
    const r = await readTaste(this.client(), this.meter, this.std, text, this.asked, await this.applies(), this.bounds);
    this.readings.set(text, r);
    return r;
  }

  /**
   * How many VETO-holding rules each draft misses, for ranking. If the reader fails, every draft counts
   * zero, so they are ranked by count alone, and that is said.
   */
  async misses(drafts: readonly string[]): Promise<number[]> {
    try { return await Promise.all(drafts.map(async (d) => vetoMisses(await this.read(d), this.veto).length)); } catch (e) {
      this.notes.push(`the taste reader could not rank the drafts (${(e as Error).message.split('\n')[0]}); ranked by count`);
      return drafts.map(() => 0);
    }
  }

  /** The reading of one text, rule by rule, with whether the reader may act on each: what the record takes (cli/eval-run.ts). */
  readingsOf(text: string): { requirementId: string; verdict: string; quote?: string; why: string; acts: boolean }[] {
    return (this.readings.get(text) ?? this.taken ?? []).map((r) => ({ requirementId: r.requirementId, verdict: r.verdict, ...(r.quote ? { quote: r.quote } : {}), why: r.why, acts: this.veto.has(r.key) }));
  }
  /** Recorded on every output, said in one line. */
  async report(report: RunReport, rec: Invocation, name: string): Promise<TasteMonitor | null> {
    return reportTaste(report, { L: this.L, std: this.std, rec, asked: this.asked, budget: this.meter, tasteOn: true,
      tasteTaken: this.taken, readings: this.readings, tasteNotes: this.notes, permissions: { veto: this.veto }, waiting: this.waiting, name });
  }
}

export interface DraftContext { readonly name: string; readonly std: Standard; readonly checks: Checks; readonly taste: TasteSession | null }

/**
 * CHECKED BEFORE IT IS DELIVERED. Every measured rule is counted on the draft, and only the spans that
 * break a REQUIRED one are rewritten, at most twice (plus one ACCURACY pass first), each rewrite kept only
 * if it breaks nothing that held. Then, where the taste reader has earned it, the passages it quotes as
 * missing a VETO rule are rewritten and kept only if the reader confirms them. An invented claim is cut
 * in code at every step, never reworded, and the report is counted on the text that ships.
 */
export function refineDraft(c: DraftContext & { readonly client: InferenceClient; readonly budget: Budget }): Refine {
  return async (draft: string, ledger: StepLedger) => {
    // The counted checks' steps and the taste rewrite are steps on the run's one ledger (core/loop/controller.ts, rule B).
    const checks: Checks = { ...c.checks, controller: { ...c.checks.controller, ledger } };
    const r = await refineToStandard(c.client, c.budget, c.name, c.std, draft, REPAIR_PASSES, checks);
    const taste = c.taste;
    if (!taste?.acts) return { output: r.output, repair: r.repair, report: r.report };
    let t: Awaited<ReturnType<typeof refineTaste>>;
    // THE REPORT IS THE DELIVERED TEXT'S. The taste rewrite changes the text after the counted checks read it, so the
    // rewritten text is held to the claim floor before it is judged, and every figure below is counted on it.
    const floored: { final: Awaited<ReturnType<typeof enforceClaims>> | null } = { final: null };
    const brokeFloor = 'the taste rewrite added claims that could not be cut without breaking it; delivered as the counted checks left it';
    const floor = async (next: string): Promise<Proposed | string> => {
      const f = await enforceClaims(c.name, c.std, next, c.checks);
      // A cut that breaks the tasted text: the draft the counted checks already cleared is delivered instead.
      if (f.kept.length || (f.cut.length && brokenByCut(next, f.text))) return brokeFloor;
      floored.final = f;
      return { text: f.text, report: f.report };
    };
    try {
      t = await refineTaste(c.client, taste.client(), c.budget, c.name, c.std, r.output, await taste.read(r.output), taste.veto, taste.asked, c.checks, await taste.applies(), { ledger, floor });
    } catch (e) {
      taste.notes.push(`the taste reader could not run before delivery (${(e as Error).message.split('\n')[0]}); delivered as the counted checks left it`);
      return { output: r.output, repair: r.repair, report: r.report };
    }
    taste.taken = t.readings;
    if (t.why === brokeFloor) taste.notes.push(brokeFloor);
    const final = floored.final;
    if (!t.targeted.length || t.output === r.output || final === null) return { output: r.output, repair: r.repair, report: r.report };
    const fixed = { targeted: t.targeted, fixed: t.fixed, why: t.why };
    const cut = [...(r.repair?.storiesCut ?? []), ...final.cut];
    const base = r.repair ?? { passes: 0, violatedBefore: [], violatedAfter: [], originalOutputHash: sha(draft), draft, why: t.why };
    const toCheck = [...new Set([...(r.repair?.claimsToCheck ?? []), ...final.listed, ...listedClaims(final.report)])];
    return { output: final.text, report: final.report, repair: { ...base, violatedAfter: brokenIn(final.report), taste: fixed, ...(cut.length ? { storiesCut: cut } : {}),
      claimsToCheck: toCheck.length ? toCheck : undefined } };
  };
}

/** The REQUIRED rules a report finds broken. */
const brokenIn = (r: Awaited<ReturnType<typeof checkDraftAsync>>): string[] =>
  r.checked.filter((x) => acts(x) && x.result.verdict === 'VIOLATED').map((x) => x.requirementId);

/**
 * SEVERAL DRAFTS, THE BEST BY COUNT (`draftOrder`): the fewest REQUIRED rules broken, then the fewest
 * VETO rules read as missed (when the reader has earned any), machine-writing moves, rules of any weight,
 * distance from the author's signals, and style. A count picks it, never a judge's taste: the reader
 * breaks ties between drafts that break the same REQUIRED rules, and never outranks one.
 */
function selectDraft(c: DraftContext & { readonly n: number; readonly onDemand?: boolean; readonly ownBand?: readonly [number, number] | null; readonly signals: ReturnType<typeof store.getSignals>; readonly profile: FidelityProfile | null; readonly trace: FidelityTrace; readonly ledger: readonly Fact[]; readonly variant?: (i: number) => DraftVariant; readonly retrievedFor?: readonly number[][]; readonly sampling?: boolean }) {
  // CANDIDATES ARE READ BY WHAT DECIDES BETWEEN THEM (core/loop/claim-extract.ts, `candidates`): a claim reader that only
  // reports is spent on the delivered text, not on every draft that competed.
  const checks = c.checks.claimSensor?.candidates ? { ...c.checks, claimSensor: c.checks.claimSensor.candidates } : c.checks;
  // THE FIRST DRAFT NEEDS NO RIVAL when nothing at the top of the drafts' order could be bettered: no REQUIRED rule broken,
  // no rule the reader acts on read as missed (core/loop/run-once.ts, `enough`).
  // A specific left in for the person to check (nothing of theirs to check it against) is no broken rule, and still wants a
  // rival: a draft that invents a survey is the one a second draft can better.
  const enough = async (draft: string): Promise<boolean> => {
    const r = await checkDraftAsync(c.name, c.std, draft, checks);
    if (brokenIn(r).length || listedClaims(r).length) return false;
    if (c.taste?.acts && (await c.taste.misses([draft]))[0] > 0) return false;
    return true;
  };
  return { n: c.n, ...(c.variant ? { variant: c.variant } : {}), ...(c.onDemand ? { enough } : {}), choose: async (drafts: readonly string[], written?: readonly { readonly index: number; readonly temperatureSent: number | null }[]) => {
    if (c.variant && written) c.trace.variants = written.map((w) => ({ index: w.index, temperature: w.temperatureSent, retrieved: c.retrievedFor?.[w.index] ?? [] }));
    const tasteMissed = c.taste?.acts ? await c.taste.misses(drafts) : drafts.map(() => 0);
    const reports = await Promise.all(drafts.map((d) => checkDraftAsync(c.name, c.std, d, checks)));
    const profile = c.profile;
    const readings = profile ? drafts.map((d) => readFidelity(d, profile)) : [];
    c.trace.drafts.push(...readings);
    const scored = drafts.map((d, i) => ({ i, ...draftScore(reports[i], c.std, d, c.signals, readings[i] ?? null),
      ...(c.ledger.length ? { facts: factCoverage(d, c.ledger).used.length } : {}), ...(c.ownBand ? { lengthOff: wordsOutside(proseWords(d), c.ownBand) } : {}), taste: tasteMissed[i] }));
    scored.sort(draftOrder);
    let best = scored[0];
    // SAMPLED, NOT THE ARGMAX, among the drafts the rules cannot separate (core/fidelity/sampling.ts): drawn by how
    // much likelier each is the author's than the model's, so outputs keep the author's spread.
    const tied = c.sampling ? scored.filter((s) => s.req === best.req && s.taste === best.taste && s.tells === best.tells && s.detector !== null && s.detector !== undefined) : [];
    if (tied.length > 1) {
      const weights = tied.map((s) => Math.round(densityRatio(s.detector ?? 0.5) * 1000) / 1000);
      const seed = seedOf(tied.map((s) => drafts[s.i]));
      const k = drawIndex(weights, seed);
      best = tied[k];
      c.trace.sampled = { among: tied.length, weights, seed, chosen: best.i };
    }
    const drawn = tied.length > 1 ? `; drawn from ${tied.length} tied drafts in proportion to how likely each is yours` : '';
    const range = readings[best.i] ? `, ${readings[best.i].inBand} of ${readings[best.i].measured} measured features in your range` : '';
    return { index: best.i, why: `${c.taste?.acts ? `${best.taste} taste rule(s) read as missed, ` : ''}${best.req} REQUIRED rule(s) broken, ${best.tells} machine-writing move(s), ${best.all} rule(s) of any weight${range}${c.signals.length && !readings.length ? `, ${best.signal ?? 'unknown distance'} from your signals` : ''}${best.style ? `, style margin ${best.style}` : ''} — ${drawn ? `one of ${drafts.length}${drawn}` : `the best of ${drafts.length}`}` };
  } };
}

/** Deterministic operator applications tried per output when the loop runs: free, so bounded only to bound time. */
const OPERATOR_TRIES = 24;

/** What the inner loop saw, gathered during the run and written with the record. */
interface FidelityTrace { structure?: NonNullable<FidelityRecord['structure']>; sampled?: NonNullable<FidelityRecord['sampled']>; shape?: NonNullable<FidelityRecord['shape']>; voice?: { bank: string; paragraphs: readonly VoiceParagraph[]; note?: string }; drafts: FidelityReading[]; edits: (Application | { target: string; kept: boolean; why: string })[]; variants: { index: number; temperature: number | null; retrieved: number[] }[]; plan?: SectionPlan }

/**
 * THE SECOND ACTUATOR, AFTER THE COUNTED CHECKS (core/fidelity/structural.ts). The repaired draft is
 * redrafted for form against the worst band still outside the author's range, at most `editBudget` times.
 * A redraft is held to the same terms as a span repair (core/loop/repair.ts, `regressions`): no rule of the
 * standard broken that was not, none broken in more places, no claim flagged that was not. And the report
 * that ships is counted again on the text that ships.
 *
 * Not run when the claim reader has degraded (a redraft would be checked for invented claims by the weaker
 * pattern check only), nor when the taste reader holds VETO (its readings, recorded and calibrated on, would
 * describe a text that is no longer the output, and a redraft could undo what its own repair fixed).
 */
/** What a refine step delivers: the text, its repair record, and the report counted on that very text. */
interface Delivered { readonly output: string; readonly repair: RepairRecord | null; readonly report: VerifyReport }

/**
 * ONE REFINEMENT OF A DRAFT, on the run's one step ledger (core/loop/controller.ts, rule B). Every wrapper the repair
 * chain applies (`withRedraft`, `withEdits`, `withVoice`, `withCoverage`) takes the ledger it is handed and hands the same
 * one down; only the run (`withShape`, once per run or shape round) makes one. A piece written again inside the chain is
 * refined on the same ledger, so the cap, the budget and the record are the run's.
 */
export type Refine = (draft: string, ledger: StepLedger) => Promise<Delivered>;

/**
 * What one graded redraft may spend, and what the bounds are raised by for each: one draft call at the cap's price of a
 * draft, and the two rewrite passes the loop may run on that draft (core/loop/run-repair.ts, `maxPasses`) at theirs.
 */
export const GRADED_DRAFT_CALLS = 1 + 2;
export const GRADED_DRAFT_USD = 0.3 + 2 * 0.05;

/**
 * EVERYTHING `--graded` DID ON A RUN, gathered across the steps that did it: the note lines sent (`withRedraft`,
 * `withShape`), the drafts written for graded misses alone, every rewrite the flag's passes tried (summed over each
 * text the loop refined), each feature's value on the first draft, and what the bounds were raised by. Written onto
 * the delivered record once, at the end (`withGradedRecord`), with the calls and dollars the ledger charged to the flag.
 */
export interface GradedTrace { notes: string[]; redrafts: number; edits: { accepted: number; rejected: number; reasons: string[] };
  first: GradedRecord['values'] | null; readonly allowance: { readonly calls: number; readonly usd: number };
  /** the displacement guard's count on the first draft, and every refusal it made across the run's rewrites and redrafts */
  displacedBefore: number | null; displaced: string[] }

/**
 * Which features a run STEERED and which way they went, from the record: "parenthetical asides fewer (17.2 → 4.3 per
 * 1,000 words)". Only steering is said here: a feature an enforced rule of the owner's holds (`enforced`) is the owner's
 * rule, reported with the rules, never as "steered toward your range". The way is the one the value was observed to
 * move, never the one it was aimed.
 */
export function steeredLine(g: GradedRecord, enforced: ReadonlySet<string> = new Set()): string {
  // A feature that did not move was aimed at, not steered: it is not said as moved ("higher (0.392 → 0.392)").
  // What a draft written again moved is steering as much as a rewrite's: every feature observed nearer its range is said.
  const ids = [...new Set([...g.steered, ...nearerRange(g)])];
  return ids.filter((id) => !enforced.has(id) && (!g.values[id] || g.values[id].before !== g.values[id].after)).map((id) => {
    const f = featureOf(id); const x = g.values[id];
    if (!f || !x) return id;
    const way = x.before !== null && x.after !== null ? (x.after < x.before ? (f.unit === 'value' ? 'lower' : 'fewer') : (f.unit === 'value' ? 'higher' : 'more')) : 'toward your range';
    const unit = f.unit === 'per1000' ? ' per 1,000 words' : '';
    const fmt = (v: number | null): string => (v === null ? '?' : f.unit === 'share' ? `${Math.round(v * 100)}%` : `${v}`);
    return `${f.label} ${way} (${fmt(x.before)} → ${fmt(x.after)}${unit}${x.source === 'profile' ? ', from your pieces' : ''})`;
  }).join('; ');
}

/** The features whose value was observed nearer its range on the delivered text than on the first draft. */
export const nearerRange = (g: GradedRecord): string[] => Object.entries(g.values).filter(([, x]) => {
  if (x.before === null || x.after === null) return false;
  const off = (v: number): number => (x.lo !== null && v < x.lo ? x.lo - v : x.hi !== null && v > x.hi ? v - x.hi : 0);
  return off(x.after) < off(x.before);
}).map(([id]) => id).sort();

/** The features an enforced rule of the standard holds: the owner's rules, never said as steering. */
export const enforcedFeatures = (std: Standard | null): Set<string> => {
  if (!std) return new Set();
  const on = new Set(planFor(std).rules.filter((p) => p.enforced).map((p) => p.id));
  return new Set(std.requirements.filter((q) => on.has(q.requirementId) && q.measurement?.observer === 'FEATURE')
    .map((q) => (q.measurement?.params.feature as readonly string[] | undefined)?.[0]).filter((f): f is string => typeof f === 'string'));
};

/** Every text the loop refines adds its graded rewrites to the trace; the first keeps its values as the run's "before". */
function trackGraded(refine: Refine, t: GradedTrace | null): Refine {
  if (!t) return refine;
  return async (draft: string, ledger: StepLedger): Promise<Delivered> => {
    const d = await refine(draft, ledger);
    const g = d.repair?.graded;
    if (g) {
      t.edits.accepted += g.edits.accepted; t.edits.rejected += g.edits.rejected; t.edits.reasons.push(...g.edits.reasons); t.first ??= g.values;
      if (g.displacement) { t.displacedBefore ??= g.displacement.before; t.displaced.push(...g.displacement.refusedFor); }
    }
    return d;
  };
}

/** The delivered record's `graded`, completed from the trace and the ledger: what the whole run did on the flag's account. */
function withGradedRecord(refine: (draft: string) => Promise<Delivered>, t: GradedTrace | null, ledgerBefore: ReturnType<typeof processSpendByPurpose>) {
  if (!t) return refine;
  return async (draft: string): Promise<Delivered> => {
    const d = await refine(draft);
    // Nothing graded on this skill (no FEATURE rule, no profile signal) and nothing done for one: the record is as it was.
    if (!d.repair?.graded && !t.redrafts && !t.notes.length) return d;
    const line = spendBetween(ledgerBefore, processSpendByPurpose()).find((l) => l.purpose === 'graded');
    const base: RepairRecord = d.repair ?? { passes: 0, violatedBefore: [], violatedAfter: brokenIn(d.report), originalOutputHash: sha(d.output), why: 'every REQUIRED measured rule holds' };
    const g: GradedRecord = base.graded ?? { features: [], targeted: 0, repaired: 0, steered: [], redrafts: 0, notes: [], values: {}, edits: { accepted: 0, rejected: 0, reasons: [] }, calls: 0, costUsd: 0 };
    const values = Object.fromEntries(Object.entries(g.values).map(([f, x]) => [f, { ...x, before: t.first?.[f]?.before ?? x.before }]));
    const edits: RepairEdits = { accepted: t.edits.accepted, rejected: t.edits.rejected, reasons: [...new Set(t.edits.reasons)] };
    const displaced = g.displacement ? { displacement: { before: t.displacedBefore ?? g.displacement.before, after: g.displacement.after, refusedFor: [...new Set(t.displaced)] } } : {};
    return { ...d, repair: { ...base, graded: { ...g, redrafts: t.redrafts, notes: [...t.notes], values, edits, calls: line?.calls ?? 0, costUsd: line?.usd ?? 0, allowance: t.allowance, ...displaced } } };
  };
}

export function withEdits(refine: Refine,
  e: { client: InferenceClient; budget: Budget; name: string; std: Standard; checks: Checks; profile: FidelityProfile; editBudget: number; trace: FidelityTrace; taste: TasteSession | null } | null): Refine {
  if (!e) return refine;
  const paramsOf = ruleParamsOf(e.std);
  return async (draft: string, ledger: StepLedger) => {
    const r = await refine(draft, ledger);
    const reader = e.checks.claimSensor;
    if (e.taste?.acts) { e.trace.edits.push({ target: '-', kept: false, why: 'not tried: the taste reader holds VETO on this skill, and an edit would change the text it read' }); return r; }
    if (reader?.degraded) { e.trace.edits.push({ target: '-', kept: false, why: 'not tried: the claim reader could not run, so a redraft could not be checked for invented claims' }); return r; }
    // A profile built before the operators has no effect matrix: nothing tells an operator which way it moves.
    if (!e.profile.effects) e.trace.edits.push({ target: '-', kept: false, why: 'no operators: this skill\'s profile predates them; rebuild the skill to measure their effects' });
    const reading = readFidelity(r.output, e.profile);
    // Nothing outside the author's range: nothing to steer, and no step.
    if (!reading.outside.length) return r;
    const breaksNothing = async (before: string, after: string): Promise<boolean> => {
      const b = await checkDraftAsync(e.name, e.std, before, e.checks);
      const a = await checkDraftAsync(e.name, e.std, after, e.checks);
      if (reader?.degraded) return false;
      return editKeepsStandard(b, a, { from: before, to: after, std: e.std });
    };
    // Deterministic operators are free and tried first, up to OPERATOR_TRIES; the edit budget is the number of
    // one-sentence model rewrites for over-articulation.
    // Operator candidates are screened by the deterministic checks (no claim reader); the final text is read in full below.
    const screen = (before: string, after: string): Promise<boolean> => {
      const offline = { ...e.checks, claimSensor: undefined };
      return Promise.resolve(editKeepsStandard(checkDraft(e.name, e.std, before, offline), checkDraft(e.name, e.std, after, offline), { from: before, to: after, std: e.std }));
    };
    const targets = reading.outside.map((o) => o.id);
    const distance = (x: ReturnType<typeof readFidelity>, id: string): number => x.outside.find((o) => o.id === id)?.distance ?? 0;
    // THE STRUCTURAL EDITS ARE ONE STEP ON THE RUN'S LEDGER (core/loop/repair.ts, `applyStep`): taken only while the step
    // limit and the budget hold it, and the steered text, read in full, kept only on the one acceptance rule and on the
    // terms every edit has (nothing worse, no claim flagged that was not).
    const before = { text: r.output, report: await checkDraftAsync(e.name, e.std, r.output, e.checks) };
    type Steered = Proposed & { readonly kept: number; readonly reading: ReturnType<typeof readFidelity> };
    let sentenceCalls = 0;
    const s = await applyStep<Steered>(ledger, { action: 'steer', targets, why: `${targets.length} feature(s) outside your range: moved toward it by the operators and up to ${e.editBudget} sentence rewrite(s)`,
      expectedGain: Math.round(reading.outside.reduce((n, o) => n + Math.min(o.distance, DEFAULT_EFFECT.operators), 0) * 1000) / 1000, expectedCostUsd: e.editBudget * 0.02 }, before, async () => {
      const edited = await steerTowardRange(e.client, e.budget, r.output, e.profile, { operators: OPERATOR_TRIES, sentences: e.editBudget }, breaksNothing, screen);
      e.trace.edits.push(...edited.applications);
      sentenceCalls = edited.applications.filter((x) => x.actuator === 'sentence-rewrite').length;
      if (edited.text === r.output) return { unchanged: `no edit moved a feature without breaking something${sentenceCalls ? ` (${sentenceCalls} sentence rewrite call(s))` : ''}` };
      return { text: edited.text, report: await checkDraftAsync(e.name, e.std, edited.text, e.checks), kept: edited.applications.filter((x) => x.kept).length, reading: edited.reading };
    }, { paramsOf, purposes: ['steering'],
      // THE REPORT IS THE DELIVERED TEXT'S, as after every rewrite: recounted on the edited text, with the full checks (the
      // claim reader included). If that full read finds anything worse than before the steering, the steering is undone:
      // the operators were screened by the deterministic checks only.
      also: (x) => (!editKeepsStandard(before.report, x.report, { from: r.output, to: x.text, std: e.std }) || reader?.degraded ? 'the steered text, read in full, was worse than before it' : null),
      movement: (x, kept) => (kept ? targets.reduce((n, id) => n + distance(reading, id) - distance(x.reading, id), 0) : 0),
      // one step that may make up to `editBudget` sentence calls says how many it made
      note: (x, kept, why) => [kept ? `${x.kept} edit(s) kept` : why ?? '', sentenceCalls ? `${sentenceCalls} sentence rewrite call(s)` : ''].filter(Boolean).join('; ') || undefined });
    if (s.kind === 'refused') { e.trace.edits.push({ target: '-', kept: false, why: `not tried: ${s.why}` }); return r; }
    if (s.kind === 'failed') { e.trace.edits.push({ target: '-', kept: false, why: `the structural edit could not run (${s.why})` }); return r; }
    if (s.kind !== 'judged') return r;
    if (!s.kept) { e.trace.edits.push({ target: '-', kept: false, why: 'the steered text, read in full, was worse than before it; the text before steering was delivered' }); return r; }
    const final = s.after.report;
    const stillListed = (r.repair?.claimsToCheck ?? []).filter((c) => s.after.text.includes(c.slice(0, 60)));
    const toCheck = [...new Set([...stillListed, ...listedClaims(final)])];
    // The draft the model wrote is kept in the record whether or not a rule was repaired, so a comparison of
    // drafts (core/fidelity/experience.ts) reads the text the reading was taken on.
    const base = r.repair ?? { passes: 0, violatedBefore: [], violatedAfter: [], originalOutputHash: sha(draft), draft, why: 'every REQUIRED measured rule holds' };
    const { claimsToCheck: _old, ...rest } = base;
    return { output: s.after.text, report: final, repair: { ...rest, violatedAfter: brokenIn(final),
      ...(toCheck.length ? { claimsToCheck: toCheck } : {}),
      why: `${base.why}; ${s.after.kept} structural edit(s) toward your range` } };
  };
}

/**
 * THE VOICE PASS, LAST (core/voice/pass.ts). After the counted checks and any steering, each prose paragraph is
 * rewritten in the author's voice from the skill's pair bank, gated alone (facts, strength, length, copying),
 * and the assembled text is read again in full: if anything in the standard got worse, or a claim is flagged
 * that was not, the whole pass is undone and the text before it is delivered. Not run where an edit is not
 * (the taste reader holds VETO, or the claim reader could not run).
 */
export function withVoice(refine: Refine,
  v: { client: InferenceClient; budget: Budget; name: string; std: Standard; checks: Checks; bank: PairBank; copied: ReturnType<typeof overlapIndex> | null; trace: FidelityTrace; taste: TasteSession | null; reader?: InferenceClient | null; gate?: 'lists' | 'reader' } | null): Refine {
  if (!v) return refine;
  const paramsOf = ruleParamsOf(v.std);
  return async (draft: string, ledger: StepLedger) => {
    const r = await refine(draft, ledger);
    const notRun = (note: string): Delivered => { v.trace.voice = { bank: v.bank.hash, paragraphs: [], note }; return r; };
    if (v.taste?.acts) return notRun('not run: the taste reader holds VETO on this skill, and a rewrite would change the text it read');
    if (v.checks.claimSensor?.degraded) return notRun('not run: the claim reader could not run, so a rewrite could not be checked for invented claims');
    // THE VOICE PASS IS ONE STEP ON THE RUN'S LEDGER (core/loop/repair.ts, `applyStep`): taken only while the step limit and
    // the budget hold it, and the assembled text, read in full, kept only on the one acceptance rule and on the terms every
    // edit has (nothing worse, no claim flagged that was not).
    const before = { text: r.output, report: await checkDraftAsync(v.name, v.std, r.output, v.checks) };
    let paragraphs: Awaited<ReturnType<typeof voicePass>>['paragraphs'] = [];
    const s = await applyStep<Proposed>(ledger, { action: 'voice', targets: ['voice'], why: 'each prose paragraph rewritten in your voice from the pair bank, each gated alone',
      expectedGain: 0, expectedCostUsd: DEFAULT_COST.voice }, before, async () => {
      const passed = await voicePass(v.client, v.budget, r.output, v.bank, v.copied, v.reader ?? null, v.gate ?? 'lists');
      paragraphs = passed.paragraphs;
      v.trace.voice = { bank: v.bank.hash, paragraphs };
      if (passed.text === r.output) return { unchanged: 'no paragraph rewrite passed its gate' };
      return { text: passed.text, report: await checkDraftAsync(v.name, v.std, passed.text, v.checks) };
    }, { paramsOf, purposes: ['voice pass'],
      also: (x) => (!editKeepsStandard(before.report, x.report, { from: r.output, to: x.text, std: v.std }) || v.checks.claimSensor?.degraded ? 'the rewritten text, read in full, was worse than before it' : null),
      movement: (_x, kept) => (kept ? paragraphs.filter((p) => p.kept).length : 0) });
    if (s.kind === 'refused') return notRun(`not run: ${s.why}`);
    if (s.kind === 'failed') return notRun(`could not run (${s.why})`);
    if (s.kind !== 'judged') return r;
    if (!s.kept) {
      v.trace.voice = { bank: v.bank.hash, note: 'undone: the rewritten text, read in full, was worse than before it; the text before the voice pass was delivered',
        paragraphs: paragraphs.map((p) => (p.kept ? { ...p, kept: false, why: 'undone with the pass: the assembled text did not keep the standard' } : p)) };
      return r;
    }
    const final = s.after.report;
    const keptN = paragraphs.filter((p) => p.kept).length;
    const stillListed = (r.repair?.claimsToCheck ?? []).filter((c) => s.after.text.includes(c.slice(0, 60)));
    const toCheck = [...new Set([...stillListed, ...listedClaims(final)])];
    const base = r.repair ?? { passes: 0, violatedBefore: [], violatedAfter: [], originalOutputHash: sha(draft), draft, why: 'every REQUIRED measured rule holds' };
    const { claimsToCheck: _old, ...rest } = base;
    return { output: s.after.text, report: final, repair: { ...rest, violatedAfter: brokenIn(final),
      ...(toCheck.length ? { claimsToCheck: toCheck } : {}),
      why: `${base.why}; ${keptN} paragraph(s) rewritten in your voice` } };
  };
}

/**
 * ONE MORE DRAFT UNTIL THE SHAPE IS THE AUTHOR'S. The checked output is read for its typicality (one calibrated
 * number) and, when the profile has one, by the style detector (P(author)); while a target is unmet and rounds
 * remain, a fresh draft is written and put through the same checks and repair. The output kept breaks the fewest
 * REQUIRED rules, then reads most likely the author's, then is most typical: the rules always outrank the shape.
 * A round that fails costs that round, never the output already delivered.
 */
/** One shape round: its delivered text, its draft, its readings, and the trace it alone produced. */
interface ShapeRound { d: Delivered; draft: string; p: number; author: number | null; broken: number; edits: FidelityTrace['edits']; voice: FidelityTrace['voice']; taken: readonly TasteReading[] | null; notes: string[] }

export { STRICT_EXIT };

/**
 * GIVE WHAT WAS ASKED, ONCE MORE (strict delivery). The checked output is read against the request
 * (core/loop/context-judge.ts, `covers`): each thing the request explicitly asks for, and whether the reply gives
 * it. When a part is missing, one more draft is written with those parts named, put through the same checks, and
 * kept only if it breaks no more REQUIRED rules and leaves fewer parts out. The instruction never asks for
 * content the writer does not have: a part it cannot give, it must say so. A reader that cannot answer changes nothing.
 */
/**
 * WHAT A DRAFT DID NOT HOLD THAT NO SENTENCE REWRITE FIXES: a section or a table the method requires, a stated
 * length, a citation that is no line of the material, the length the author's own pieces run. Each is said in the
 * owner's words with what the check found, so that one more draft can be told all of them at once.
 */
export interface Unmet { readonly id: string; readonly statement: string; readonly detail: string; /** how far off, where that is a number: the less the better */ readonly off?: number;
  /** a miss of length, in words: what the writer is told to aim for, since told only the limit it lands just past it again */ readonly aim?: string;
  /** whose length was missed, where it is the request's and not the span of the author's pieces */ readonly of?: 'request';
  /** the miss is of the length of the whole piece (not of one section of it): what a trim can put right */ readonly whole?: true;
  /** which way and how far, in plain words ("about 120 words shorter", "about 4 fewer parenthetical asides per 1,000 words"), where the miss is a number */ readonly move?: string;
  /** a graded feature's miss (`--graded`) of a rule the standard does not enforce: what the author's pieces usually do, never what the work requires */ readonly graded?: true }
export const LENGTH_ID = 'length';
/** How many times a draft is written again: once, and once more for a length alone. */
const REDRAFTS = 2;
/** A draft that only runs long is cut up to this many times: each pass removes words from the last. */
const TRIMS = 3;

/**
 * WHAT TO AIM FOR, AFTER A MISS OF LENGTH. Told "at most 420 words" a writer came back at 469, and told "38 too
 * many" it cut 30. So the aim is set inside the limit by as much as the draft was outside it, and by a tenth of the
 * limit at most: a target the writer overshoots into the range, where the limit itself is one it overshoots out of.
 */
export function lengthAim(n: number, lo: number | null, hi: number | null): string | undefined {
  if (hi !== null && n > hi) return `aim for ${Math.max(hi - (n - hi), Math.round(hi * 0.9))} words or fewer`;
  if (lo !== null && n < lo) return `aim for ${Math.min(lo + (lo - n), Math.round(lo * 1.1))} words or more`;
  return undefined;
}

/** A miss of length, as the move that mends it: "about 51 words shorter". Undefined when nothing is off. */
const lengthMove = (off: number, long: boolean): string | undefined => (off > 0 ? `about ${off} words ${long ? 'shorter' : 'longer'}` : undefined);

/** The reader of what a draft left unmet for this skill and this run, or null when there is nothing of the kind to read. */
export function unmetReader(std: Standard, asked: StatedLength | null = null,
  /** the graded features: a miss of a FEATURE rule on one of them is written again for, PREFERRED or not */ graded?: CheckOptions['graded'],
  /** the profile whose far-out SIGNAL features are graded misses too (core/loop/graded.ts) */ profile?: FidelityProfile | null,
  /** the shape the request itself asks for, in its own words ("one line, please"), when it states one */ format: string | null = null):
  ((d: { output: string; report: VerifyReport }, handed?: readonly string[]) => Unmet[]) | null {
  // A missing section or table is not a sentence to rewrite (core/loop/repair.ts leaves such a rule alone); nor is a
  // citation that is no line of the material, since the right number is on the page the writer was given.
  // Which rules those are is the plan's to say (core/plan/execution-plan.ts): the ones a miss of is written again for.
  const must = new Map(planFor(std).rules.filter((p) => p.onMiss === 'REDRAFT').map((p) => [p.id, p.statement]));
  // A graded feature's rule: told with which way and how far (`featureMove`), and how far off in widths of its band.
  const gradedOf = gradedRules(std, graded, profile);
  const stated = new Map(planFor(std).rules.map((p) => [p.id, p.statement]));
  const params = new Map(std.requirements.flatMap((r) => (r.measurement ? [[r.requirementId, r.measurement] as const] : [])));
  // A LEARNED LENGTH BAND IS NO MISS. Outside the length the author's pieces run, a draft is not written again for it, in
  // either direction, whatever the kind of work: the request sets how much is needed.
  for (const id of [...gradedOf.keys()]) if (steeredShape(params.get(id))?.how === 'length') gradedOf.delete(id);
  const shape = format ? statedShape(format) : null;
  if (!must.size && !asked && !gradedOf.size && !shape) return null;
  // A length the method states in words is a miss of length too: how far, and what to aim for.
  const limits = new Map(std.requirements.flatMap((r) => (r.measurement?.observer === 'LENGTH' && ((r.measurement.params.unit as readonly string[] | undefined)?.[0] ?? 'words').toLowerCase() === 'words'
    ? [[r.requirementId, { lo: typeof r.measurement.params.min === 'number' ? r.measurement.params.min : null, hi: typeof r.measurement.params.max === 'number' ? r.measurement.params.max : null, whole: !r.measurement.params.in }] as const] : [])));
  const ruleMiss = (x: VerifyReport['checked'][number]): Unmet => {
    const base = { id: x.requirementId, statement: must.get(x.requirementId) ?? x.requirementId, detail: x.result.detail };
    const lim = limits.get(x.requirementId); const n = x.result.value;
    if (!lim || typeof n !== 'number') return base;
    const aim = lengthAim(n, lim.lo, lim.hi);
    const long = lim.hi !== null && n > lim.hi; const off = long ? n - lim.hi : lim.lo !== null && n < lim.lo ? lim.lo - n : 0;
    const move = lengthMove(off, long);
    return { ...base, off, ...(aim ? { aim } : {}), ...(lim.whole ? { whole: true as const } : {}), ...(move ? { move } : {}) };
  };
  const gradedMiss = (x: VerifyReport['checked'][number], signal?: Readonly<Record<string, unknown>>): Unmet => {
    const m = signal ? { params: signal } : params.get(x.requirementId); const e = x.result.error ?? 0;
    // A LEARNED LENGTH BAND (core/loop/shape-steer.ts) is told as a length is: how far, and what to aim for inside it.
    const sh = signal ? null : steeredShape(params.get(x.requirementId));
    if (sh?.how === 'length' && typeof x.result.value === 'number' && m) {
      const lo = typeof m.params.min === 'number' ? m.params.min : null; const hi = typeof m.params.max === 'number' ? m.params.max : null;
      const at = shapeLengthAim(x.result.value, lo, hi, sh.shape === 'characters' ? 'characters' : 'words');
      return { id: x.requirementId, statement: stated.get(x.requirementId) ?? x.statement, detail: x.result.detail, off: Math.abs(e),
        ...(at.aim ? { aim: at.aim } : {}), ...(at.move ? { move: at.move } : {}), ...(acts(x) ? {} : { graded: true as const }) };
    }
    const move = m && typeof x.result.value === 'number' ? featureMove(m.params, x.result.value) : null;
    // An enforced rule that is also graded is still the method's: only a rule the standard does not enforce is "usually".
    return { id: x.requirementId, statement: stated.get(x.requirementId) ?? x.statement, detail: move ? withoutAmount(x.result.detail) : x.result.detail, off: Math.abs(e), ...(move ? { move } : {}), ...(acts(x) ? {} : { graded: true as const }) };
  };
  /**
   * AN ENFORCED RULE HANDED TO A REDRAFT THAT NO SENTENCE CARRIES (a floor rate, "repeated openings at least 22.5 per
   * 1,000 words"): told in the owner's words with which way it is out and where this draft stands.
   */
  const handedMiss = (x: VerifyReport['checked'][number]): Unmet => {
    const m = params.get(x.requirementId);
    if (m?.observer === 'FEATURE') return gradedMiss(x);
    const v = x.result.value; const lo = typeof m?.params.minPer1000 === 'number' ? m.params.minPer1000 : null; const hi = typeof m?.params.maxPer1000 === 'number' ? m.params.maxPer1000 : null;
    const detail = typeof v !== 'number' ? x.result.detail : lo !== null && v < lo ? `your pieces use at least ${lo} per 1,000 words; this draft has ${v}`
      : hi !== null && v > hi ? `your pieces use at most ${hi} per 1,000 words; this draft has ${v}` : x.result.detail;
    const off = typeof v !== 'number' ? undefined : lo !== null && v < lo ? Math.round((lo - v) * 10) / 10 : hi !== null && v > hi ? Math.round((v - hi) * 10) / 10 : undefined;
    return { id: x.requirementId, statement: stated.get(x.requirementId) ?? x.statement, detail, ...(off !== undefined ? { off } : {}) };
  };
  return (d, handed = []) => {
    const named = (rs: Unmet[]): Unmet[] => {
      const have = new Set(rs.map((u) => recordTarget(u.id)));
      const more = d.report.checked.filter((x) => handed.includes(recordTarget(x.requirementId)) && !have.has(recordTarget(x.requirementId)) && x.result.verdict === 'VIOLATED' && acts(x)).map(handedMiss);
      return [...rs, ...more];
    };
    const rules = named([...d.report.checked.filter((x) => must.has(x.requirementId) && x.result.verdict === 'VIOLATED').map(ruleMiss),
      ...d.report.checked.filter((x) => gradedOf.has(x.requirementId) && !must.has(x.requirementId) && x.result.verdict === 'VIOLATED'
        // a learned shape band is told only past its ceiling (core/loop/shape-steer.ts, `steersMiss`)
        && (steeredShape(params.get(x.requirementId)) === null || steersMiss(params.get(x.requirementId), x.result.error, x.result.value))).map((x) => gradedMiss(x)),
      // the profile's far-out SIGNAL features, read on the text itself: they are no line of the recorded report
      ...(gradedOf.size ? signalChecks(d.output, profile, ruledFeatures(std)).filter((x) => x.result.verdict === 'VIOLATED' && gradedOf.has(x.requirementId)).map((x) => gradedMiss(x, x.params)) : [])]);
    // THE SHAPE THE REQUEST ASKS FOR, where code can read it: "one line" is one line, "one sentence" one sentence. It
    // reached the prompt and nothing after it: "one line, please" came back as a paragraph.
    const shapeMiss = shape ? shapeOff(d.output, shape) : null;
    if (shapeMiss) rules.push({ id: LENGTH_ID, whole: true as const, of: 'request' as const, statement: `Answer in the shape the request asks for: ${format ?? ''}`, detail: shapeMiss.detail, off: shapeMiss.off });
    if (asked) {
      const written = wordsWritten(d.output); const [lo, hi] = statedBounds(asked);
      if (againstStated(written, asked) === 'met') return rules;
      const aim = lengthAim(written, lo, hi); const long = hi !== null && written > hi; const off = Math.round(long ? written - hi : (lo ?? 0) - written);
      const move = lengthMove(off, long);
      return [...rules, { id: LENGTH_ID, whole: true as const, of: 'request' as const, statement: `Write it at the length the request asks for: ${asked.raw}`, detail: `${written} words, ${off} ${long ? 'too many' : 'too few'}`, off, ...(aim ? { aim } : {}), ...(move ? { move } : {}) }];
    }
    return rules;
  };
}

/**
 * A FEATURE check's detail without the amount it closes on ("…; about 25.5 to remove"): where the miss carries its move
 * (`featureMove`, "about 25.5 fewer parenthetical asides per 1,000 words"), the line says the move once.
 */
const withoutAmount = (detail: string): string => detail.replace(/;\s*(?:about\s+|under\s+)?[\d.]+(?:\s+points)?\s+to\s+(?:remove|add)\s*$/, '');

/** Each miss on its own line: the rule in the owner's words, what the check found, what to aim for, and which way and how far. */
const missLines = (unmet: readonly Unmet[]): string => unmet.map((u) => `- ${u.statement} (${u.detail}${u.aim ? `; ${u.aim}` : ''}${u.move ? `; ${u.move}` : ''})`).join('\n');
/** The note lines for the graded misses alone (`--graded`): what the record keeps of a note, since these are what the flag sent. */
export const gradedLines = (unmet: readonly Unmet[]): string[] => unmet.filter((u) => u.graded).map((u) => missLines([u]));

/**
 * THE MISSES, IN TWO BLOCKS: what the work requires, and, under `--graded`, what the author's pieces usually do. A
 * graded feature's rule is not required, and a note that said "requires" of it told the writer the method said so.
 * Each block opens with its own line, so a graded miss is never read as an enforced one.
 */
const missBlocks = (unmet: readonly Unmet[], whatDraft: string): string => {
  const required = unmet.filter((u) => !u.graded); const usual = unmet.filter((u) => u.graded);
  return (required.length ? `${whatDraft} did not hold what this work requires:\n${missLines(required)}\n` : '')
    + (usual.length ? `${whatDraft} did not do what your pieces usually do (each line says which way and about how far):\n${missLines(usual)}\n` : '');
};

/** What the writer is told before the one more draft: everything unmet, and the draft it is to keep what it can of. */
export function redraftNote(unmet: readonly Unmet[], draft: string): string {
  // THE HAND-OFF CONTRACT (core/loop/controller.ts, rule C): a draft is never written again with nothing named to write it for.
  if (!unmet.length) throw new Error('a redraft is never sent with an empty list of targets');
  return missBlocks(unmet, 'An earlier draft')
    + 'Write the whole piece again so that each of them holds. Keep what the earlier draft says wherever it can stay. Where a length is given to aim for, cut or add until you are there, and count before you finish. '
    + 'Fill them only from the request and the material you were given. Where you were not given what one needs, make the point with what you were given (the reasoning, the mechanism, your view) and speak only to the reader. Never invent a figure, a source or a result to fill a table or a section.\n\n'
    + `The earlier draft:\n<earlier-draft>\n${draft.trim()}\n</earlier-draft>`;
}

/**
 * EVERYTHING A DELIVERED ROUND LEFT UNMET, for the round after it: what `unmetReader` reads (a part the work must
 * contain, a length), and every other REQUIRED rule the report finds broken, each with its check's detail and, where the
 * rule holds a value to a band, which way and how far (`ObserverResult.error`, `featureMove`). A shape round used to
 * start from nothing; told this, it starts from what the last round missed. The graded misses (`--graded`) obey the
 * controller's rules (core/loop/controller.ts): only one over SETTLED_ERROR band widths is told, the furthest first,
 * at most TARGETS_PER_STEP of them; every rule the work requires is told.
 */
export function roundMisses(std: Standard, d: { output: string; report: VerifyReport }, graded?: CheckOptions['graded'], profile?: FidelityProfile | null): Unmet[] {
  const named = unmetReader(std, null, graded, profile)?.(d) ?? [];
  const have = new Set(named.map((u) => u.id));
  const stated = new Map(planFor(std).rules.map((p) => [p.id, p.statement]));
  const params = new Map(std.requirements.flatMap((r) => (r.measurement ? [[r.requirementId, r.measurement] as const] : [])));
  const rest = d.report.checked.filter((x) => acts(x) && x.result.verdict === 'VIOLATED' && !have.has(x.requirementId)).map((x): Unmet => {
    const base: Unmet = { id: x.requirementId, statement: stated.get(x.requirementId) ?? x.statement, detail: x.result.detail };
    const e = x.result.error; const m = params.get(x.requirementId);
    if (e === undefined || e === 0) return base;
    const move = m?.observer === 'FEATURE' && typeof x.result.value === 'number' ? featureMove(m.params, x.result.value) : null;
    return { ...base, ...(move ? { detail: withoutAmount(base.detail), move } : {}), off: Math.abs(e) };
  });
  const habits = [...named, ...rest].filter((u) => u.graded && (u.off ?? 0) > SETTLED_ERROR)
    .sort((a, b) => (b.off ?? 0) - (a.off ?? 0) || a.id.localeCompare(b.id)).slice(0, TARGETS_PER_STEP);
  return [...[...named, ...rest].filter((u) => !u.graded), ...habits];
}

/**
 * What a later shape round is told: the misses of the best round so far, each with which way and how far, and no
 * earlier draft to keep to (a round is written for a different shape, not as a correction). Empty when nothing was missed.
 */
export function shapeNote(unmet: readonly Unmet[]): string {
  if (!unmet.length) return '';
  return missBlocks(unmet, 'An earlier draft of this piece')
    + 'Write the piece so that each of them holds. Where a direction and an amount are given, move by about that much. '
    + 'Fill them only from the request and the material you were given; where you were not given what one needs, make the point with what you were given and speak only to the reader. Never invent a figure, a source or a result.';
}

/** Is everything a draft still misses that it runs too long? Then it is trimmed, not written again. */
/** Is everything unmet the length (or shape) the request itself asks for? */
const requestLengthOnly = (unmet: readonly Unmet[]): boolean => unmet.length > 0 && unmet.every((u) => u.id === LENGTH_ID && u.of === 'request');
const onlyTooLong = (unmet: readonly Unmet[]): boolean => unmet.length > 0 && unmet.every((u) => u.whole && u.aim?.endsWith('or fewer'));

/**
 * A DRAFT THAT HOLDS EVERYTHING AND RUNS LONG IS CUT, NOT REWRITTEN. Asked to write the piece again at the right
 * length, a writer changes what was right and lands a few words past the limit once more (469, then 439, then 422
 * against 420). Asked to remove words from the piece it is shown, with the number to remove and what to leave
 * alone, it has one thing to do. The number is the miss plus the margin `lengthAim` sets inside the limit.
 */
export function trimNote(unmet: readonly Unmet[], draft: string): string {
  // Where two limits are both passed, the one missed by most decides: inside it, the piece is inside the other.
  const worst = [...unmet].sort((a, b) => (b.off ?? 0) - (a.off ?? 0))[0]; const over = worst.off ?? 0; const to = /aim for (\d[\d,]*) words or fewer/.exec(worst.aim ?? '')?.[1];
  return `The draft below holds what this work requires and runs too long: ${unmet.map((u) => u.detail).join('; ')}.\n`
    + `Return the same piece with words removed${to ? ` until it runs ${to} words or fewer (at least ${over} fewer than now)` : ` (at least ${over})`}. `
    + 'Cut what adds least: a restated point, a qualifier, a clause that repeats its sentence. Keep every heading, section, table, list item, name, figure and citation exactly as it is, in the same order. '
    + 'Add nothing and reword nothing you do not have to. Count the words before you finish.\n\n'
    + `The draft:\n<earlier-draft>\n${draft.trim()}\n</earlier-draft>`;
}

/** Where a cut is to stop: the word count a too-long miss aims for, or the limit itself. */
export const cutTarget = (unmet: readonly Unmet[], now: number): number => {
  const worst = [...unmet].sort((a, b) => (b.off ?? 0) - (a.off ?? 0))[0];
  const to = /aim for (\d[\d,]*) words or fewer/.exec(worst.aim ?? '')?.[1];
  return to ? Number(to.replace(/,/g, '')) : now - (worst.off ?? 0);
};

/**
 * WHAT TO DELETE, NAMED BY THE WRITER AND REMOVED BY CODE. Asked to return the whole piece shorter, a writer kept
 * nearly every word: three passes took a teardown from 1,169 to 1,149 words against an ask of 269. Asked instead to
 * name the sentences that can go, copied from the draft, it named enough every time, at a tenth of the cost, and
 * code removes exactly those, so nothing else in the piece can change.
 */
export function cutNote(unmet: readonly Unmet[], draft: string): string {
  const worst = [...unmet].sort((a, b) => (b.off ?? 0) - (a.off ?? 0))[0]; const over = worst.off ?? 0;
  const to = /aim for (\d[\d,]*) words or fewer/.exec(worst.aim ?? '')?.[1];
  const n = wordsWritten(draft); const cut = to ? Math.max(over, n - Number(to.replace(/,/g, ''))) : over;
  return `The draft below holds what this work requires and runs too long: ${unmet.map((u) => u.detail).join('; ')}.\n`
    + `Choose what to delete so that at least ${cut} words go. Pick whole sentences, or clauses that can go without the sentence around them breaking: a restated point, a qualifier, an aside, a sentence that repeats its paragraph. `
    + 'Never pick a heading, a table row, anything in a list, a name, a figure or a citation; never the first sentence of a paragraph; never a sentence that another sentence points to, counts or continues ("the test above", "the second reason", a list it introduces); never a clause the author\'s own pieces carry word for word (a standard clause, a list the pieces always give). '
    + 'Answer with one deletion per line, each copied exactly from the draft, character for character, and nothing else.\n\n'
    + `The draft:\n<earlier-draft>\n${draft.trim()}\n</earlier-draft>`;
}

/** The longest deletion taken from what the writer names: a sentence, never a passage. */
const CUT_MAX_WORDS = 80;
const LIST_MARK = /^\s*(?:[-*+•]|\d+[.)])\s+/;
/** What may stand before a sentence on its line: nothing, a quotation mark, a list marker, or the end of the sentence before. */
const SENTENCE_OPENS = /(?:^\s*(?:>\s*)?(?:(?:[-*+•]|\d+[.)])\s+)?|[.!?]["”’')]?\s+)$/;
const SENTENCE_ENDS = /[.!?]["”’')]?$/;
/** A figure spelled out is still a figure ("twelve times the price"): "one" alone is how prose counts nothing. */
const NUMBER_WORD = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|dozens?|half|quarter|percent|first|second|third|fourth|fifth|once|twice|thrice)\b/i;
/** A period after one of these ends no sentence: "Dr. Smith". */
const ABBREVIATION = /\b(?:dr|mr|mrs|ms|prof|st|sr|jr|vs|etc|inc|ltd|co|no|fig|approx|e\.g|i\.e)\.\s+$/i;
/** A sentence that opens this way leans on the one before it. */
const LEANS_BACK = /^[>*_"“(\s]*(?:this|that|these|those|such|both|neither|either|but|so|yet|and|or|it|its|they|their|them|he|she|his|her|him|here|hence|thus|therefore|which|then|instead|still|also|another|second|third|finally|lastly)\b/i;
/** Does the sentence at `start` + `before` open its paragraph: first on its line, after a blank line, a heading or the start? */
function opensParagraph(text: string, start: number, before: string): boolean {
  if (!/^\s*(?:>\s*)?$/.test(before)) return false;
  const prev = text.slice(0, Math.max(0, start - 1)).split('\n').pop() ?? '';
  return start === 0 || /^\s*(?:>\s*)?\r?$/.test(prev) || /^\s*#/.test(prev);
}
/** Is every emphasis, code span, bracket and quotation that opens in `t` also closed in it? */
const balanced = (t: string): boolean => {
  const n = (re: RegExp, x: string): number => (x.match(re) ?? []).length;
  const single = t.replace(/\*\*/g, '');
  return n(/\*\*/g, t) % 2 === 0 && n(/\*/g, single) % 2 === 0 && n(/`/g, t) % 2 === 0 && n(/"/g, t) % 2 === 0
    && n(/\[/g, t) === n(/\]/g, t) && n(/\(/g, t) === n(/\)/g, t) && n(/“/g, t) === n(/”/g, t);
};

/**
 * The draft with what the writer named removed, in the order named, until it is at `target` words or fewer. Only a
 * whole sentence is taken, and only where it stands once in the draft as written, on one line, holds no figure (in
 * digits or in words), sits in no heading or table row, is not a whole list item, and leaves every emphasis, code
 * span, link, bracket and quotation around it as balanced as it found them. Everything else is left as it was.
 */
export function applyCuts(draft: string, picks: readonly string[], target: number, count: (text: string) => number = wordsWritten,
  /** the author's standard wording (core/observers/overlap.ts): a sentence carrying any of these six-word runs is the house's, and never cut */
  protect: readonly string[] = []): { text: string; applied: string[] } {
  let text = draft; const applied: string[] = [];
  const protectedGrams = new Set(protect);
  const carriesHouseWording = (sentence: string): boolean => {
    if (!protectedGrams.size) return false;
    const w = overlapWords(sentence);
    for (let i = 0; i + 6 <= w.length; i++) if (protectedGrams.has(w.slice(i, i + 6).join(' '))) return true;
    return false;
  };
  for (const raw of picks) {
    if (count(text) <= target) break;
    const p = raw.trim().replace(LIST_MARK, '').replace(/^["“'‘](.*)["”'’]$/s, '$1').trim();
    // THE HOUSE'S OWN CLAUSE IS NOT WHAT ADDS LEAST. The cutter, shown the draft alone, named the "includes, without
    // limitation" list that every one of the author's contracts carries; the pieces say what the author keeps.
    if (carriesHouseWording(p)) continue;
    if (p.length < 12 || /[\r\n]/.test(p) || /\d/.test(p) || NUMBER_WORD.test(p) || wordsWritten(p) > CUT_MAX_WORDS || !SENTENCE_ENDS.test(p) || !balanced(p) || !/^[\p{Lu}"“'‘(*_]/u.test(p)) continue;
    const at = text.indexOf(p); if (at < 0 || text.lastIndexOf(p) !== at) continue;
    const start = text.lastIndexOf('\n', at) + 1; const nl = text.indexOf('\n', at); const end = nl === -1 ? text.length : nl;
    const line = text.slice(start, end); const before = text.slice(start, at); const after = text.slice(at + p.length, end);
    if (/^\s*(?:#|\|)/.test(line) || (line.match(/\|/g) ?? []).length >= 2) continue;
    if (LIST_MARK.test(line) && line.replace(LIST_MARK, '').trim() === p) continue;
    if (!SENTENCE_OPENS.test(before) || ABBREVIATION.test(before) || !/^(?:\s|$)/.test(after) || !balanced(before)) continue;
    // nothing inside a fenced or indented block of code
    if ((text.slice(0, at).match(/^\s*```/gm) ?? []).length % 2 === 1 || /^(?: {4}|\t)/.test(line)) continue;
    // What carries the text is kept: a list's items, a paragraph's first sentence, and a sentence the next one leans on
    // ("That test is the experiment.", "But the buyer stands elsewhere."). Cut, each left the text pointing at nothing.
    if (LIST_MARK.test(line) || opensParagraph(text, start, before)) continue;
    // the next sentence: on this line, or the first line with words after it (across a blank line: a paragraph that
    // opens "This means…" leans on the one before it)
    const nextLine = nl === -1 ? '' : (text.slice(nl + 1).split('\n').find((l) => l.trim() !== '') ?? '');
    const next = after.trim() || (nextLine.trim() && !/^\s*(?:#|\||[-*+•]\s|\d+[.)]\s)/.test(nextLine) ? nextLine.trim() : '');
    if (LEANS_BACK.test(next)) continue;
    let from = at; let to = at + p.length;
    if (text[to] === ' ') to += 1; else if (text[from - 1] === ' ') from -= 1;
    text = text.slice(0, from) + text.slice(to);
    // a line the cut emptied (nothing left but a quotation or list marker) goes, with its line break
    const s2 = text.lastIndexOf('\n', from - 1) + 1; const n2 = text.indexOf('\n', from); const left = text.slice(s2, n2 === -1 ? text.length : n2);
    if (/^\s*(?:>\s*)?(?:(?:[-*+•]|\d+[.)])\s*)?\r?$/.test(left)) text = text.slice(0, s2) + (n2 === -1 ? '' : text.slice(n2 + 1));
    applied.push(p);
  }
  return { text: applied.length ? text.replace(/\n{3,}/g, '\n\n') : draft, applied };
}

/**
 * Is `after` nearer to holding everything than `before`? Rules first: fewer of them unmet, never more. A length is
 * the tie-break between drafts that leave the same number of rules unmet: a draft at the right length that drops a
 * section the method requires is not nearer, and one that adds the section and runs a few words long is.
 */
export const nearer = (after: readonly Unmet[], before: readonly Unmet[]): boolean => {
  const rules = (xs: readonly Unmet[]): number => xs.filter((u) => u.id !== LENGTH_ID).length;
  const far = (xs: readonly Unmet[]): number => xs.reduce((n, u) => n + (u.off ?? 0), 0);
  return rules(after) < rules(before) || (rules(after) === rules(before) && far(after) < far(before));
};

/**
 * What the run says the one more draft did, in the owner's terms; a draft written again for its length alone says the two
 * lengths. A TRIM IS A CUT, said as one: the record calls it a trim, and "written again" would say a step that was not taken.
 */
function redraftOutcome(before: readonly Unmet[], after: readonly Unmet[], kept: boolean, named: (us: readonly Unmet[]) => string, whose: (us: readonly Unmet[]) => string, trimming = false): string {
  if (trimming) {
    const now = after.length ? (after.every((u) => u.id === LENGTH_ID) ? `it now runs ${after[0].detail}, nearer and still over` : `it is shorter and still over (${named(after)})`) : 'it now holds';
    return kept ? `Cut for length: the draft ran long (${named(before)}); ${now}.`
      : `The draft runs long (${named(before)}); the cut did not do better, so the draft before it is kept.`;
  }
  if (before.every((u) => u.id === LENGTH_ID)) {
    const now = after.find((u) => u.id === LENGTH_ID); const what = before[0].of === 'request' ? 'what the request asks for' : 'what your pieces span';
    const why = before[0].statement.startsWith('Answer in the shape') ? 'in the shape the request asks for' : 'for length';
    return kept ? `Written again ${why}: the first draft ran ${before[0].detail}, outside ${what}; ${now ? `it now runs ${now.detail}, nearer and still outside` : 'it is now inside it'}.`
      : `The draft runs ${before[0].detail}, outside ${what}; one more draft ${now && (now.off ?? 0) < (before[0].off ?? 0) ? `came nearer (${now.detail}) and still did not land inside it` : 'did not do better'}, so the first is kept.`;
  }
  // A graded miss is a feature off the author's range (too many asides as often as too few): missed, never "left out".
  const [now, past] = before.every((u) => u.graded) ? ['misses', 'missed'] : ['leaves out', 'left out'];
  return kept ? `Written again: the first draft ${past} ${before.length} thing(s) ${whose(before)} (${named(before)}); it now ${now} ${after.length}${after.length ? ` (${named(after)})` : ''}.`
    : `The draft ${now} ${before.length} thing(s) ${whose(before)} (${named(before)}); one more draft did not do better, so the first is kept.`;
}

/**
 * ONE MORE DRAFT, TOLD WHAT THE FIRST DID NOT HOLD (`unmetReader`). Written once (and once more where only a length is
 * still unmet), put through the same checks, and kept only on the one acceptance rule (core/loop/controller.ts, rule A):
 * no enforced rule newly broken or further from holding by its value, and, for a draft written for what the work
 * requires, at least one of those rules nearer holding. Every trim and draft written here is a step on the run's one
 * ledger (rule B), and a draft the controller handed over is told exactly the targets it was handed (rule C). It is told
 * never to fill a table or a section with what it was not given: a figure the material does not hold is the claim
 * check's either way.
 */
export function withRedraft(refine: Refine,
  c: { unmet: (d: Delivered, handed?: readonly string[]) => Unmet[]; redraft: (note: string, purpose?: SpendPurpose) => Promise<string>; notes: string[];
    /** the author's standard wording (core/observers/overlap.ts): a sentence carrying it is never cut for length */
    protect?: readonly string[];
    /** where the graded note lines sent and the drafts written for graded misses alone are counted */
    graded?: GradedTrace | null;
    /** the displacement guard (core/loop/graded.ts) on a draft written again: why it may not be kept, or nothing */
    displaced?: (before: string, after: string) => readonly string[];
    /**
     * THE NEXT SMALLER STEP, after a redraft the controller asked for did no better: the piece as it was before the
     * redraft refined again on the same ledger (the failed redraft and every step on it among its entries), so a carrier
     * rewrite or the operators are tried on the same targets instead of the draft being left as it was.
     */
    resume?: (text: string, ledger: StepLedger) => Promise<Delivered>;
    /** the deterministic checks on a text as written, before any step: what a draft written again moved is read on it */
    check?: (text: string) => VerifyReport;
    /**
     * What a draft has cost per call on this run's ledger: the price a trim or a draft written again is asked at. The cap
     * and the budget are the ledger's, handed in by the run (`withShape`); every trim and draft here is a step on it.
     */
    steps?: { usdPerCall?: () => number | undefined };
    /** which way a rule's rate is out (core/loop/repair.ts, `ruleParamsOf`): read by the one acceptance rule */
    paramsOf?: ParamsOf;
    /** which rules may refuse a draft written again (core/loop/run-repair.ts, `repairVetoes`): those that could hold the work */
    vetoes?: Vetoes;
    /** under `--until-typical`, the shape round being written: every line said here names it */
    round?: { readonly current: number | null } } | null) {
  if (!c) return refine;
  // Said in the owner's own words, with the id beside it: "x3" alone tells them nothing.
  // A SIGNAL feature has no id the owner knows: it is said by its statement alone (core/loop/graded.ts, `ownerWords`).
  const named = (us: readonly Unmet[]): string => us.map((u) => (u.id === LENGTH_ID ? `the length ${u.of === 'request' ? 'the request asks for' : 'your pieces run'} (the draft: ${u.detail})`
    : `${isSignal(u.id) ? '' : `${u.id}: `}"${u.statement.length > 70 ? `${u.statement.slice(0, 67)}...` : u.statement}"`)).join('; ');
  // A graded miss is never something the method requires: it is what the author's pieces usually do.
  // A length among them is the work's; a habit beside it is still only what the pieces usually do.
  const whose = (us: readonly Unmet[]): string => {
    const required = us.some((u) => u.id === LENGTH_ID) ? 'the work requires' : 'the method requires';
    const habits = us.some((u) => u.graded); const rules = us.some((u) => !u.graded);
    return habits && rules ? `${required} or your pieces usually do` : habits ? 'your pieces usually do' : required;
  };
  // A rule the owner requires, said in their words with its id: what no draft written again may undo.
  const ruleNamed = (r: VerifyReport, id: string): string => { const st = r.checked.find((x) => x.requirementId === id)?.statement ?? ''; return st ? `${id}: "${st.length > 70 ? `${st.slice(0, 67)}...` : st}"` : id; };
  // Under --until-typical every line names its round: two rounds each say "Written again…", and one line is not the other's.
  const inRound = (note: string): string => (c.round?.current !== null && c.round?.current !== undefined ? `Shape round ${c.round.current}: ${note}` : note);
  return async (draft: string, ledger: StepLedger) => {
    // THE RUN'S ONE LEDGER (rule B): handed in by the run (`withShape`, once per run or shape round), never made here.
    // A refinement that keeps no ledger of its own (a caller's own `refine`) has its record's steps entered when it returns.
    const onLedger = async (f: () => Promise<Delivered>): Promise<Delivered> => {
      const n = ledger.entries.length; const x = await f();
      if (ledger.entries.length === n) for (const e of x.repair?.controller?.decisions ?? []) ledger.add(e);
      return x;
    };
    /** the run's record: every step on the ledger, with the stop and whether the latest draft handed itself over */
    const recordOf = (stop: string, handedOver = false): ControllerRecord => controllerRecord(ledger.entries, stop, handedOver);
    const asLedger = (x: Delivered): Delivered => (x.repair?.controller ? withController(x, recordOf(x.repair.controller.stoppedBecause, x.repair.controller.handedToRedraft === true)) : x);
    /** the targets a draft's controller handed over, when it did */
    const handedIn = (x: Delivered): readonly string[] => redraftHandOff(x.repair?.controller)?.targets ?? [];
    // NO HAND-OFF WITHOUT A REDRAFT. Where the controller handed a draft over and no draft is written again after it (nothing
    // the reader can name, the allowance spent), the next smaller step follows on the same draft and the same ledger; with
    // nothing to take it, the record says the hand-off was not carried out.
    const settle = async (x: Delivered): Promise<Delivered> => {
      const ctl = x.repair?.controller;
      if (!askedForRedraft(ctl) || !ctl) return x;
      // The hand-off answered on the record: no draft was written for it, so the record cannot end on the request.
      const asked = redraftHandOff(ctl);
      ledger.add({ action: 'redraft', targets: asked?.targets ?? [], why: asked?.why ?? 'handed to a redraft', expectedGain: asked?.expectedGain ?? 0, expectedCostUsd: asked?.expectedCostUsd ?? 0,
        outcome: 'could not run', observed: { movement: 0, calls: 0, usd: 0, note: 'no draft was written again for it: nothing it could be told, or the redrafts allowed were used' } });
      if (c.resume) {
        const resume = c.resume;
        const d3 = await onLedger(() => resume(x.output, ledger));
        const first = x.repair;
        return withController(d3.repair && first ? { ...d3, repair: { ...d3.repair, draft: first.draft, originalOutputHash: first.originalOutputHash, violatedBefore: first.violatedBefore,
          passes: first.passes + d3.repair.passes } } : d3, recordOf(d3.repair?.controller?.stoppedBecause ?? ctl.stoppedBecause));
      }
      return withController(x, recordOf(`${ctl.stoppedBecause}; no draft could be written again`));
    };
    let d = asLedger(await onLedger(() => refine(draft, ledger)));
    let missing = c.unmet(d, handedIn(d));
    if (!missing.length) return settle(d);
    // What is recorded as broken before is rules, by their ids: the length is no rule of the standard, and counted
    // as one it was reported as a rule held "once the draft was corrected" and read as a recurrence.
    const ids = missing.filter((u) => u.id !== LENGTH_ID).map((u) => u.id);
    const say = (x: Delivered, note: string): Delivered => { const said = inRound(note); c.notes.push(said); return noted(x, said, ids); };
    // Written again once, and once more where everything still unmet is a length, which a writer nears by halves.
    // And where all that is left is that the whole piece runs long, it is cut, up to three times, counted apart.
    let redrafts = 0; let trims = 0;
    // A cut is first named by the writer and removed by code (`cutNote`, `applyCuts`); where nothing it names can be
    // removed, that pass changes nothing and the passes after it write the piece shorter (`trimNote`).
    let picking = true; let precut: string | null = null;
    // the count a cut stops on is the count of the rule it serves: the request's length counts every word, the
    // method's own limit and the span of the author's pieces count the words of the prose
    const countFor = (us: readonly Unmet[]): ((t: string) => number) => ([...us].sort((a, b) => (b.off ?? 0) - (a.off ?? 0))[0]?.of === 'request' ? wordsWritten : proseWords);
    // THE REQUEST'S LENGTH IS A RULE OF THE RUN: one draft written again toward its range, never a second (`lengthOnly`).
    const another = (): boolean => (onlyTooLong(missing) ? trims < TRIMS : redrafts < (requestLengthOnly(missing) ? 1 : REDRAFTS) && (redrafts === 0 || missing.every((u) => u.aim)));
    while (missing.length && another()) {
      // A DRAFT WRITTEN AGAIN FOR GRADED MISSES ALONE is the controller's call (core/loop/controller.ts): only where it
      // handed the draft over, a miss far enough out to pay for a whole draft. A nearer one is left as it is, or was
      // rewritten on its carriers.
      if (!onlyTooLong(missing) && missing.every((u) => u.graded) && d.repair?.controller && !askedForRedraft(d.repair.controller)) break;
      const asked = redraftHandOff(d.repair?.controller);
      // THE HAND-OFF CONTRACT (rule C): a draft the controller handed over is told exactly the targets it was handed, an
      // enforced rule no sentence carries among them, and nothing else. With none of them nameable, no draft is sent: the
      // hand-off is answered on the record (`settle`).
      // Matched by the target's key on both sides: a hand-off names a profile's signal by its check id (`signal·<feature>`),
      // and matched against the feature's name alone it found nothing, so no draft was ever written for a signal.
      const aimed = asked ? asked.targets.map((t) => missing.find((u) => recordTarget(u.id) === recordTarget(t))).filter((u): u is Unmet => u !== undefined) : missing;
      if (!aimed.length) break;
      const aimedIds = aimed.map((u) => recordTarget(u.id));
      const only = (us: readonly Unmet[]): Unmet[] => us.filter((u) => aimedIds.includes(recordTarget(u.id)));
      const trimming = onlyTooLong(aimed);
      // A DRAFT WRITTEN AGAIN FOR THE REQUEST'S LENGTH ALONE is kept only where it lands inside the range: nearer and still
      // outside is the request missed all the same.
      const lengthOnly = !trimming && requestLengthOnly(aimed);
      // ONE COUNTER FOR THE RUN. A trim or a draft written again is a step like the controller's own, taken through the one
      // step (`applyStep`): only while the step limit and the budget hold it, read off the ledger.
      const action = trimming ? 'trim' as const : 'redraft' as const;
      const priced = c.steps?.usdPerCall?.() ?? DEFAULT_COST[action];
      const forRules = aimed.filter((u) => !u.graded);
      const planned = { action, targets: aimedIds, why: trimming ? 'the piece runs long: cut to its length' : asked?.why ?? `written again with ${aimed.length} miss(es) named`,
        expectedGain: asked?.expectedGain ?? redraftGain(aimed), expectedCostUsd: asked?.expectedCostUsd ?? priced,
        // A draft written for what the work requires must move at least one of those targets nearer holding.
        forEnforced: forRules.map((u) => u.id) };
      const cutting = trimming && picking;
      let raw: Unmet[] | null = null; let cutApplied = true; let piece = '';
      // THE ONE STEP (core/loop/repair.ts, `applyStep`): gated, entered before it runs, judged by the one acceptance rule.
      interface Rewritten { readonly text: string; readonly report: VerifyReport; readonly d2: Delivered; readonly after: Unmet[]; readonly displaced: readonly string[]; readonly seen: readonly string[] }
      // THE OUTCOME NAMES THE TARGETS THE DRAFT WAS WRITTEN FOR, before and after, and no other miss.
      const outcomeOf = (x: Rewritten, kept: boolean, v: { readonly worse: readonly string[]; readonly invented: readonly string[]; readonly nearer: readonly string[] | null }): string => {
        const wasBroken = (id: string): boolean => d.report.checked.some((y) => y.requirementId === id && y.result.verdict === 'VIOLATED');
        const said = redraftOutcome(aimed, x.after, false, named, whose, trimming);
        const nearerAll = nearer(x.after, aimed);
        return v.worse.length ? `${said} It ${v.worse.every(wasBroken) ? 'moved' : 'broke or moved'} what you require further from holding (${v.worse.map((id) => ruleNamed(x.report, id)).join('; ')}), so the work done on it is kept.`
          : v.invented.length ? `${said} It added ${v.invented.length === 1 ? 'a figure' : 'figures'} that neither the earlier draft, the request nor your material holds (${v.invented.join(', ')}).`
            : nearerAll && v.nearer !== null && !v.nearer.length ? `${said} It moved none of what it was written for nearer holding (${named(forRules)}).`
              : x.displaced.length ? `${said} It displaced what your pieces hold: ${x.displaced.join('; ')}.`
                : `${redraftOutcome(aimed, x.after, kept, named, whose, trimming)}${forRules.length && x.seen.length && kept ? ` Displacement observed: ${x.seen.join('; ')}.` : ''}`;
      };
      const resume = c.resume;
      const s = await applyStep<Rewritten>(ledger, planned, { text: d.output, report: d.report }, async (taken) => {
        if (cutting) {
          const said = await c.redraft(cutNote(aimed, d.output)); const count = countFor(aimed);
          const cut = applyCuts(d.output, said.split('\n'), cutTarget(aimed, count(d.output)), count, c.protect ?? []);
          if (!cut.applied.length) { cutApplied = false; return { unchanged: 'nothing named could be removed' }; }
          piece = cut.text;
        } else {
          // A draft written for graded misses alone is the flag's: its own purpose on the ledger, and counted on the record.
          const gradedOnly = !trimming && aimed.every((u) => u.graded);
          // A draft written again for what the work requires carries, of the graded misses, only those far enough out to
          // keep a repair going (over SETTLED_ERROR band widths): a nearer one is never a pull on the owner's draft. A draft
          // the controller handed over is told exactly what it was handed.
          const told = gradedOnly || asked ? aimed : aimed.filter((u) => !u.graded || (u.off ?? 0) > SETTLED_ERROR);
          if (c.graded && !trimming) { c.graded.notes.push(...gradedLines(told)); if (gradedOnly) c.graded.redrafts += 1; }
          piece = await c.redraft(trimming ? trimNote(aimed, d.output) : redraftNote(told, d.output), gradedOnly ? 'graded' : 'writing');
        }
        // WHAT THE DRAFT WRITTEN AGAIN MOVED, read on it as written, before any step on it: the real change in |error|.
        raw = c.check ? only(c.unmet({ output: piece, report: c.check(piece), repair: null }, aimedIds)) : null;
        // A DRAFT WRITTEN AGAIN IS JUDGED ON ITSELF: one no nearer as written is not refined (its steps would be the
        // steps' doing, not the draft's), and the smaller steps go on the earlier draft instead.
        const noNearer = raw !== null && c.check !== undefined && !nearer(raw, aimed);
        // ONE RUN, ONE LEDGER: the step is counted as taken before the new draft is refined on the same ledger, so the
        // controller on the new draft counts it; its outcome is settled once the new draft is judged.
        taken(raw ? redraftMoved(aimed, raw) : redraftGain(aimed));
        const d2: Delivered = noNearer && c.check ? { output: piece, report: c.check(piece), repair: null }
          : await onLedger(() => (resume ? resume(piece, ledger) : refine(piece, ledger)));
        const after = only(c.unmet(d2, aimedIds));
        // A draft written again for graded misses alone may not displace what the author's pieces hold, any more than a
        // steering rewrite may. One written for what the work requires is never refused for it: the owner's rules come
        // first, and what it displaced is said as observed.
        const seen = c.displaced?.(d.output, d2.output) ?? [];
        const displaced = forRules.length ? [] : seen;
        if (displaced.length && c.graded) c.graded.displaced.push(...displaced);
        // NO INVENTED SPECIFIC BY ANY REPAIR: a figure neither the earlier draft, the request nor the material holds is the
        // one step's to refuse (core/loop/repair.ts, `applyStep`), here as on every other path.
        return { text: d2.output, report: d2.report, d2, after, displaced, seen };
      }, {
        // THE ONE ACCEPTANCE RULE (rule A), with which way each rule's rate is out; a length or a rule the report does not
        // hold as broken is nearer when its own distance fell.
        paramsOf: c.paramsOf, purposes: ['writing', 'graded'], ...(c.vetoes ? { vetoes: c.vetoes } : {}),
        nearerOther: (id, x) => { const u = aimed.find((y) => y.id === id); const now = x.after.find((y) => y.id === id); return !now || (now.off ?? 0) < (u?.off ?? 0); },
        also: (x) => (!nearer(x.after, aimed) ? 'it is no nearer what it was written for' : lengthOnly && x.after.some((u) => u.id === LENGTH_ID) ? 'it did not land inside the length the request asks for'
          : x.displaced.length ? 'it displaced what your pieces hold' : null),
        movement: (x) => redraftMoved(aimed, raw ?? x.after),
        note: (x, kept, _why, v) => outcomeOf(x, kept, v) });
      const stopOf = (x: Delivered): string => x.repair?.controller?.stoppedBecause ?? planned.why;
      if (s.kind === 'refused') {
        const stop = `${s.why}; the ${action} was not taken`;
        d = withController(d, recordOf(stop, d.repair?.controller?.handedToRedraft === true));
        c.notes.push(inRound(`The draft ${trimming ? 'still runs long' : `still ${aimed.every((u) => u.graded) ? 'misses' : 'leaves out'} ${aimed.length} thing(s) ${whose(aimed)} (${named(aimed)})`}; no ${trimming ? 'further cut' : 'further draft'} was made: ${s.why.replace(/^the budget: /, 'the budget would not hold it: ')}.`));
        break;
      }
      if (trimming) trims += 1; else redrafts += 1;
      if (s.kind === 'failed') {
        const why = `${trimming ? 'the cut could not be made' : 'the draft to add them could not be written'} (${s.why})`;
        return await settle(say(withController(d, recordOf(why)), `The draft ${aimed.every((u) => u.graded) ? 'misses' : 'leaves out'} ${aimed.length} thing(s) ${whose(aimed)} (${named(aimed)}); ${why}.`));
      }
      if (s.kind === 'unchanged') {
        // nothing the writer named could be removed: the passes after this one write the piece shorter
        if (!cutApplied) { picking = false; d = withController(d, recordOf(stopOf(d))); c.notes.push(inRound('The draft runs long; the writer named nothing that could be removed as written, so the next pass writes it shorter.')); continue; }
        break;
      }
      if (cutting) precut ??= d.output;
      const { d2 } = s.after;
      const outcome = ledger.entries[s.at].observed.note ?? '';
      const better = s.kept;
      const joined = better ? recordOf(stopOf(d2), d2.repair?.controller?.handedToRedraft === true) : recordOf(`${trimming ? 'the cut' : 'the draft written again'} did not do better: ${outcome}`);
      // a cut the checks refuse leaves the draft as it was, and the next pass writes it shorter instead
      if (!better && cutting) { picking = false; d = withController(d, joined); c.notes.push(inRound(`${outcome} The next pass writes it shorter.`)); continue; }
      if (!better && asked && resume) {
        // A FAILED REDRAFT SWITCHES DOWN, never stops the repair: the piece before it is refined again on the same ledger,
        // where the failed redraft and every step on it already stand, so the controller tries a carrier rewrite on the
        // same targets, then the operators, within the one cap.
        const from = ledger.entries.length;
        const d3 = await onLedger(() => resume(d.output, ledger));
        const first = d.repair;
        const cutAll = [...new Set([...(first?.storiesCut ?? []), ...(d3.repair?.storiesCut ?? [])])];
        const resumed: Delivered = withController(d3.repair && first ? { ...d3, repair: { ...d3.repair, draft: first.draft, originalOutputHash: first.originalOutputHash, violatedBefore: first.violatedBefore,
          passes: first.passes + d3.repair.passes, ...(cutAll.length ? { storiesCut: cutAll } : {}) } } : d3,
        recordOf(d3.repair?.controller?.stoppedBecause ?? joined.stoppedBecause, d3.repair?.controller?.handedToRedraft === true));
        // Said of the text delivered, not only of the first draft: what the smaller steps left of what it was written for,
        // and only where smaller steps followed (a step the cap refused, a hand-off, is no step that followed).
        const followed = stepsTaken(ledger.entries.slice(from)) > 0;
        const left = only(c.unmet(resumed, aimedIds));
        const tail = !followed ? '' : left.length ? ` After the smaller steps that followed, it ${left.every((u) => u.graded) ? 'misses' : 'leaves out'} ${left.length} (${named(left)}).`
          : ' After the smaller steps that followed, none of them is left.';
        return await settle(say(resumed, `${outcome}${tail}`));
      }
      if (!better) return await settle(say(withController(d, joined), outcome));
      const kept: Delivered = withController(d2.repair ? d2 : { ...d2, repair: { passes: 0, violatedBefore: ids, violatedAfter: brokenIn(d2.report), originalOutputHash: sha(piece), draft: piece, why: `written again with what ${aimed.every((u) => u.graded) ? 'your pieces usually do' : 'the work requires'} named` } }, joined);
      // A cut keeps the draft from before it, so what was taken out can be read (the record holds the draft cut from).
      d = say(precut !== null && kept.repair ? { ...kept, repair: { ...kept.repair, draft: precut, originalOutputHash: sha(precut) } } : kept, outcome);
      missing = c.unmet(d, handedIn(d));
    }
    return settle(d);
  };
}


/** The guard every step is held to (core/loop/integrity.ts): exported here for the callers that read it beside the redraft. */
export { addedFigures } from '../../core/loop/integrity.js';

/** What a draft written again is expected to move: each rule (and a length) it misses held, and each graded miss's distance, up to one width. */
const redraftGain = (unmet: readonly Unmet[]): number => unmet.reduce((n, u) => n + (u.graded ? Math.min(u.off ?? 0, DEFAULT_EFFECT.redraft) : ENFORCED_WEIGHT), 0);

/**
 * WHAT A DRAFT WRITTEN AGAIN MOVED: for each graded miss, its |error| before minus after (band widths, the real change,
 * however far: 14 → 4.78 is 9.22, never capped at what was expected); for each rule or length, ENFORCED_WEIGHT when it
 * now holds. Signed: a draft that moved a feature further out records that.
 */
export const redraftMoved = (before: readonly Unmet[], after: readonly Unmet[]): number =>
  Math.round(before.reduce((n, u) => { const a = after.find((x) => x.id === u.id); return n + (u.graded ? (u.off ?? 0) - (a?.off ?? 0) : a ? 0 : ENFORCED_WEIGHT); }, 0) * 1000) / 1000;

/** The delivered text with the controller's record of every step taken on the way to it. */
function withController(d: Delivered, controller: ControllerRecord): Delivered {
  const base = d.repair ?? { passes: 0, violatedBefore: [], violatedAfter: brokenIn(d.report), originalOutputHash: sha(d.output), why: 'every REQUIRED measured rule holds' };
  return { ...d, repair: { ...base, controller } };
}

/**
 * UNMEASURABLE IS NOT HELD. The enforced rules the draft as written was read on (broken or held) that the delivered text
 * is too short to read are on the record as not measured (`RepairRecord.unmeasured`): the evaluation says so, and never
 * that they hold. A rule the draft itself was too short to read is as it was.
 */
export function withUnmeasured(d: Delivered, first: VerifyReport): Delivered {
  const ids = unmeasuredIn(first, d.report);
  if (!ids.length) return d;
  const base = d.repair ?? { passes: 0, violatedBefore: brokenIn(first), violatedAfter: brokenIn(d.report), originalOutputHash: sha(d.output), why: 'the draft was corrected' };
  return { ...d, repair: { ...base, unmeasured: ids } };
}

/** The delivered text with one more note in its repair record, so the record says what the printed line said. */
function noted(d: Delivered, note: string, violatedBefore: readonly string[]): Delivered {
  const base = d.repair ?? { passes: 0, violatedBefore, violatedAfter: brokenIn(d.report), originalOutputHash: sha(d.output), why: note };
  return { ...d, repair: { ...base, notes: [...(base.notes ?? []), note] } };
}

/**
 * WHAT THE DELIVERED TEXT STATES OF THE PERSON'S SITUATION, READ ONCE (the source roles). The context judge reads the
 * delivered text beside the request and its material, and each sentence it reads as stating a cause, a setting or a
 * state they do not show joins the sentences listed for the person to check. Listed, never cut, never a failure: the
 * reading is not qualified. One small-model call per run, on the text that ships; a reading that fails changes nothing.
 */
export function withSituations(refine: (draft: string) => Promise<Delivered>, c: { judge: ContextJudge; request: string; material: string } | null): (draft: string) => Promise<Delivered> {
  const judge = c?.judge;
  if (!c || !judge?.situations) return refine;
  return async (draft: string) => {
    const d = await refine(draft);
    const ss = answerSentences(d.output);
    try { await judge.readAnswer(ss, { request: c.request, material: c.material }); } catch { return d; }
    // kept as every listed claim is kept (`listedClaims`): its first 160 characters, so one sentence is listed once
    const found = judgedSituations(d.output, judge.situations?.(ss) ?? null, []).map((x) => x.text.slice(0, 160));
    const had = d.repair?.claimsToCheck ?? [];
    const add = found.filter((t) => !had.some((h) => h.slice(0, 60) === t.slice(0, 60)));
    if (!add.length || !d.repair) return d;
    return { ...d, repair: { ...d.repair, claimsToCheck: [...had, ...add] } };
  };
}

/**
 * THE NOTES ARE NEVER PART OF THE WORK (core/loop/echo.ts). A line of this request's notes (the brief, the rules set
 * aside, the slot shape) that the writer printed into the draft is removed by code before any check reads it, and said.
 */
export function withoutEcho(refine: (draft: string) => Promise<Delivered>, c: { notes: string; say: string[]; plan: PiecePlan | null } | null): (draft: string) => Promise<Delivered> {
  if (!c) return refine;
  const { notes, say, plan } = c;
  return async (draft: string) => {
    // A LINE OF THE SHOWN PLAN in the work (core/loop/piece-plan.ts): dropped whatever its length, and said.
    const p = plan ? withoutPlanLines(draft, plan) : { text: draft, removed: 0 };
    if (p.removed) say.push(`Removed from the work: ${p.removed} line(s) of the plan the writer printed into it (the plan is never part of the piece).`);
    const r = withoutServedNotes(p.text, notes);
    if (r.removed.length) say.push(`Removed from the work: ${r.removed.length} line(s) of the brief the writer printed into it (an instruction to the writer, never part of the piece).`);
    return refine(r.text);
  };
}

/**
 * A FACT OF AN EXAMPLE'S CASE, CORRECTED WHERE IT STANDS (core/loop/grounding.ts). On the text the repair chain delivers:
 * each sentence the carry-over signal finds is rewritten to state only what the request gives, and kept only when code
 * accepts the rewrite and the whole text, checked again, breaks no rule that held. What is not kept stays as written,
 * listed for the person, and the record says it is unresolved. Never a deletion.
 *
 * THE GROUNDING IS ONE STEP ON THE RUN'S LEDGER (core/loop/repair.ts, `applyStep`), continued from the chain's record:
 * kept only on the one acceptance rule (core/loop/controller.ts, rule A: nothing required worse by its value, no figure
 * added, never under a quarter of the words, no work lost, no rule left unreadable) and then on its own (the whole text,
 * checked again, breaks no rule that held). A text with nothing to ground enters no step. The row is recorded and never
 * counted against the limit: the grounding corrects a fact, and is not refused for the steps taken before it; a refusal
 * (the budget) is its own row, and the chain's stop stays as the chain said it.
 */
export function withGrounding(refine: (draft: string) => Promise<Delivered>,
  c: { client: InferenceClient; budget: Budget; request: string; evidence: string; examples: string; notes?: string[]; recheck: (text: string) => Promise<VerifyReport>;
    /** which way a rate is out, for the one acceptance rule (`ruleParamsOf`) */
    paramsOf?: ParamsOf;
    /** what the run's ledger reads (the settings, the budget, the source a figure must be found in); null in a test */
    steps?: RunSteps | null;
    /** documents a deep run's web pass fetched: a term one of them holds is no example's (core/loop/grounding.ts) */
    enriched?: readonly { readonly url: string; readonly text: string }[] } | null): (draft: string) => Promise<Delivered> {
  if (!c) return refine;
  return async (draft: string) => {
    const d = await refine(draft);
    // Nothing to ground: the text and its record stand, and no step is entered.
    const carried = c.request.trim() && c.examples.trim() ? carriedClaims(d.output, c.examples, `${c.evidence}\n${c.request}`) : [];
    if (!carried.length) return d;
    let after: VerifyReport | null = null;
    const violatedBefore = brokenIn(d.report);
    const held = new Set(violatedBefore);
    const ledger = stepLedger(c.steps?.settings ?? null, c.steps?.budget ?? null, d.repair?.controller?.decisions ?? [], c.steps?.source ?? '');
    type Grounded = Proposed & { readonly g: GroundingResult; readonly note: string };
    const s = await applyStep<Grounded>(ledger, { action: 'ground', targets: ['grounding'], why: `${carried.length} sentence(s) state a fact only an example's case held: each rewritten where it stands to state only what the request gives`,
      expectedGain: 0, expectedCostUsd: DEFAULT_COST.ground }, { text: d.output, report: d.report }, async () => {
      const g = await groundCarried(d.output, { ...c, breaksNothing: async (next) => {
        after = await c.recheck(next);
        return brokenIn(after).every((id) => held.has(id));
      } });
      // the one line said of what was found: written on every path past the sentences found above (null only with none)
      const note = g.note ?? '';
      if (g.text === d.output || !after) return { unchanged: note, outcome: 'not kept' };
      return { text: g.text, report: after, g, note };
    }, { paramsOf: c.paramsOf, purposes: ['repair'],
      also: (x) => (brokenIn(x.report).every((id) => held.has(id)) ? null : 'the text with the rewrites breaks a rule that held before'),
      movement: (x, kept) => (kept ? x.g.found.filter((f) => f.kept).length : 0),
      note: (x, kept, why) => (kept ? x.note : why ?? undefined) });
    // THE RUN'S RECORD IS ITS LEDGER: the chain's steps, then this one; the chain's stop and the shape rounds' record stay as they were.
    const recorded = (x: Delivered): Delivered => withSteps(x, ledger.entries);
    // What is not kept stays as written, listed for the person, and the record says it is unresolved: said where the
    // person reads the run, and in its record.
    const unresolved = (why: string): Delivered => { c.notes?.push(why); return recorded(noted(d, why, violatedBefore)); };
    if (s.kind === 'refused') return unresolved(groundingNote(carried.length, 0, `the ${stepWords('ground')} was not taken: ${s.why}`));
    if (s.kind === 'failed') return unresolved(groundingNote(carried.length, 0, `the rewrite could not be made (${s.why})`));
    if (s.kind === 'unchanged') return unresolved(s.why);
    if (!s.kept) return unresolved(groundingNote(carried.length, 0, s.why ?? ''));
    const { g, note } = s.after;
    c.notes?.push(note);
    // a sentence rewritten is no longer one to check; what the new text lists is listed (an unresolved one among them)
    const rewritten = g.found.filter((f) => f.kept).map((f) => f.sentence.slice(0, 60));
    // THE MODEL'S OWN TEXT STAYS ON RECORD. A draft nothing else changed has no repair record yet: it is made from the text
    // before the rewrite, so the record never says the delivered text is what the model wrote.
    const base: Delivered = d.repair ? d : { ...d, repair: { passes: 0, violatedBefore, violatedAfter: violatedBefore, originalOutputHash: sha(d.output), draft: d.output, why: 'grounded: a fact only an example\'s case held, rewritten where it stood' } };
    const done = noted({ ...base, output: s.after.text, report: s.after.report }, note, violatedBefore);
    const toCheck = (done.repair?.claimsToCheck ?? []).filter((t) => !rewritten.some((r) => t.slice(0, 60) === r));
    return recorded(done.repair ? { ...done, repair: { ...done.repair, claimsToCheck: [...new Set([...toCheck, ...listedClaims(s.after.report)])] } } : done);
  };
}

/** What the own-words step needs: the reader, what was given, the recheck, and where what it did is kept. */
export interface OwnWordsGate {
  readonly client: InferenceClient | null; readonly model: string | null; readonly budget: Budget;
  /** the request and its material: the only figures and names a rewrite may add */
  readonly given: string;
  /** the author's own words, as the skill serves them: their names count as given, their figures never do */
  readonly own?: string;
  /** the person asked for slots (`--placeholders`): a slot is theirs to fill, left as it stands */
  readonly slots?: boolean;
  readonly recheck?: (text: string) => Promise<VerifyReport>; readonly paramsOf?: ParamsOf; readonly steps?: RunSteps | null;
  /** what the step did, for the record and the list beside the draft (`inferred`); lines said in the report */
  readonly kept: OwnWordsFix[]; readonly notes?: string[];
  /** the sentences found and left as written, with why: listed beside the draft */
  readonly left: { sentence: string; why: string }[];
  /** set once the reading ran on a text, or why it did not */
  readonly state: { checked: boolean; why?: string };
}

/**
 * THE PIECE SPEAKS TO ITS READER (core/loop/own-words.ts), the last step on the text a run delivers: one read for every
 * sentence that talks about the piece's own making (its brief, its notes, what it was not given, what it will not
 * invent), each written again to carry its point to the reader, or dropped. One step on the run's ledger, held to the one
 * acceptance rule and then to the whole text breaking no rule that held, like the grounding. Outside every other
 * refinement, so it reads what is delivered, a deep run's review and redraft included. Without a reader the text stands,
 * recorded as not checked. What it changed is listed beside the draft, never in it.
 */
export function withOwnWordsStep(refine: (draft: string) => Promise<Delivered>, c: OwnWordsGate | null): (draft: string) => Promise<Delivered> {
  if (!c) return refine;
  return async (draft: string) => {
    const d = await refine(draft);
    if (!c.client || !c.model) { c.state.checked = false; c.state.why = 'no small reader is set up'; return d; }
    const read = await readOwnWords({ text: d.output, given: c.given, own: c.own ?? '', slots: c.slots ?? false }, readingAs('own-words', c.client), c.model, c.budget);
    c.state.checked = read.by === 'model'; if (read.by !== 'model') c.state.why = read.why ?? 'the reading could not be made';
    // a sentence found and left as written (its rewrite did not hold) is listed beside the work, never dropped in silence
    c.left.push(...listable(read.value.dropped));
    const fixes = read.value.fixes;
    if (!fixes.length) return d;
    const violatedBefore = brokenIn(d.report);
    const held = new Set(violatedBefore);
    const ledger = stepLedger(c.steps?.settings ?? null, c.steps?.budget ?? null, d.repair?.controller?.decisions ?? [], c.steps?.source ?? '');
    // ONE STEP FOR ALL, THEN ONE BY ONE: a single fix the acceptance rule refuses (a drop under the length asked, say) never
    // takes the others with it. Each step is on the ledger; what no step kept is listed beside the work.
    const tryStep = async (text: string, report: VerifyReport, batch: readonly OwnWordsFix[]): Promise<{ text: string; report: VerifyReport } | { why: string }> => {
      const next = withOwnWords(text, batch);
      if (next === text) return { why: 'the sentence could not be placed in the text' };
      const s = await applyStep<Proposed>(ledger, { action: 'own-words', targets: ['own-words'], why: `${batch.length} sentence(s) talked about the piece's own making: each written again to speak to the reader, or dropped`,
        expectedGain: 0, expectedCostUsd: DEFAULT_COST['own-words'] }, { text, report }, async () => ({ text: next, report: c.recheck ? await c.recheck(next) : report }),
      { paramsOf: c.paramsOf, purposes: ['repair'],
        also: (x) => (brokenIn(x.report).every((id) => held.has(id)) ? null : 'the text with the rewrites breaks a rule that held before'),
        movement: (_x, kept) => (kept ? batch.length : 0),
        note: (_x, kept, why) => (kept ? ownWordsNote(batch) : why ?? undefined) });
      return s.kind === 'judged' && s.kept ? { text: s.after.text, report: s.after.report } : { why: s.kind === 'judged' ? s.why ?? 'not kept' : s.why };
    };
    let text = d.output; let report = d.report; const kept: OwnWordsFix[] = [];
    const all = await tryStep(text, report, fixes);
    if ('text' in all) { ({ text, report } = all); kept.push(...fixes); }
    else if (fixes.length > 1) {
      for (const f of fixes) {
        const one = await tryStep(text, report, [f]);
        if ('text' in one) { ({ text, report } = one); kept.push(f); } else c.left.push({ sentence: f.sentence, why: one.why });
      }
    } else c.left.push({ sentence: fixes[0].sentence, why: all.why });
    // WHAT IS LISTED TO CHECK IS WHAT THE PIECE STILL SAYS: a sentence written again or dropped is never quoted back under the
    // work (`markUnsupported` appends what it cannot find), and what the new text holds to check is added
    const recorded = (x: Delivered): Delivered => withSteps(x.repair ? { ...x, repair: { ...x.repair, claimsToCheck: (() => {
      const still = [...new Set([...(x.repair.claimsToCheck ?? []).filter((t) => x.output.includes(t.slice(0, 60))), ...listedClaims(x.report)])];
      return still.length ? still : undefined; })() } } : x, ledger.entries);
    const leftLine = (n: number): string => `The piece talked about its own making in ${n} sentence(s) left as written (listed beside the work).`;
    if (!kept.length) { const why = leftLine(fixes.length); c.notes?.push(why); return recorded(noted(d, why, violatedBefore)); }
    c.kept.push(...kept);
    const note = `${ownWordsNote(kept)}${kept.length < fixes.length ? ` ${leftLine(fixes.length - kept.length)}` : ''}`;
    c.notes?.push(note);
    return recorded(noted({ ...d, output: text, report }, note, violatedBefore));
  };
}

/**
 * The own-words read where no repair chain runs (a skill with no standard): the fixes applied as they were grounded,
 * with no rule to recheck against.
 */
export async function ownWordsAlone(draft: string, c: OwnWordsGate): Promise<string> {
  if (!c.client || !c.model) { c.state.checked = false; c.state.why = 'no small reader is set up'; return draft; }
  const read = await readOwnWords({ text: draft, given: c.given, own: c.own ?? '', slots: c.slots ?? false }, readingAs('own-words', c.client), c.model, c.budget);
  c.state.checked = read.by === 'model'; if (read.by !== 'model') c.state.why = read.why ?? 'the reading could not be made';
  c.left.push(...listable(read.value.dropped));
  if (!read.value.fixes.length) return draft;
  c.kept.push(...read.value.fixes); c.notes?.push(ownWordsNote(read.value.fixes));
  return withOwnWords(draft, read.value.fixes);
}

/** What a deep run's gate needs (cli/deep.ts): the writer, the readers, the bands and the reviewer's kit, and the one pass back. */
export interface DeepGate {
  readonly client: InferenceClient; readonly budget: Budget; readonly writerModel: string;
  readonly reader: DeepReader; readonly bands: DeepBands; readonly kit: { readonly rubric: Rubric; readonly cards: readonly Card[] } | null;
  readonly trace: DeepTrace;
  /** what the reviewer reads beside the draft: never the writer's contract until its verdict stage */
  readonly review: Omit<ReviewInput, 'draft' | 'rubric' | 'cards'>;
  readonly recheck: (text: string) => Promise<VerifyReport>; readonly paramsOf?: ParamsOf; readonly steps?: RunSteps | null;
  /** one more whole draft, told what the reviewer found */
  readonly deepRedraft: (note: string) => Promise<string>;
  /** the facts read again for what the reviewer found missing: the note the one more draft is written with */
  readonly regather: (missing: readonly string[]) => Promise<string>;
}

/** The most spans the story and thin checks send to repair on one draft. */
export const STORY_SPANS = 3;
/**
 * The widest span a story target is written again in place, as a share of the piece. Wider is a verdict on the piece's
 * shape, not a span: on the dev run "nothing in question for 72% (and 100%) of the piece" was sent to the span writer
 * whole and cut off at its token limit both times. It stays on the record, unrepaired.
 */
export const STORY_SPAN_SHARE = 0.4;

/** The delivered text changed by a deep step, its record kept: the model's own text stays on it, as the grounding keeps it. */
function deepChanged(d: Delivered, text: string, report: VerifyReport, why: string): Delivered {
  const violatedBefore = brokenIn(d.report);
  const repair: RepairRecord = d.repair ?? { passes: 0, violatedBefore, violatedAfter: violatedBefore, originalOutputHash: sha(d.output), draft: d.output, why };
  return { ...d, output: text, report, repair: { ...repair, violatedAfter: brokenIn(report), notes: [...(repair.notes ?? []), why], claimsToCheck: [...new Set([...(repair.claimsToCheck ?? []), ...listedClaims(report)])] } };
}

/**
 * A DEEP RUN AFTER THE CHAIN (cli/deep.ts). On the text the chain delivers:
 *   - the story and thin checks (core/story/): where a loop is left open, nothing is in question too long, beats only follow
 *     one another, or a stretch says nothing new, the span is written again (core/loop/surgical-fix.ts, `writeSpan`); graded
 *     targets, never failures, as one step on the run's ledger, kept only on the one acceptance rule;
 *   - the isolated review (core/review/reviewer.ts): its verdict word decides one pass and no more: 'fix' writes its first
 *     three fixes where they stand and checks them once (`runFixLoop`); 'redraft' writes one more draft told what it found;
 *     'regather' reads the facts again for what it found missing and writes one more draft from them; 'ship' and
 *     'unverified' deliver. Each pass is one step, kept only on the one rule, and the second draft only where the reviewer
 *     rates it no lower. The ledger is the run's, continued from the record, as the grounding continues it.
 */
export function withDeep(refine: (draft: string) => Promise<Delivered>, c: DeepGate | null): (draft: string) => Promise<Delivered> {
  if (!c) return refine;
  return async (draft: string) => {
    const first = await refine(draft);
    const from = first.repair?.controller?.decisions ?? [];
    const ledger = stepLedger(c.steps?.settings ?? null, c.steps?.budget ?? null, from, c.steps?.source ?? '');
    const told = await deepStory(first, c, ledger);
    const reviewed = await deepReview(told, c, ledger, refine);
    return ledger.entries.length > from.length ? withSteps(reviewed, ledger.entries) : reviewed;
  };
}

/**
 * The story spans written again in place: the first ones in the piece that do not overlap, at most STORY_SPANS, none
 * wider than STORY_SPAN_SHARE of the piece. `wide` counts the targets left out for their width.
 */
export function storySpans(length: number, targets: readonly { readonly kind: string; readonly repair: string; readonly span?: { readonly start: number; readonly end: number } | null }[]):
  { spans: { kind: string; repair: string; start: number; end: number }[]; wide: number } {
  const widest = length * STORY_SPAN_SHARE;
  const wide = targets.filter((x) => x.span && x.span.end - x.span.start > widest).length;
  const spans: { kind: string; repair: string; start: number; end: number }[] = [];
  for (const t of targets.flatMap((x) => (x.span && x.span.end - x.span.start <= widest ? [{ kind: x.kind, repair: x.repair, start: x.span.start, end: x.span.end }] : [])).sort((a, b) => a.start - b.start)) {
    if (spans.length < STORY_SPANS && !spans.some((q) => t.start < q.end && q.start < t.end)) spans.push(t);
  }
  return { spans, wide };
}

async function deepStory(d: Delivered, c: DeepGate, ledger: StepLedger): Promise<Delivered> {
  const reader = c.reader.client ? readingAs('story reader', c.reader.client) : null;
  const loops = await readLoops(d.output, reader, c.reader.model, c.budget);
  const novelty = await readNovelty(d.output, reader, c.reader.model, c.budget);
  const targets = [...(loops.graph ? storyTargets(d.output, loops.graph, c.bands.story) : []), ...(novelty.map ? thinTargets(d.output, novelty.map, c.bands.novelty) : [])];
  const read = [loops.graph ? 'loops read' : `loops not read (${loops.why ?? ''})`, novelty.map ? 'novelty read' : `novelty not read (${novelty.why ?? ''})`].join('; ');
  const { spans, wide } = storySpans(d.output.length, targets);
  c.trace.story = { targets: targets.map((t) => ({ kind: t.kind, repair: t.repair, quotes: t.quotes })), read, repaired: 0, kept: null, ...(wide ? { why: `${wide} target(s) span more than ${Math.round(STORY_SPAN_SHARE * 100)}% of the piece: the piece's shape, listed and not written again in place` } : {}) };
  if (!spans.length) return d;
  const held = new Set(brokenIn(d.report));
  type Told = Proposed & { readonly n: number };
  const s = await applyStep<Told>(ledger, { action: 'story', targets: spans.map((t) => t.kind),
    why: `${spans.length} span(s) where the piece lets its reader go (a loop left open, nothing in question, beats that only follow, nothing new): each written again where it stands`,
    expectedGain: 0, expectedCostUsd: DEFAULT_COST.story }, { text: d.output, report: d.report }, async () => {
    let text = d.output; let n = 0;
    // from the end of the piece back, so each span's place still holds when it is written
    for (const t of [...spans].reverse()) {
      const was = text.slice(t.start, t.end);
      const w = await writeSpan(c.client, c.budget, text, { id: n + 1, start: t.start, end: t.end, text: was, reasons: [t.repair], requirementIds: [], drops: [], specifics: false }, t.repair, []);
      if (w.missing || !w.text.trim() || w.text.trim() === was.trim()) continue;
      const lead = /^\s*/.exec(was)?.[0] ?? ''; const tail = /\s*$/.exec(was)?.[0] ?? '';
      text = `${text.slice(0, t.start)}${lead}${w.text.trim()}${tail}${text.slice(t.end)}`; n += 1;
    }
    if (!n) return { unchanged: 'the writer left every span as it was', outcome: 'no change' };
    return { text, report: await c.recheck(text), n };
  }, { paramsOf: c.paramsOf, purposes: ['repair'],
    also: (x) => (brokenIn(x.report).every((id) => held.has(id)) ? null : 'the rewritten spans break a rule that held before'),
    movement: (x, kept) => (kept ? x.n : 0) });
  if (s.kind === 'judged' && s.kept) {
    c.trace.story = { ...c.trace.story, repaired: s.after.n, kept: true };
    return deepChanged(d, s.after.text, s.after.report, `story and thin checks: ${s.after.n} span(s) written again`);
  }
  c.trace.story = { ...c.trace.story, kept: false, why: s.kind === 'judged' ? s.why ?? s.own ?? 'not kept' : s.why };
  return d;
}

const reviewSummary = (r: Review): Omit<NonNullable<DeepTrace['review']>, 'action' | 'applied' | 'kept' | 'outcome'> => ({
  verdict: r.verdict, overall: r.overall === null ? null : Math.round(r.overall * 100) / 100, mainFailure: r.mainFailure, missingFacts: r.missingFacts, keep: r.keep,
  scores: r.scores.map((x) => ({ id: x.id, score: x.score })), caps: r.capsFired.map((x) => x.when), ...(r.why ? { why: r.why } : {}) });

async function deepReview(d: Delivered, c: DeepGate, ledger: StepLedger, refine: (draft: string) => Promise<Delivered>): Promise<Delivered> {
  if (!c.kit) {
    c.trace.review = { verdict: 'unverified', overall: null, mainFailure: null, missingFacts: [], keep: null, scores: [], caps: [], why: 'the library has no rubric for this kind', action: 'none', applied: [], kept: null, outcome: 'delivered as checked' };
    return d;
  }
  const kit = c.kit;
  const m = { client: readingAs('reviewer', c.client), model: c.writerModel, budget: c.budget };
  const review = await reviewDraft({ ...c.review, draft: d.output, rubric: kit.rubric, cards: kit.cards }, m);
  const said = reviewSummary(review);
  if (review.verdict === 'ship' || review.verdict === 'unverified') {
    c.trace.review = { ...said, action: 'none', applied: [], kept: null, outcome: review.verdict === 'ship' ? 'delivered' : 'delivered without a review' };
    return d;
  }
  const held = new Set(brokenIn(d.report));
  const breaksNothing = (x: Proposed): string | null => (brokenIn(x.report).every((id) => held.has(id)) ? null : 'the change breaks a rule that held before');
  if (review.verdict === 'fix') {
    type Fixed = Proposed & { readonly loop: FixLoopResult };
    const write: SpanWriter = async ({ draft: text, span, instruction }) => {
      const at = text.indexOf(span);
      const w = await writeSpan(c.client, c.budget, text, { id: 1, start: at, end: at + span.length, text: span, reasons: [instruction], requirementIds: [], drops: [], specifics: false }, instruction, []);
      return w.missing ? null : w.text.trim() || null;
    };
    const s = await applyStep<Fixed>(ledger, { action: 'review', targets: ['review'], why: `the reviewer's verdict is fix: its first ${FIXES_APPLIED} fixes written where they stand, and checked once`,
      expectedGain: 0, expectedCostUsd: DEFAULT_COST.review }, { text: d.output, report: d.report }, async () => {
      const loop = await runFixLoop(d.output, review, write, m);
      if (!loop.revised || loop.draft === d.output) {
        const stop = loop.history.find((h) => h.step === 'stop');
        return { unchanged: stop?.step === 'stop' ? stop.why : 'no fix was applied', outcome: 'not kept' };
      }
      return { text: loop.draft, report: await c.recheck(loop.draft), loop };
    }, { paramsOf: c.paramsOf, purposes: ['repair', 'other'], also: breaksNothing });
    const loop = s.kind === 'judged' ? s.after.loop : null;
    const applied = (loop?.history ?? []).flatMap((h) => (h.step === 'apply' ? h.applied.map((a) => ({ before: a.before, after: a.after, instruction: a.fix.instruction })) : []));
    const kept = s.kind === 'judged' && s.kept;
    c.trace.review = { ...said, action: 'fix', applied, kept, outcome: kept ? `${applied.length} fix(es) written and kept` : `the fixes were not kept (${s.kind === 'judged' ? s.why ?? s.own ?? '' : s.why})` };
    return kept && s.kind === 'judged' ? deepChanged(d, s.after.text, s.after.report, `the reviewer's fixes: ${applied.length} written where they stood`) : d;
  }
  // 'redraft' or 'regather': one more draft, once, kept only where the reviewer rates it no lower
  const action = review.verdict;
  type Again = Proposed & { readonly again: Delivered; readonly second: Review };
  const s = await applyStep<Again>(ledger, { action: 'review', targets: ['review'],
    why: action === 'regather' ? 'the reviewer found facts missing: they are looked for again and the piece written once more from them' : 'the reviewer asked for the piece to be written again: once, told what it found',
    expectedGain: 0, expectedCostUsd: DEFAULT_COST.review }, { text: d.output, report: d.report }, async () => {
    const note = action === 'regather' ? await c.regather(review.missingFacts) : reviewNote(review);
    const again = await refine(await c.deepRedraft(note));
    const second = await reviewDraft({ ...c.review, draft: again.output, rubric: kit.rubric, cards: kit.cards }, m);
    return { text: again.output, report: again.report, again, second };
  }, { paramsOf: c.paramsOf, purposes: ['writing', 'repair', 'other'],
    also: (x) => breaksNothing(x) ?? (x.second.overall !== null && (review.overall === null || x.second.overall >= review.overall) ? null : 'the reviewer rated the draft written again lower') });
  const second = s.kind === 'judged' ? { verdict: s.after.second.verdict, overall: s.after.second.overall === null ? null : Math.round(s.after.second.overall * 100) / 100 } : undefined;
  const kept = s.kind === 'judged' && s.kept;
  c.trace.review = { ...said, action, applied: [], kept, outcome: kept ? 'written once more and kept' : `written once more and not kept (${s.kind === 'judged' ? s.why ?? s.own ?? '' : s.why})`, ...(second ? { second } : {}) };
  return kept && s.kind === 'judged' ? s.after.again : d;
}

/**
 * A DEEP RUN'S CHOICE OF TWO DRAFTS (core/review/choose.ts). The checks first: a draft that breaks fewer required rules wins as
 * it always did. Where the checks cannot separate them, the reviewer compares them in both orders; a draft it prefers both
 * times wins, and a split is the usual ranking's to decide.
 */
export function withDeepChoice<S extends { readonly choose: (drafts: readonly string[], written?: readonly { readonly index: number; readonly temperatureSent: number | null }[]) => Promise<{ index: number; why: string }> }>(sel: S,
  c: { readonly kit: { readonly rubric: Rubric; readonly cards: readonly Card[] }; readonly trace: DeepTrace; readonly check: (text: string) => VerifyReport;
    readonly model: { readonly client: InferenceClient; readonly model: string; readonly budget: Budget }; readonly request: string; readonly material: string;
    readonly enrichment: readonly string[]; readonly goldenExcerpts: readonly string[] } | null): S {
  if (!c) return sel;
  return { ...sel, choose: async (drafts: readonly string[], written?: readonly { readonly index: number; readonly temperatureSent: number | null }[]) => {
    if (drafts.length !== 2) return sel.choose(drafts, written);
    const [a, b] = drafts.map((x) => brokenIn(c.check(x)).length);
    if (a !== b) {
      const r = await sel.choose(drafts, written);
      c.trace.choice = { winner: r.index === 0 ? 'a' : 'b', decidedBy: 'the checks', reasons: [r.why] };
      return r;
    }
    const ch = await chooseDraft(drafts[0], drafts[1], { ...c.model, request: c.request, material: c.material, enrichment: c.enrichment, goldenExcerpts: c.goldenExcerpts, rubric: c.kit.rubric, cards: c.kit.cards });
    if (ch.winner !== 'tie') {
      c.trace.choice = { winner: ch.winner, decidedBy: 'the reviewer', reasons: ch.reasons };
      return { index: ch.winner === 'a' ? 0 : 1, why: `the reviewer preferred it read both ways round${ch.reasons[0] ? `: ${ch.reasons[0]}` : ''}` };
    }
    const r = await sel.choose(drafts, written);
    c.trace.choice = { winner: 'tie', decidedBy: 'the ranking', reasons: ch.reasons };
    return r;
  } };
}

/**
 * WHAT THE REQUEST ASKS FOR, GIVEN IN FULL (on every run whose request can ask more than one thing, and under --strict). The reply is read against the parts of the request; one that
 * leaves a part out is written again once, told which, and the draft written again is refined on the run's same ledger.
 * The draft is one step (`coverage`) on that ledger, counted against the limit, and kept only on the one acceptance rule
 * (core/loop/controller.ts, rule A) and when it leaves out fewer parts.
 */
export function withCoverage(refine: Refine,
  c: { client: InferenceClient; budget: Budget; judge: ContextJudge; asked: string; servedText: string; task: string; notes: string[]; paramsOf?: ParamsOf;
    /** the request's material, when the run also reads the situations the reply states: then one call reads both (context-judge.ts, `readAnswer`) */
    readsWith?: { readonly material: string };
    /**
     * Whether a reply that leaves a part out is written again (`--strict`). Otherwise the reading is made and said, and the
     * reply stands: on twenty-four fresh requests one such draft in six was kept (the rest were refused or did no better),
     * and what a reply needs is now said to the writer before it writes (core/loop/task-needs.ts).
     */
    redraft: boolean } | null): Refine {
  if (!c?.judge.covers) return refine;
  const covers = c.judge.covers.bind(c.judge);
  // ONE READING OF A REPLY: its sentences (the situations it states) and, against the whole reply, what the request asks.
  // `covers` then answers from it, and `withSituations` too when the reply is the one delivered. A reading that fails
  // leaves `covers` to read alone, as before.
  const readAll = async (output: string): Promise<void> => {
    if (!c.readsWith || !c.judge.situations) return;
    await c.judge.readAnswer(answerSentences(output), { request: c.asked, material: c.readsWith.material, reply: { task: c.asked, output } }).catch(() => undefined);
  };
  return async (draft: string, ledger: StepLedger) => {
    const d = await refine(draft, ledger);
    await readAll(d.output);
    let missing: string[];
    // A PART HELD BACK ON PURPOSE (to ask, or to have it confirmed first) is the method's call, never a reason to write again:
    // "delete every untracked file" answered with "confirm first" was written again and the second draft rightly not kept.
    let held: string[];
    try {
      const parts = (await covers(c.asked, d.output))?.parts ?? [];
      missing = parts.filter((p) => p.covered === false && !p.deferred).map((p) => p.words);
      held = parts.filter((p) => p.covered === false && p.deferred).map((p) => p.words);
    } catch (e) {
      // A reading that could not be made is said, in one line: the reply was not read against the request.
      const why = (e as Error).message.split('\n')[0];
      c.notes.push(`The reply was not read against what the request asks${/budget exhausted|call budget/.test(why) ? ': the budget ran out before the reading' : ` (${why})`}; nothing was written again for it.`);
      return d;
    }
    if (held.length) c.notes.push(`Held back on purpose, to ask or to confirm first: ${held.map((m) => `"${m}"`).join('; ')}; not written again for it (the method decides when to ask or confirm).`);
    if (!missing.length) return d;
    const named = missing.map((m) => `"${m}"`).join('; ');
    if (!c.redraft) {
      c.notes.push(`Read after writing: the reply may leave out ${missing.length} part(s) of the request (${named}); listed for you, not written again (--strict writes it again).`);
      return d;
    }
    // The method decides how each part is given (act, confirm first, state an assumption): the note only names what is missing.
    const note = `An earlier reply left out parts of what the request asks for: ${named}. Write the reply so that it gives each of them in full, at the length that takes, `
      + 'following the skill\'s method on when to act, when to confirm first and when to state an assumption. Never invent a file, a project, a figure or a result.';
    type Covered = Proposed & { readonly d2: Delivered; readonly piece: string; readonly missing2: number };
    const s = await applyStep<Covered>(ledger, { action: 'coverage', targets: ['coverage'], why: `the reply leaves out ${missing.length} part(s) of the request (${named}): written again to give each`,
      expectedGain: missing.length, expectedCostUsd: DEFAULT_COST.coverage }, { text: d.output, report: d.report }, async (taken) => {
      const piece = (await spendOneWithResult(c.client, c.budget, c.servedText, c.task, null, note, {})).piece;
      // counted as taken before the draft is refined on the same ledger, so the steps on it are within the one cap
      taken();
      const d2 = await refine(piece, ledger);
      await readAll(d2.output);
      // only a part the first reply already held back is excused: one the new draft newly holds back ("want me to add the
      // rollback points?") is still not given, so a draft that only trades a missing part for a question is not kept
      const missing2 = ((await covers(c.asked, d2.output))?.parts ?? []).filter((p) => p.covered === false && (!p.deferred || !held.includes(p.words))).length;
      return { text: d2.output, report: d2.report, d2, piece, missing2 };
    }, { paramsOf: c.paramsOf, purposes: ['writing'],
      also: (x) => (x.missing2 < missing.length ? null : `it leaves out ${x.missing2} part(s), no fewer`),
      movement: (x) => missing.length - x.missing2 });
    if (s.kind === 'judged' && s.kept) {
      const { d2, piece, missing2 } = s.after;
      c.notes.push(`Completed: the first reply left out ${missing.length} part(s) of the request (${named}); it was written again and now leaves out ${missing2}.`);
      return d2.repair ? d2 : { ...d2, repair: { passes: 0, violatedBefore: [], violatedAfter: brokenIn(d2.report), originalOutputHash: sha(piece), draft: piece, why: 'written again to give every part the request asks for' } };
    }
    c.notes.push(s.kind === 'refused' ? `The reply leaves out ${missing.length} part(s) of the request (${named}); no further draft was made: ${s.why.replace(/^the budget: /, 'the budget would not hold it: ')}.`
      : s.kind === 'failed' ? `The reply leaves out ${missing.length} part(s) of the request (${named}); the draft to give them could not be written (${s.why}).`
      : `The reply leaves out ${missing.length} part(s) of the request (${named}); one more draft did not do better, so the first is kept.`);
    return d;
  };
}

/**
 * THE REPAIR CHAIN, as every run composes it: the counted checks and the taste rewrite (`refineDraft`), the trims and
 * drafts written again (`withRedraft`), the structural edits (`withEdits`), the voice pass (`withVoice`), the draft
 * written again for what the request asks (`withCoverage`), and the run that makes the one ledger they all share
 * (`withShape`, once per run or shape round). A wrapper given null is not applied.
 */
export function repairChain(refine: Refine, redraft: Parameters<typeof withRedraft>[1], edits: Parameters<typeof withEdits>[1], voice: Parameters<typeof withVoice>[1],
  coverage: Parameters<typeof withCoverage>[1], shape: Parameters<typeof withShape>[1], steps: RunSteps | null): (draft: string) => Promise<Delivered> {
  // Every client a wrapper is handed carries the step guard (core/inference/step-guard.ts): a call it makes outside a step
  // while the chain runs is an error, wherever the call is written.
  const g = <C extends { client: InferenceClient; reader?: InferenceClient | null } | null>(c: C): C => (c ? { ...c, client: stepGuarded(c.client), ...(c.reader ? { reader: stepGuarded(c.reader) } : {}) } : c);
  return withShape(withCoverage(withVoice(withEdits(withRedraft(refine, redraft), g(edits)), g(voice)), g(coverage)), g(shape), steps);
}

/** What the run's one step ledger reads: the release's controller settings and the budget as it stands. */
export interface RunSteps { readonly settings: ControllerSettings | null; readonly budget: (() => { usdLeft: number; callsLeft: number | null }) | null;
  /** the request and the bound material: what a figure a step adds must be found in (core/loop/controller.ts, `StepLedger.source`) */
  readonly source?: string;
  /** the deterministic checks on a text as written: what the draft read, so a rule the delivered text is too short to read is said as not measured */
  readonly check?: (text: string) => VerifyReport }

/**
 * THE RUN'S RECORD IS ITS LEDGER. Once the whole chain has refined a draft, every step on the ledger is the record's,
 * in the order each was begun, whichever wrapper took it, said in the owner's words; the stop is the chain's, or the
 * refusal the ledger ended on.
 */
export function withLedgerRecord(d: Delivered, ledger: StepLedger): Delivered {
  if (!ledger.entries.length) return d;
  const own = d.repair?.controller;
  const last = ledger.entries[ledger.entries.length - 1];
  const stop = last.outcome === 'refused' && last.observed.note ? `${last.observed.note}; the ${last.action} was not taken`
    : own?.stoppedBecause ?? CHAIN_STOP_DEFAULT;
  return withController(d, controllerRecord(ledger.entries.map(saidStep), ownerWords(stop), own?.handedToRedraft === true));
}

/** The stop a record says where the chain wrote none: no step of the chain was refused or needed. */
const CHAIN_STOP_DEFAULT = 'every enforced rule holds and nothing graded is off';

/** A step as the record says it: a SIGNAL target under its plain name, the why and the note in the owner's words. */
const saidStep = (x: ControllerDecisionRecord): ControllerDecisionRecord => ({ ...x, targets: x.targets.map(recordTarget), why: ownerWords(x.why),
  observed: { ...x.observed, ...(x.observed.note ? { note: ownerWords(x.observed.note) } : {}) } });

/**
 * THE RECORD WITH THESE STEPS AS ITS DECISIONS, for a step taken outside a draft's own repair (a later shape round, the
 * grounding after the chain): the chain's stop and the shape rounds' record stay as the chain wrote them (a refusal of
 * such a step is its own row and changes neither), or the one default where the chain wrote none.
 */
function withSteps(d: Delivered, decisions: readonly ControllerDecisionRecord[]): Delivered {
  const own = d.repair?.controller;
  return withController(d, { ...controllerRecord(decisions.map(saidStep), own?.stoppedBecause ?? CHAIN_STOP_DEFAULT, own?.handedToRedraft === true),
    ...(own?.rounds ? { rounds: own.rounds } : {}) });
}

export function withShape(refine: Refine,
  s: { client: InferenceClient; budget: Budget; std: Standard; graded?: CheckOptions['graded']; gradedProfile?: FidelityProfile | null; gradedTrace?: GradedTrace | null; calibration: TypicalityCalibration | null; detector: FidelityProfile['detector']; target: number | null; authorTarget: number | null;
    rounds: number; servedText: string; task: string; trace: FidelityTrace; taste: TasteSession | null;
    /** the lines said on screen: a round that could not be written is said there, not only on the record */
    notes?: string[];
    /** how a later round's draft is written, when drafts are written against a plan; null for a plain draft */
    fresh?: ((round: number) => Promise<string>) | null;
    /** the round being written, set here for every line the repair says of it (`withRedraft`) */
    round?: { current: number | null } } | null, steps: RunSteps | null = null): (draft: string) => Promise<Delivered> {
  // THE RUN'S ONE LEDGER (core/loop/controller.ts, rule B), made here and nowhere else in the repair chain: once per run,
  // or once per shape round under --until-typical, and handed to every refinement the round makes.
  const once = async (text: string): Promise<Delivered> => {
    const ledger = stepLedger(steps?.settings ?? null, steps?.budget ?? null, [], steps?.source ?? '');
    const strayBefore = outOfStepCalls().length;
    const refined = withLedgerRecord(await inRepairChain(() => refine(text, ledger)), ledger);
    // A call made outside a step is an error of the program's, kept on the record: it is on no step of the ledger.
    const stray = outOfStepCalls().slice(strayBefore);
    const d = stray.length && refined.repair ? { ...refined, repair: { ...refined.repair, notes: [...(refined.repair.notes ?? []), ...stray.map((x) => `error: ${x}`)] } } : refined;
    return steps?.check ? withUnmeasured(d, steps.check(text)) : d;
  };
  if (!s) return once;
  return async (draft: string) => {
    const score = (d: Delivered): { p: number; author: number | null; broken: number } => {
      const scored = s.detector ? scoreDetector(s.detector, d.output) : null;
      return { p: (s.calibration ? typicalityOf(d.output, s.calibration)?.p : null) ?? 0, author: scored ? Math.round((1 - scored.p) * 1000) / 1000 : null, broken: brokenIn(d.report).length };
    };
    const met = (t: { p: number; author: number | null; broken: number }): boolean => t.broken === 0
      && (s.target === null || t.p >= s.target) && (s.authorTarget === null || (t.author ?? 0) >= s.authorTarget);
    // EACH ROUND KEEPS ITS OWN TRACE. The structural edits, the voice pass and the taste reading a round produced
    // describe that round's text; the record must carry the kept round's, never the last one's.
    const editsBefore = s.trace.edits.length; const notesBefore = s.taste?.notes.length ?? 0;
    const run = async (text: string, round: number): Promise<ShapeRound> => {
      s.trace.edits.splice(editsBefore); s.trace.voice = undefined;
      if (s.round) s.round.current = round;
      if (s.taste) { s.taste.taken = null; s.taste.notes.splice(notesBefore); }
      const d = await once(text);
      return { d, draft: text, ...score(d), edits: s.trace.edits.slice(editsBefore), voice: s.trace.voice, taken: s.taste?.taken ?? null, notes: s.taste?.notes.slice(notesBefore) ?? [] };
    };
    const tried: ShapeRound[] = [await run(draft, 0)];
    let note: string | undefined;
    // A LATER ROUND REPLACES THE BEST SO FAR THROUGH THE ONE STEP (core/loop/repair.ts, `applyStep`), on a ledger of the
    // rounds' own: the one acceptance rule (core/loop/controller.ts, rule A: no rule the owner requires newly broken or
    // further from holding by its value, no figure added that neither the best round, the request nor the material holds,
    // never under a quarter of the words, no work lost, no rule left unreadable); then the round's own criterion: the
    // fewest broken, then the most like the author, then the most typical. Each round is one row on the record, after
    // the kept round's own steps, and never counted against a round's limit.
    const paramsOf = ruleParamsOf(s.std);
    const rounds = stepLedger(steps?.settings ?? null, steps?.budget ?? null, [], steps?.source ?? '');
    const better = (a: ShapeRound, b: ShapeRound): boolean =>
      b.broken < a.broken || (b.broken === a.broken && ((b.author ?? 0) > (a.author ?? 0) || ((b.author ?? 0) === (a.author ?? 0) && b.p > a.p)));
    let best = tried[0];
    for (let round = 1; round <= s.rounds && !tried.some(met); round++) {
      // THE NEXT ROUND LEARNS WHAT THE LAST ONES MISSED. Started from nothing, a round missed the same rule the round
      // before it did; it is told the best round's misses, each with which way and how far (`roundMisses`).
      const misses = roundMisses(s.std, best.d, s.graded, s.gradedProfile);
      const from = tried.indexOf(best);
      if (s.gradedTrace && !s.fresh) s.gradedTrace.notes.push(...gradedLines(misses));
      const r = await applyStep<ShapeRound & Proposed>(rounds, { action: 'shape', targets: misses.length ? misses.map((u) => u.id) : ['shape'],
        why: `shape round ${round} of ${s.rounds}: written again with round ${from}'s ${misses.length} miss(es) named, kept only where it does better`,
        expectedGain: 0, expectedCostUsd: DEFAULT_COST.shape }, { text: best.d.output, report: best.d.report }, async (taken) => {
        const piece = s.fresh ? await s.fresh(round) : (await spendOneWithResult(s.client, s.budget, s.servedText, s.task, null, shapeNote(misses), {})).piece;
        // counted as taken once the draft is written: the round's own steps are on the round's ledger, not this one
        taken();
        const t = await run(piece, round);
        tried.push(t);
        return { ...t, text: t.d.output, report: t.d.report };
      }, { paramsOf, purposes: ['writing'],
        also: (t) => (better(best, t) ? null : `it broke no fewer rules than round ${from} and read no more like you`),
        movement: (t, kept) => (kept ? best.broken - t.broken : 0),
        note: (t, kept, why) => (kept ? `round ${round} kept over round ${from}: ${t.broken} rule(s) broken${t.author !== null ? `, P(author) ${t.author}` : ''}, typicality ${t.p}` : why ?? undefined) });
      if (r.kind === 'failed' || r.kind === 'refused') {
        note = `round ${round} could not run (${r.why}); the best output so far was delivered`;
        // A ROUND SKIPPED IS SAID ON SCREEN, in one line: a budget that stops the rounds is not left to the record alone.
        s.notes?.push(`Shape round ${round} of ${s.rounds} was not written (${r.why.replace(/\.\s.*$/, '').replace(/\.$/, '')}); the best output so far was delivered.`);
        break;
      }
      if (r.kind === 'judged' && r.kept) best = tried[tried.length - 1];
    }
    if (s.round) s.round.current = null;
    s.trace.edits.splice(editsBefore, s.trace.edits.length - editsBefore, ...best.edits);
    s.trace.voice = best.voice;
    if (s.taste) { s.taste.taken = best.taken; s.taste.notes.splice(notesBefore, s.taste.notes.length - notesBefore, ...best.notes); }
    // A LATER ROUND WAS WRITTEN ALONE: no draft selection, no draw. What the record says about round 0's drafts stays
    // true of round 0; the draw is cleared so it is not read as the kept text's.
    if (best !== tried[0]) { s.trace.sampled = undefined; note = note ?? `round ${tried.indexOf(best)} kept: written as one draft, without draft selection`; }
    if (!note && !met(best)) note = 'no round met the target; the output that broke the fewest rules and read most like yours was delivered';
    s.trace.shape = { target: s.target ?? 0, ...(s.authorTarget !== null ? { authorTarget: s.authorTarget } : {}),
      rounds: tried.map((t, k) => ({ round: k, draft: sha(t.draft), p: t.p, author: t.author, broken: t.broken, kept: t === best })), ...(note ? { note } : {}) };
    // A LATER ROUND'S OUTPUT CARRIES ITS OWN DRAFT. The run's selection record describes round 0's drafts; the kept
    // round's draft is recorded on the repair record, which a round that needed no repair would otherwise lack.
    const kept: Delivered = best !== tried[0] && !best.d.repair
      ? { ...best.d, repair: { passes: 0, violatedBefore: [], violatedAfter: brokenIn(best.d.report), originalOutputHash: sha(best.draft), draft: best.draft,
        why: `shape round ${tried.indexOf(best)} of ${tried.length - 1}, kept for its shape; every REQUIRED measured rule as counted` } }
      : best.d;
    return withShapeSteps(withRounds(kept, tried.map((t) => ({ d: t.d, kept: t === best }))), rounds);
  };
}

/** The rounds' steps on the record, after the kept round's own (`withSteps`). */
function withShapeSteps(d: Delivered, rounds: StepLedger): Delivered {
  return rounds.entries.length ? withSteps(d, [...(d.repair?.controller?.decisions ?? []), ...rounds.entries]) : d;
}

/**
 * EVERY SHAPE ROUND'S STEPS ON THE RECORD. Each round is a draft attempt of its own, with its own step limit (the
 * controller's maxActions, per round under `--until-typical`); the kept round's steps stay the record's decisions, and
 * every round's, the rounds not kept among them, are listed under `rounds`. With one round there is nothing to add.
 */
export function withRounds(kept: Delivered, rounds: readonly { d: Delivered; kept: boolean }[]): Delivered {
  if (rounds.length < 2) return kept;
  const steps: ShapeRoundSteps[] = rounds.map((r, round) => {
    const c = r.d.repair?.controller;
    return { round, kept: r.kept, decisions: c?.decisions ?? [], stoppedBecause: c?.stoppedBecause ?? 'no repair step was needed', callsUsed: c?.callsUsed ?? 0, usdUsed: c?.usdUsed ?? 0 };
  });
  if (!steps.some((x) => x.decisions.length)) return kept;
  const own = kept.repair?.controller ?? controllerRecord([], 'no repair step was needed');
  return withController(kept, { ...own, rounds: steps });
}

/** The plans of one run: the author's chain (nearest pieces weighted), each plan written so far, its seed, and which draft had which. */
interface PlanState { readonly chain: MoveChain; readonly asked: string; readonly nonce: number; readonly plans: StructureMove[][]; readonly seeds: number[]; readonly planOf: Record<string, number>;
  /** the skeleton length the request's word count sets, or null to draw it from the author's own */
  readonly paragraphs: number | null }

/**
 * ONE SKELETON PER DRAFT (core/structure/skeleton.ts), from the author's chain with the pieces nearest the request
 * counted NEAR_WEIGHT times, each at a length drawn from the author's own. Seeded by the request, the draft and the
 * run's start, recorded, so a run replays from its record and two runs of one request differ as the author's pieces do.
 */
function newPlanState(s: NonNullable<ReturnType<typeof fstore.getStructure>>, near: Nearness | null, asked: string, n: number, nonce: number, paragraphs: number | null = null): PlanState {
  const chain = chainOf(s.pieces.map((p) => p.moves), s.pieces.map((p) => (near ? referenceWeight(near, p.id, NEAR_WEIGHT) : 1)));
  const st: PlanState = { chain, asked, nonce, plans: [], seeds: [], planOf: {}, paragraphs };
  for (let i = 0; i < Math.max(1, n); i++) addPlan(st, `draft ${i}`);
  return st;
}
function addPlan(st: PlanState, tag: string): number {
  const seed = seedOf([st.asked, tag, String(st.nonce)]);
  st.plans.push(sampleSkeleton(st.chain, st.paragraphs, seed)); st.seeds.push(seed);
  return st.plans.length - 1;
}

/**
 * A WORD COUNT IN THE REQUEST SETS THE SKELETON'S LENGTH: "about 900 words" at the author's median paragraph of 60
 * words is 15 paragraphs, not a length drawn from their 3,000-word pieces. Null when the request states no count or
 * the profile measured no paragraph length.
 */
export function paragraphsFor(asked: string, profile: FidelityProfile): number | null {
  // The LAST count in the request: a title's own number ("Why 100 words of docs…") comes before the length asked.
  // Thousands with commas, and a range read at its midpoint.
  const num = '(\\d{1,3}(?:,\\d{3})+|\\d{2,6})';
  const all = [...asked.matchAll(new RegExp(`\\b${num}(?:\\s*(?:-|–|to)\\s*${num})?\\s*words?\\b`, 'gi'))];
  const m = all[all.length - 1];
  const per = profile.bands.find((b) => b.id === 'paragraphP50' && b.cls === 'all')?.median;
  if (!m || !per || per <= 0) return null;
  const n = (x: string): number => Number(x.replace(/,/g, ''));
  const words = m[2] ? (n(m[1]) + n(m[2])) / 2 : n(m[1]);
  return Math.min(40, Math.max(3, Math.round(words / per)));
}

/** Each draft written against its own plan, and which plan it had remembered by the draft's hash. */
function writeByPlan(c: { client: InferenceClient; budget: Budget; servedText: string; task: string; state: PlanState }) {
  return async (i: number, v: DraftVariant): Promise<Written> => {
    const k = i % c.state.plans.length;
    const w = await spendOneWithResult(c.client, c.budget, c.servedText, c.task, null, skeletonBlock(c.state.plans[k]), v);
    c.state.planOf[sha(w.piece)] = k;
    return w;
  };
}

/** A later shape round's draft, against a plan of its own. */
async function freshPlannedDraft(client: InferenceClient, budget: Budget, servedText: string, task: string, st: PlanState, round: number): Promise<string> {
  const k = addPlan(st, `round ${round}`);
  const w = await spendOneWithResult(client, budget, servedText, task, null, skeletonBlock(st.plans[k]), {});
  st.planOf[sha(w.piece)] = k;
  return w.piece;
}

/**
 * READ THE DELIVERED TEXT'S STRUCTURE, LAST. Two small-model reads (core/structure/moves.ts): what each paragraph of
 * the output does, and how much of ITS OWN plan it followed, the plan its draft was written against (found by the
 * draft's hash). Reported; never changes the text. A reader that cannot run costs the reading, never the output.
 */
function withStructureRead(refine: (draft: string) => Promise<Delivered>, s: { budget: Budget; trace: FidelityTrace; state: PlanState } | null) {
  if (!s) return refine;
  return async (draft: string) => {
    const d = await refine(draft);
    const st = s.state;
    const k = st.planOf[sha(d.repair?.draft ?? draft)];
    const base = { plans: st.plans, seeds: st.seeds, planOf: st.planOf };
    try {
      const r = await readStructure(clientFor(structureModel()), s.budget, d.output);
      s.trace.structure = { ...base, read: r?.moves ?? null, followed: r && k !== undefined ? followed(st.plans[k], r.moves) : null,
        ...(!r ? { note: 'the delivered text had too few paragraphs to read' } : k === undefined ? { note: 'the delivered draft was not written against a plan' } : {}) };
    } catch (err) {
      s.trace.structure = { ...base, read: null, followed: null, note: `the structure reader could not run (${(err as Error).message.split('\n')[0]})` };
    }
    return d;
  };
}

/**
 * HOW TYPICAL OF YOU, ON THIS KIND OF SUBJECT (core/fidelity/typicality.ts, `typicalityInContext`): the author's
 * pieces nearest the request (core/fidelity/nearness.ts) count up to NEAR_WEIGHT times in the reference.
 */
function contextTypicality(output: string, fid: NonNullable<ReturnType<typeof releaseFor>>, near: Nearness | null): ReturnType<typeof typicalityOf> {
  const cal = fid.typicality;
  if (!cal) return null;
  return near?.pieces.length ? typicalityInContext(valuesOf(output), cal, (id) => referenceWeight(near, id, NEAR_WEIGHT)) : typicalityOf(output, cal);
}

/** The profile with every steering feature the policy does not carry set to MONITOR: read, never steered by. */
function carriedProfile(p: FidelityProfile, policy: TransferPolicy): FidelityProfile {
  return { ...p, bands: p.bands.map((b) => (b.role !== 'MONITOR' && policy.states[featureTrait(b.id)] === undefined ? { ...b, role: 'MONITOR' as const } : b)) };
}

/**
 * Whether an edit kept the standard, on the same terms as a span repair: nothing that held now broken, nothing
 * broken in more places (core/loop/repair.ts, `regressions`), and no claim flagged that was not flagged before.
 */
export function editKeepsStandard(before: VerifyReport, after: VerifyReport,
  /** the two texts and the standard: a FEATURE rule's distance before is read at the length after (core/loop/repair.ts, `readAtLength`) */
  texts?: { readonly from: string; readonly to: string; readonly std: Pick<StandardVersion, 'requirements'> }): boolean {
  const flagged = (x: VerifyReport): Set<string> => new Set(x.checked.filter((c) => c.requirementId.startsWith('UNSOURCED')).flatMap((c) => c.result.spans.map((sp) => sp.text.trim())));
  const was = flagged(before);
  // A FLAG ON A SENTENCE THE EDIT DID NOT TOUCH IS NOT THE EDIT'S. The claim reader reads the whole text again, and one
  // text read twice can be passed once and flagged once: the sentence stands in the text before the edit as it does
  // after, so refusing the edit removes nothing and only undoes the edit for the reader's disagreement with itself.
  const flat = (t: string): string => t.replace(/\s+/g, ' ').trim();
  const untouched = texts ? new Set(claimUnitsOf(texts.from).map((u) => flat(u.text))) : new Set<string>();
  // which way a rule's rate is out is read from the standard (core/loop/repair.ts, `ruleParamsOf`), as the one acceptance rule reads it
  // The claim lines are read sentence by sentence below, so they are left out of the rule-by-rule count, which would
  // refuse the same untouched sentence by its line's count; the line that says the reader could not run stays in it.
  const claimLines = texts ? new Set(after.checked.map((c) => c.requirementId).filter((id) => id.startsWith('UNSOURCED') && id !== UNREAD)) : undefined;
  return regressions(texts ? readAtLength(before, texts.from, texts.to, featureParamsOf(texts.std)) : before, after, texts ? { paramsOf: ruleParamsOf(texts.std), ignore: claimLines } : {}).length === 0
    && [...flagged(after)].every((t) => was.has(t) || untouched.has(flat(t)));
}

/**
 * Each draft written section by section on one shared plan: the plan is made once, at the first draft. If the
 * plan cannot be made, the draft is written whole, and the record says so.
 */
function writeBySections(c: { client: InferenceClient; budget: Budget; servedText: string; task: string; trace: FidelityTrace }) {
  let plan: Promise<SectionPlan | null> | null = null;
  return async (_i: number, v: DraftVariant): Promise<Written> => {
    plan ??= planSections(c.client, c.budget, c.servedText, c.task).then((p) => { c.trace.plan = p; return p; }, (e: unknown) => {
      c.trace.edits.push({ target: '-', kept: false, why: `written whole: the section plan could not be made (${(e as Error).message.split('\n')[0]})` });
      return null;
    });
    const p = await plan;
    if (!p) return spendOneWithResult(c.client, c.budget, c.servedText, c.task, null, '', v);
    const parts: Written[] = [];
    // The section instruction rides in the user message: the served skill stays one cacheable block across
    // sections, and the task the record binds stays the task asked.
    for (let k = 0; k < p.sections.length; k++) parts.push(await spendOneWithResult(c.client, c.budget, c.servedText, c.task, null, sectionBlock(p, k).trim(), v));
    return { ...parts[parts.length - 1], piece: joinSections(p, parts.map((x) => x.piece)) };
  };
}

/** A selection that writes its drafts by section when a section writer is given. */
function withSections<T extends object>(select: T, write: ((i: number, v: DraftVariant) => Promise<Written>) | null): T {
  return write ? { ...select, write } : select;
}

/** The fidelity record of one run: the release, the readings, the edits, the passages and the applicability manifest. */
function fidelityRecord(fid: NonNullable<ReturnType<typeof releaseFor>>, output: string, trace: FidelityTrace, retrieved: readonly number[],
  applicability: FidelityRecord['applicability'], ledger: readonly Fact[], settings: ImplementationSettings, overridden: boolean,
  voice: { L: store.StoreLayout; policy: TransferPolicy; register: RegisterDecision; traits: { carried: string[]; unknown: string[] } | null; mode: 'off' | 'incontext'; note: string | null } | null = null,
  local: LocalContext | null = null, nearness: NonNullable<FidelityRecord['nearness']> | null = null): FidelityRecord {
  const cov = ledger.length ? factCoverage(output, ledger) : null;
  // The lexical distance is a monitor, read on the delivered text against the corpus's own threshold (computed
  // once per retrieval index and kept).
  let distance: RegisterDecision['distance'] = null;
  if (voice && fid.index) {
    let t = vstore.getThreshold(voice.L, fid.index.hash);
    if (!t) { t = { threshold: registerThreshold(fid.index) }; vstore.setThreshold(voice.L, fid.index.hash, t.threshold); }
    distance = registerDistance(fid.index, output, t.threshold);
  }
  return {
    release: overridden ? null : fid.release.id, settings, profileHash: fid.profile.hash,
    // Nothing of ours is sampled: the drafts are the model's, and every choice after them is deterministic.
    seed: 0,
    reading: { ...readFidelity(output, local ? { ...fid.profile, context: local } : fid.profile), ...(fid.typicality ? { typicality: contextTypicality(output, fid, nearness) } : {}) },
    ...(local ? { context: local } : {}),
    ...(nearness ? { nearness } : {}),
    ...(trace.shape ? { shape: trace.shape } : {}),
    ...(trace.sampled ? { sampled: trace.sampled } : {}),
    ...(trace.structure ? { structure: trace.structure } : {}),
    ...(trace.drafts.length ? { drafts: trace.drafts } : {}),
    ...(trace.edits.length ? { edits: trace.edits } : {}),
    ...(retrieved.length ? { retrieved: [...retrieved] } : {}),
    ...(trace.variants.length ? { variants: trace.variants } : {}),
    ...(trace.plan ? { plan: trace.plan.sections.map((x) => x.title) } : {}),
    ...(cov ? { coverage: { supplied: ledger.length, used: cov.used.length, per100: cov.per100, authorPer100: fid.profile.factDensity ?? null } } : {}),
    applicability,
    ...(voice ? { voice: { policy: voice.policy.hash, register: { ...voice.register, distance }, carried: voice.traits?.carried ?? [], notCarried: voice.traits?.unknown ?? [],
      mode: voice.mode, ...(trace.voice ? { bank: trace.voice.bank, paragraphs: trace.voice.paragraphs } : {}),
      ...(trace.voice?.note ?? voice.note ? { note: trace.voice?.note ?? voice.note ?? undefined } : {}) } } : {}),
  };
}

/**
 * THE APPLICABILITY MANIFEST: every requirement of the standard, and what it was to this output. WAIVED,
 * with the reason, when this run withheld it (a request's own shape, material not bound); NOT_APPLICABLE
 * when its measurement says the text is outside what it can judge (too short, no such section); APPLIED
 * otherwise, served and, where it carries a measurement, checked. A study that finds a rule missing from
 * this list, or waived without a reason, has found a confound.
 */
export function applicability(name: string, std: Standard, output: string, waived: ReadonlyMap<string, string>, withheld: readonly string[], context?: CheckContext,
  doesNotApply?: ReadonlyMap<string, string>): NonNullable<FidelityRecord['applicability']> {
  const v = verifyText(name, std, output, context);
  const verdict = new Map(v.checked.map((c) => [c.requirementId, c.result.verdict]));
  const conditional = new Map(v.conditional.map((c) => [c.requirementId, c.appliesWhen]));
  return std.requirements.filter((q) => q.authority !== 'EXPERT_REJECTED').map((q) => {
    // Not a rule set aside: one that does not apply to an output of this kind (a long-form band on a short piece).
    const off = doesNotApply?.get(q.requirementId);
    if (off) return { requirementId: q.requirementId, status: 'NOT_APPLICABLE' as const, why: off };
    const why = waived.get(q.requirementId) ?? (withheld.includes(q.statement) ? 'withheld for this run (left out of the prompt, or named there as set aside)' : null);
    if (why) return { requirementId: q.requirementId, status: 'WAIVED' as const, why };
    if (verdict.get(q.requirementId) === 'NOT_APPLICABLE') return { requirementId: q.requirementId, status: 'NOT_APPLICABLE' as const, why: 'outside what its measurement can judge in this text' };
    const cond = conditional.get(q.requirementId);
    return { requirementId: q.requirementId, status: 'APPLIED' as const, ...(cond ? { why: `served; applies when ${cond}` } : {}) };
  });
}

/** One line on where the output landed against the author's range; the rest is in the details file. */
function reportFidelity(report: RunReport, rec: Invocation): void {
  const f = rec.fidelity;
  if (!f?.reading) return;
  const kept = (f.edits ?? []).filter((e) => e.kept).length;
  const out = f.reading.outside.slice(0, 3).map((o) => featureOf(o.id)?.label ?? o.id);
  if (f.reading.measured > 0) report.say(`In your range on ${f.reading.inBand} of ${f.reading.measured} measured features${out.length ? `; furthest outside: ${out.join('; ')}` : ''}${kept ? ` (${kept} structural edit(s) kept)` : ''}.`);
  if (f.coverage) report.detail(`used ${f.coverage.used} of the ${f.coverage.supplied} fact(s) you supplied: ${f.coverage.per100} specifics per 100 words${f.coverage.authorPer100 !== null ? ` (your pieces carry ${f.coverage.authorPer100})` : ''}`);
  report.detail(`implementation release ${f.release ?? 'none'} · profile ${f.profileHash ?? 'none'}${f.reading.detector ? ` · style detector ${f.reading.detector.version}: P(model-written) ${f.reading.detector.p}` : ''}`);
  for (const e of f.edits ?? []) report.detail(`    ${e.actuator ?? 'edit'} on ${e.target}${e.before !== undefined ? ` (${e.before ?? '-'} to ${e.after ?? '-'})` : ''}: ${e.kept ? 'kept' : 'not kept'}, ${e.why}`);
  for (const a of f.applicability ?? []) if (a.status !== 'APPLIED') report.detail(`    ${a.requirementId}: ${a.status.toLowerCase().replace('_', ' ')}${a.why ? `, ${a.why}` : ''}`);
}

/** One draft's counts. An unread signal distance is null: unknown is not "on target", so it ranks last. */
function draftScore(r: Awaited<ReturnType<typeof checkDraftAsync>>, std: Standard, draft: string, signals: ReturnType<typeof store.getSignals>, reading: FidelityReading | null = null): Omit<DraftScore, 'taste'> {
  const style = r.checked.find((c) => std.requirements.find((q) => q.requirementId === c.requirementId)?.measurement?.observer === 'STYLE_DISTANCE')?.result.value ?? 0;
  return {
    ...(reading ? { outside: reading.outside.length, outsideBy: Math.round(reading.outside.reduce((n, o) => n + o.distance, 0) * 1000) / 1000, detector: reading.detector?.p ?? null } : {}),
    req: r.checked.filter((c) => acts(c) && c.result.verdict === 'VIOLATED').length,
    method: r.checked.filter((c) => c.observer === 'CHECK' && c.result.verdict === 'VIOLATED').length,
    all: r.checked.filter((c) => c.result.verdict === 'VIOLATED' && c.requirementId !== PUBLIC_FACTS).length,
    tells: r.checked.filter((c) => c.pattern === 'MACHINE_TELL').reduce((n, c) => n + c.result.spans.length, 0),
    signal: signalDistance(draft, signals),
    style,
  };
}

/** What this run was configured with, beyond the binding and the package: enough to re-run a study arm from its record. */
type BriefFlag = NonNullable<InvocationSettings['flags']['brief']>;
function settingsFor(checks: Checks, taste: TasteSession | null, nDrafts: number, carryNote = '', brief: BriefFlag | null = null, std: Standard | null = null, held: RunLatitude | null = null,
  /** the kind of run and the route it took through the chain (core/loop/profile.ts, core/loop/route.ts): recorded on every run that computed them */
  profile: Profile | null = null, route: Route | null = null): InvocationSettings {
  const temperature = flag('--temperature') === undefined ? undefined : Number(flag('--temperature'));
  return {
    atelierVersion: version(),
    ...(std ? { certificate: certificateFor(std, taste, claimStandingOf(checks.claimSensor), held) } : {}),
    claimInstrument: checks.claimSensor?.instrument ?? null,
    // Read when the record is written, after the run: a reader that degraded mid-run says so here.
    get claim() { return claimInstrumentOf(checks); },
    tasteVeto: [...(taste?.veto ?? [])].sort(),
    learnedTellsHash: sha(JSON.stringify(checks.learnedTells ?? [])),
    formatProfile: checks.format?.id ?? null,
    contextJudge: checks.judge ? `${contextJudgeModel() ?? CLAIMS_MODEL_DEFAULT} (context judge, report-only)` : null,
    maxTokens: draftMaxTokens(),
    ...(temperature === undefined ? {} : { temperature }),
    flags: { drafts: nDrafts, noTaste: taste === null, allowUnsourced: argv.includes('--allow-unsourced'), placeholders: checks.placeholders ?? false, ...(argv.includes('--test-run') ? { testRun: true } : {}), ...(carryNote ? { carryNoteHash: sha(carryNote) } : {}),
      ...(brief ? { brief } : {}) },
    ...(profile ? { profile } : {}),
    ...(route ? { route } : {}),
  };
}

/**
 * THE WHOLE COST, and the record. The writer's budget and the claim reader's are separate meters; what
 * this run spent on either is the process total since generation began.
 */
/**
 * THE SETTINGS A RUN WAS WRITTEN UNDER, as typed: which model, how many drafts, a cap, what was turned off. Kept
 * with the run so a piece written again (`atelier fix`) is written as the first was. Not what names the run or the
 * skill, not the files given (kept apart, by path), not a complaint it was answering, not a machine's format.
 */
export function settingsOfRun(tokens: readonly string[] = argv.slice(1)): string[] {
  const NOT = ['skill', 'task', 'with', 'correcting', 'complaint', 'fix-of', 'corrections-of', 'provenance', 'json', 'answer-only', 'quiet', 'panel', 'report', 'test-run'];
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (!t.startsWith('--') || t === '--') continue;
    const eq = t.indexOf('='); const name = t.slice(2, eq === -1 ? undefined : eq);
    const next = eq === -1 && (VALUED_OPTIONS.includes(name) || name === 'with') && tokens[i + 1] !== undefined;
    if (!NOT.includes(name)) out.push(t, ...(next ? [tokens[i + 1]] : []));
    if (next) i += 1;
  }
  return out;
}

function finish(report: RunReport, r: { rec: Invocation; sv: SkillVersion; name: string; task: string; asked?: string; budget: Budget; spentBefore: number }): number {
  const spent = Math.max(r.budget.spentUsd, processSpentUsd() - r.spentBefore);
  const reader = spent - r.budget.spentUsd;
  report.detail(`invocation ${r.rec.invocationId}  ·  SkillVersion ${r.sv.skillVersionHash}${flag('--candidate') ? ' (CANDIDATE, not active)' : ''}  ·  $${spent.toFixed(4)}${reader > 0 ? ` (claim reader $${reader.toFixed(4)})` : ''}`);
  // What was asked, as typed, and the files given with it: what `atelier fix` needs to write this one piece again.
  writeAtomic(runFile('last-invocation.json'), JSON.stringify({ invocationId: r.rec.invocationId, skillName: r.name, input: r.task, at: r.rec.at,
    ...(r.asked !== undefined ? { asked: r.asked, with: boundMaterial().filter((m) => m.path).map((m) => ({ name: m.name, path: resolvePath(m.path) })),
      settings: settingsOfRun(), skillVersion: r.sv.skillVersionHash } : {}) }, null, 1));
  const details = runFile('last-invocation.txt');
  report.write(details);
  console.log(`$${spent.toFixed(2)} · everything this run checked: ${details} · not right? atelier fix "<what was wrong>"`);
  return spent;
}

// ── WHAT A RUN SAYS, AND WHERE ──────────────────────────────────────────────────────────────────
//
// A 498-word post arrived inside 1,728 words of report: the prerequisite block, 26 cut claims one per
// line, the repair account, the draft choice, and a reader with no authority listing five misses. The
// person could not find the one line that mattered. So a run prints the post and at most a few lines:
// what still breaks the standard (never hidden), what was cut, what the taste reader saw, and anything
// that went wrong. Everything else is written, in full, beside the run record, and the path is printed.

type Invocation = Awaited<ReturnType<typeof runOnce>>;
type Checks = ReturnType<typeof checksFor>;
type Standard = NonNullable<ReturnType<typeof store.getStandard>>;

/** The run's report: `say` is read now and kept; `detail` is kept for the file only. */
class RunReport {
  private readonly kept: string[] = [];
  /** everything the run said and kept, for --json */
  get lines(): readonly string[] { return this.kept; }
  say(line: string): void { console.log(line); this.kept.push(line); }
  detail(line: string): void { this.kept.push(line); }
  write(path: string): void { writeAtomic(path, `${this.kept.join('\n')}\n`); }
}

/** The rules that cannot fire on this invocation because material they need is not bound. */
/**
 * Why each rule short of material is held back: a REQUIRED rule that applies to every output was not checked (the run is
 * not finished on its account); one that applies under a condition, or is not required, is set aside as it always was.
 */
export function heldBackReasons(v: SatisfiabilityVerdict): ReadonlyMap<string, string> {
  return new Map(v.kind === 'SATISFIABLE' ? [] : v.missing.map((m) => [m.requirementId, m.unfinished ? MATERIAL_NOT_BOUND : CONDITIONAL_NOT_BOUND] as const));
}

export const SET_ASIDE_BY_OWNER = 'set aside by you for this run';

/**
 * The standard's rules read off the pieces that apply under a case in their own words, as steps for the brief to place:
 * not the owner's stated steps (placed as steps), not a rejected rule, not one already waived, not a rule that applies
 * to every output. Numbered after the method's steps.
 */
export function conditionalRuleSteps(std: Pick<StandardVersion, 'requirements'> | null | undefined, waived: ReadonlyMap<string, string>, enforced: ReadonlySet<string>, from: number): BriefStep[] {
  return (std?.requirements ?? [])
    .filter((q) => q.provenance !== 'EXPERT_STATED' && q.authority !== 'EXPERT_REJECTED' && !waived.has(q.requirementId) && !isGeneralScope(q.appliesWhen))
    .map((q, i) => ({ id: q.requirementId, n: from + i + 1, statement: q.statement, required: enforced.has(q.requirementId), readFromPieces: true,
      unit: { kind: 'criterion', decision: null, inputs: [], condition: q.appliesWhen, output: null, exception: null, dependsOn: [], quote: q.appliesWhen, by: 'floor' } }));
}

/** `--set-aside <id,...>`: the rules the owner set aside for this run, each one a rule of the standard; an unknown id is refused. */
export function setAsideIds(std: Pick<StandardVersion, 'requirements'> | null | undefined): string[] {
  const ids = [...new Set(flagEach('--set-aside').flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean))];
  if (!ids.length) return [];
  const known = (std?.requirements ?? []).filter((r) => r.authority !== 'EXPERT_REJECTED').map((r) => r.requirementId);
  if (!known.length) die('--set-aside names rules of a standard, and this skill holds none');
  const unknown = ids.filter((id) => !known.includes(id));
  if (unknown.length) die(`--set-aside ${unknown.join(', ')}: not a rule of this skill (its rules: ${known.join(', ')})`);
  return ids;
}

export function waitingForMaterial(v: SatisfiabilityVerdict): ReadonlySet<string> {
  return new Set(v.kind === 'SATISFIABLE' ? [] : v.missing.map((m) => m.requirementId));
}

/** The taste reader's VETO, less the rules waiting for material: those have nothing to be repaired toward. */
export function withoutWaiting(veto: ReadonlySet<string>, rules: readonly { rule: { requirementId: string }; key: string }[], waiting: ReadonlySet<string>): Set<string> {
  const waitingKeys = new Set(rules.filter((r) => waiting.has(r.rule.requirementId)).map((r) => r.key));
  return new Set([...veto].filter((k) => !waitingKeys.has(k)));
}

/**
 * THE ONE LINE ABOUT MATERIAL, near the top. Names the exact `--with` that lets waiting rules fire:
 * a prerequisite is matched by name, so a generic "bind your notes" would not have cleared it.
 */
export function materialLine(v: SatisfiabilityVerdict, materialBound: boolean, guardClaims: boolean, name: string, placeholders = false): string | null {
  const cut = !guardClaims ? null : placeholders ? 'a story, source or figure the draft invents is replaced by a slot for yours'
    : materialBound ? 'any story, source or figure not found in what you bound is blocked, flagged or listed by the skill\'s latitude, and cut only where you chose that'
    : 'a story, source or figure in the draft cannot be checked against anything of yours, and is listed for you, not cut';
  if (v.kind === 'DEGRADED') {
    const ids = [...new Set(v.missing.map((m) => m.requirementId))];
    const binds = [...new Set(v.missing.map((m) => `--with ${m.prerequisite.name}=<file>`))];
    return `${ids.length} rule(s) need your real specifics to fire (${ids.join(', ')}). Add them: ${binds.join(' ')}${cut ? `; meanwhile ${cut}` : ''}.`;
  }
  if (!materialBound && cut) return `No notes of yours are bound, so ${cut}. Add yours: --with notes=<file>, or atelier material --skill ${name} <file>.`;
  return null;
}

/**
 * A PROVIDER-SIDE VERSION FLIP UNDER AN UNCHANGED CONFIGURATION. Reported, never fatal: the user changed
 * nothing, and refusing to run would punish them for someone else's release.
 */
function reportDrift(report: RunReport, L: store.StoreLayout, sv: SkillVersion, rec: Invocation): void {
  const prior = store.listInvocations(L)
    .filter((i) => i.skillVersionHash === sv.skillVersionHash && i.invocationId !== rec.invocationId)
    .map((i) => i.observedRuntime).find((o) => o?.bindingHash === rec.observedRuntime.bindingHash) ?? null;
  const drift = detectResolvedModelDrift(prior, rec.observedRuntime);
  if (!drift.drifted) return;
  report.say(`\nRESOLVED MODEL DRIFT — ${drift.why}.`);
  report.say(`Nothing you set has changed. What has changed is what answers to it, so earlier observations`);
  report.say(`on this binding describe a model that is no longer the one serving you.\n`);
}

/** A repair's why, beside rules still broken: without "every REQUIRED measured rule (now) holds", which they contradict. */
export const stillBrokenWhy = (why: string): string => {
  const rest = why.replace(/every REQUIRED measured rule (?:now )?holds(?: \(([^)]*)\))?(?:;\s*)?/, (_m, inner?: string) => (inner ? `${inner}; ` : '')).replace(/;\s*$/, '').trim();
  return rest ? ` ${rest}` : '';
};

/** The counted checks and the invented-claim check: a rule still broken is always said, and so is a cut. */
function reportChecks(report: RunReport, rec: Invocation, std: Standard | null, checks: Checks): void {
  // A SKILL BUILT FROM A METHOD says on every run what of the method was held, by kind (core/eval/obligations.ts).
  // Read with this run's waivers: a rule the format cannot hold is neither counted nor missing.
  const verified = std ? withWaivers(verifyText(rec.skillName, std, rec.output, checks.context), checks) : null;
  const held = std && verified ? methodReading(std.requirements, verified) : null;
  // A REQUIRED rule whose check did not run (the grammar checker switched off or not loaded) is not said to hold.
  const notChecked = (verified?.checked ?? []).filter((c) => acts(c) && notRun(c)).map((c) => c.requirementId);
  // One whose findings are listed for the person is not said to hold either: it is theirs to read.
  const listedIds = (verified?.checked ?? []).filter((c) => acts(c) && grammarListed(c)).map((c) => c.requirementId);
  const toRead = listedIds.length ? `; listed for you to check: ${listedIds.join(', ')}` : '';
  const holds = notChecked.length ? `every REQUIRED measured rule that could be checked holds; not checked: ${notChecked.join(', ')} (${verified?.checked.find((c) => c.requirementId === notChecked[0])?.result.detail ?? 'the check did not run'})${toRead}`
    : listedIds.length ? `every REQUIRED measured rule that could be checked holds${toRead}` : 'every REQUIRED measured rule holds';
  if (held) report.say(methodLine(held));
  // WHAT THE GRAMMAR CHECKER WAS UNSURE OF, item by item, on the run itself: listed, never changed.
  for (const c of verified?.checked ?? []) {
    const g = c.observer === 'GRAMMAR' && c.result.verdict !== 'NOT_APPLICABLE' ? std?.requirements.find((q) => q.requirementId === c.requirementId)?.measurement : undefined;
    // By default every finding is on the rule's own line, listed (core/observers/grammar.ts); under --fix-grammar, what was unsure.
    const unsure = grammarListed(c) ? c.result.spans : g ? readGrammar(rec.output, g.params, checks.context).uncertain : [];
    if (unsure.length) report.say(`Grammar, listed for you to check and never changed (${unsure.length}): ${toCheckList(unsure, unsure.length)}.`);
  }
  if (rec.selection) report.detail(`wrote ${rec.selection.drafts} drafts and kept one: ${rec.selection.why}.`);
  const repairOff = argv.includes('--no-repair');
  const r = rec.repair;
  if (r) {
    // A RULE THAT BECAME UNMEASURABLE DID NOT COME TO HOLD. A repair that shortened the text below what a check can read
    // leaves the rule not measured, and this line says so rather than counting it as held.
    const finalVerdict = new Map((verified?.checked ?? []).map((c) => [c.requirementId, c.result.verdict]));
    const unmeasured = r.violatedBefore.filter((id) => !r.violatedAfter.includes(id) && finalVerdict.get(id) === 'NOT_APPLICABLE');
    const nowHold = r.violatedBefore.filter((id) => !r.violatedAfter.includes(id) && !unmeasured.includes(id));
    const outcome = [
      ...(r.violatedAfter.length ? [`still broken: ${r.violatedAfter.join(', ')}`] : []),
      ...(unmeasured.length ? [`not measured on the text delivered: ${unmeasured.join(', ')}`] : []),
      ...(nowHold.length ? [r.violatedAfter.length || unmeasured.length ? `now hold: ${nowHold.join(', ')}` : 'all now hold'] : []),
    ];
    report.detail(`checked against the standard: ${r.violatedBefore.length} REQUIRED rule(s) broken in the draft (${r.violatedBefore.join(', ')}); `
      + `${r.passes} rewrite pass(es) of only the spans that broke them; ${outcome.join('; ') || 'nothing to repair'}.`);
    if (r.graded) {
      report.detail(`graded features (never a failure): ${r.graded.features.join(', ') || 'none'}; ${r.graded.targeted} targeted by a rewrite, ${nearerRange(r.graded).length} observed nearer your range; `
        + `${r.graded.redrafts} draft(s) written again for them; ${r.graded.edits.accepted} rewrite(s) kept, ${r.graded.edits.rejected} not; ${r.graded.calls} call(s), $${r.graded.costUsd.toFixed(4)}, on their account`
        + `${r.graded.displacement ? `; features outside your range: ${r.graded.displacement.before} on the first draft, ${r.graded.displacement.after} delivered${r.graded.displacement.refusedFor.length ? `; ${r.graded.displacement.refusedFor.length} rewrite(s) refused for displacing others` : ''}` : ''}.`);
      const steered = steeredLine(r.graded, enforcedFeatures(std));
      if (steered) report.say(`Steered toward your range, never a block: ${steered}.`);
    }
    // A REPAIR THE BUDGET STOPPED IS SAID ON EVERY SURFACE, not only in --json: what it could not pay for, and how to allow it.
    const stop = budgetStopLine(r.controller);
    if (stop) report.say(stop);
    const heavy = r.storiesCut ? heavyCut(r.draft ?? '', r.storiesCut) : null;
    if (heavy) report.say(`Warning: ${heavy}.`);
    const unconfirmed = r.violatedAfter.includes(INCONCLUSIVE);
    const others = r.violatedAfter.filter((x) => x !== INCONCLUSIVE);
    if (unconfirmed) report.say('Not checked, not passed: so many specifics were flagged at once that the check could not tell general knowledge from invention. They are left in and listed in the details; confirm each one, or bind your material (--with notes=<file>), before this is used.');
    // What the repair says of itself is said beside what is still broken only where it does not claim the opposite.
    if (others.length) report.say(`Still broken after repair: ${others.join(', ')}.${stillBrokenWhy(r.why)}`);
    // NOT MEASURED IS NOT HELD: a rule the draft was read on and the delivered text is too short to read is said as such.
    const lost = r.unmeasured ?? [];
    if (lost.length) report.say(`Not measured: ${lost.join(', ')} (read on the draft; the text delivered is too short to measure ${lost.length === 1 ? 'it' : 'them'}). Read ${lost.length === 1 ? 'it' : 'them'} yourself before you use this.`);
    const how = howHeld(r);
    if (!r.violatedAfter.length && !heavy) report.say(`Checked: ${lost.length ? holds.replace(/^every REQUIRED measured rule (?:that could be checked )?holds/, 'nothing REQUIRED that could be measured is broken') : holds}${how.trim() ? ` (${how})` : ''}.`);
    if (r.integrityReverted?.length) {
      report.detail(`${r.integrityReverted.length} rewrite(s) refused because they changed what the text claims; the original wording was kept:`);
      for (const k of r.integrityReverted) report.detail(`    ${k}`);
    }
  } else if (std?.requirements.some((q) => q.measurement) && !repairOff) {
    report.say(`Checked: ${holds}.`);
  }
  // Which instrument read the draft for invented claims. A reader that failed mid-run, or an unqualified
  // one made to cut by override, is said; that an unqualified reader only reports is standing status.
  const sensor = checks.claimSensor;
  if (sensor && !repairOff) {
    report.detail(`invented-claim check: ${sensor.instrument}.`);
    const alarming = sensor.degraded || (sensor.gate === 'reader' && !sensor.qualified);
    for (const n of sensor.notes) {
      const line = `(invented-claim check: ${n})`;
      if (alarming) report.say(line); else report.detail(line);
    }
  }
  if (r?.claimsToCheck?.length) {
    report.say(`${r.claimsToCheck.length} specific(s) are not in your material: left in for you to check before you use this (listed in the details).`);
    for (const c of r.claimsToCheck) report.detail(`    check: "${c.slice(0, 160)}"`);
  }
  if (r?.storiesCut?.length) {
    report.say(`${checks.placeholders ? 'Left a slot for' : 'Cut'} ${r.storiesCut.length} invented stor(ies), quotation(s) or figure(s); your own would fit where they were (listed in the details).`);
    for (const c of r.storiesCut) report.detail(`    cut: "${c.slice(0, 160)}"`);
  }
}

type MovesMonitor = NonNullable<EvalSummary['monitors']['moves']>;
/**
 * What the delivered text did with the moves placed and standing for this request, read by the taste reader's model in
 * one call of its own (core/taste/move-reader.ts). Said in one line, kept with the run as an event (never for a run
 * marked as a test), and never a reason to write again. A failure to read is said, and costs the person nothing.
 */
async function readMovesOnWork(L: store.StoreLayout, rec: Invocation, asked: string, selection: MoveSelection, profile: string, mode: 'observe' | 'serve', report: RunReport): Promise<MovesMonitor | null> {
  const units = [...selection.placed, ...selection.standing];
  if (!units.length) return null;
  try {
    const placed = new Set(selection.placed.map((u) => u.id));
    const d = await readContext(MOVE_READER, { text: rec.output, request: asked, moves: units }, readerClientFor(), readerModel(), { spentUsd: 0, capUsd: 0.05, maxCalls: 1 });
    const n = countOutcomes(d.value);
    const each = units.map((u) => ({ id: u.id, aspect: u.aspect || u.observed, placed: placed.has(u.id), outcome: d.value[u.id]?.outcome ?? 'NOT_READ' as const, why: d.value[u.id]?.why ?? '' }));
    if (!argv.includes('--test-run')) store.appendEvent(L, { kind: 'MOVE_READING', invocationId: rec.invocationId, profile, mode, by: d.by, readerModel: d.by === 'model' ? readerModel() : null, at: new Date().toISOString(), readings: d.value });
    const said = each.filter((x) => x.outcome === 'MISSING' || x.outcome === 'MISAPPLIED').slice(0, 2).map((x) => `${x.aspect} ${x.outcome.toLowerCase()}: ${x.why}`).join('; ');
    report.say(`My moves, read on the work: ${n.REALISED} realised, ${n.MISAPPLIED} misapplied, ${n.MISSING} missing, ${n.NOT_APPLICABLE} not applicable${n.NOT_READ ? `, ${n.NOT_READ} not read` : ''} of ${units.length} (${mode === 'serve' ? 'served' : 'observed, not served'}; a reading, never a gate)${said ? `. ${said}` : ''}.`);
    return { mode, profile, by: d.by, realised: n.REALISED, misapplied: n.MISAPPLIED, missing: n.MISSING, notApplicable: n.NOT_APPLICABLE, notRead: n.NOT_READ, each };
  } catch (e) {
    report.say(`(the moves could not be read on the work: ${(e as Error).message.split('\n')[0]})`);
    return null;
  }
}

interface TasteContext {
  readonly L: store.StoreLayout; readonly std: Standard | null; readonly rec: Invocation; readonly asked: string; readonly budget: Budget;
  readonly tasteOn: boolean; readonly tasteTaken: readonly TasteReading[] | null; readonly readings: ReadonlyMap<string, TasteReading[]>;
  readonly tasteNotes: readonly string[]; readonly permissions: { veto: ReadonlySet<string> } | null;
  readonly waiting: ReadonlySet<string>; readonly name: string;
}

/**
 * The taste reader: recorded on every output, said in one line. A rule waiting for material is reported
 * as waiting, never as missed. The reader never costs the person their output: a failure is said.
 */
type TasteMonitor = NonNullable<EvalSummary['monitors']['taste']>;

async function reportTaste(report: RunReport, t: TasteContext): Promise<TasteMonitor | null> {
  for (const n of t.tasteNotes) report.say(`(${n}.)`);
  if (!t.tasteOn || !t.std) return null;
  const rules = new Map(t.std.requirements.map((q) => [q.requirementId, q]));
  try {
    const taken = t.tasteTaken ?? t.readings.get(t.rec.output) ?? null;
    const { readings: read, permissions: earned, held } = await recordTaste(t.L, t.std, t.rec.output, t.asked, t.rec.invocationId, t.budget, taken, !argv.includes('--test-run'));
    // A held-back reading shows nothing that names a rule, the taste repair included.
    if (t.rec.repair?.taste) report.say(held ? 'taste repair: details held back with the reading.' : `taste repair: ${t.rec.repair.taste.why}.`);
    report.detail(describeTaste(read, rules, t.permissions?.veto ?? earned.veto, held, t.waiting));
    // A held-back reading is blind on purpose: nothing about it is shown, the panel included.
    if (held) return null;
    const missed = read.filter((x) => x.verdict === 'MISSED' && !t.waiting.has(x.requirementId)).length;
    const waiting = read.filter((x) => t.waiting.has(x.requirementId)).length;
    const cov = readCoverage(read);
    const status = t.permissions?.veto.size ? 'it acts on the rules your labels gave it' : `reporting only until you label it: atelier taste --skill ${t.name} --calibrate`;
    report.say(`Taste reader: read ${cov.read} of ${cov.of} reading-based rule(s), ${missed} read as missed${cov.notRead ? `, ${cov.notRead} not read under this run's reading cap (--strict reads every rule)` : ''}${waiting ? `, ${waiting} waiting for your material` : ''} (${status}).`);
    const trials = earned.pooled.trials;
    return { followed: read.filter((x) => x.verdict === 'FOLLOWED' && !t.waiting.has(x.requirementId)).length, missed,
      unclear: read.filter((x) => x.verdict === 'UNCLEAR' && !t.waiting.has(x.requirementId)).length, waiting, ...(cov.notRead ? { notRead: cov.notRead } : {}),
      labelled: trials ? { right: earned.pooled.confirmed, of: trials } : null, acts: Boolean(t.permissions?.veto.size) };
  } catch (e) {
    if (t.rec.repair?.taste) report.say(`taste repair: ${t.rec.repair.taste.why}.`);
    report.say(`(the taste reader could not run: ${(e as Error).message.split('\n')[0]})`);
    return null;
  }
}

/**
 * A RESTYLE, SAID AS ONE. When the draft keeps most of the sentences of something it was given, it is
 * that text restyled: its structure and narrator came with it, and the voice can only move as far as
 * the sentences did. Said in one line, with the way to a voice: new pieces written from notes.
 */
function reportRestyle(report: RunReport, output: string, material: readonly { name: string; text: string }[]): void {
  const kept = material.map((m) => ({ name: m.name, text: m.text, share: sentencesKept(output, m.text) })).sort((a, b) => b.share - a.share)[0];
  if (!kept || kept.share < 0.5) return;
  report.say(`Restyle of "${kept.name}": ${Math.round(kept.share * 100)}% of its sentences kept nearly as written, so its structure and rhythm came with it. For the voice, write a new piece from notes.`);
  // AN ADDED ARGUMENT IS NOT AN INVENTED FACT, AND NOTHING ELSE CATCHES IT: every sentence with no
  // counterpart in the source is listed for the person to approve or cut before publishing.
  const added = sentencesAdded(output, kept.text);
  if (!added.length) return;
  report.say(`${added.length} sentence(s) have no counterpart in "${kept.name}", which can mean a new argument: check them before publishing (listed in the details).`);
  for (const a of added) report.detail(`    added: "${a.slice(0, 200)}"`);
}

/**
 * What a run says when the budget refused a repair step, or null when it refused none: the stop itself, or a step it
 * refused before the free operator steps that then ran (core/loop/controller.ts), which leave the stop saying something else.
 */
export const budgetStopLine = (c: ControllerRecord | undefined): string | null => {
  if (!c) return null;
  if (c.stoppedBecause.startsWith('the budget')) return `Repair stopped by the budget: ${c.stoppedBecause.replace(/^the budget: /, '')}. Allow more with --cap <usd> or --max-calls <n>.`;
  const refused = c.decisions.map((d) => /^the budget: (.*?); the operators still run/.exec(d.why)?.[1]).find((x) => x !== undefined);
  return refused ? `Repair stopped by the budget: ${refused} (only re-punctuation, which needs no model, ran after it). Allow more with --cap <usd> or --max-calls <n>.` : null;
};

/** What a run says of a passage lifted from the author's examples, at the evaluation's limit and in its words; null under it. */
export const liftedLine = (longest: number, limit: number): string | null =>
  (longest >= limit ? `(a passage is lifted from one of your examples: a run of ${longest} words is shared with one of them (${limit - 1} at most). Rewrite that sentence.)` : null);

/** Copying, text that is not the deliverable, and an output contract that did not reach the provider: said. */
function reportIntegrity(report: RunReport, rec: Invocation, classNote: string | null | undefined, std: Standard | null, L: store.StoreLayout): void {
  if (classNote && std?.requirements.some((q) => q.measurement)) report.detail(`(${classNote})`);
  // THE AUTHOR'S PIECES ARE FOR VOICE, NOT FOR COPYING. The skill serves some of the author's own
  // writing (core/compiler/voice.ts); an output that repeats a long run of it verbatim has lifted it.
  const voice = store.getVoice(L);
  const served = guardPiecesOf(L);
  if (served.length) {
    const overlap = overlapIndex(served, voice?.standardWording ?? [])(formTokensOut(rec.output, served, '')); const lifted = overlap.longestShared;
    if (overlap.standard) report.detail(`(${overlap.standard} six-word run(s) shared with three or more of your pieces: your standard wording, not counted as copying)`);
    // ONE LIMIT, ONE WORDING: the evaluation's (cli/eval-run.ts, `copyLimit`; core/eval/record-build.ts, the lifted entry).
    const line = liftedLine(lifted, copyLimit(voice));
    if (line) report.say(line);
  }
  // Checked on the OUTPUT, never the served bytes — those legitimately contain every marker, and
  // passing them in would report a breach on every invocation.
  const breaches = findOwnershipBreaches(rec.output);
  if (breaches.length) report.say(describeBreaches(breaches));
  const c = rec.delivery.outputContract;
  if (c?.enforced) report.detail(`output contract ${c.artifact} — constrained this generation`);
  else if (c) report.say(`output contract ${c.artifact} — DID NOT REACH THE PROVIDER`);
}

/**
 * The served skill without the lines that state `statements`: a rule's line and the indented lines that
 * belong to it (its "Checked:" line, its record comment), or a move's list item. Matched on the start of
 * each statement, as the renderer writes it.
 */
export function withoutRules(skillMd: string, statements: readonly string[]): string {
  const heads = statements.map((st) => st.trim().slice(0, 60)).filter((h) => h.length >= 12);
  const out: string[] = []; let dropping = false;
  for (const line of skillMd.split('\n')) {
    if (heads.some((h) => line.includes(h))) { dropping = true; continue; }
    if (dropping && /^\s{2,}\S/.test(line)) continue;
    dropping = false;
    out.push(line);
  }
  return out.join('\n');
}

/** Whether the request itself asks for a long or a short answer, in so many words; null when it does not. */
export function requestedLength(task: string): 'LONG' | 'SHORT' | null {
  if (/\b(?:in detail|detailed|in[- ]depth|thorough(?:ly)?|comprehensive|step[- ]by[- ]step|walk me through|explain (?:fully|everything)|long(?:er)? (?:answer|explanation|version))\b/i.test(task)) return 'LONG';
  if (/\b(?:brief(?:ly)?|short(?:er)? (?:answer|version|reply)|one[- ]line(?:r)?|in (?:a|one) sentence|tl;?dr|quick answer|keep it short)\b/i.test(task)) return 'SHORT';
  return null;
}

/**
 * Whether the request states its own output format in so many words ("return only the code block",
 * "just the number", "JSON only", "yes or no"), and the words that said it; null when it does not.
 */
export function requestedFormat(task: string): string | null {
  const m = /\b(?:(?:return|give me|reply with|respond with|output|answer with)\s+(?:only|just)\b[^.?!\n]{0,40}|only (?:the|a|one)\s+(?:code|code block|number|json|sql|command|answer|list|diff|function)\b|just (?:the|a)\s+(?:code|number|json|command|answer|diff)\b|no (?:explanation|prose|commentary|preamble|extra text)\b|json only\b|yes or no\b|one[- ]line answer\b)/i.exec(task);
  return m ? m[0].trim() : null;
}

/**
 * WHAT KIND OF FORMAT A REQUEST STATES. A SHAPE is an output that is not a piece of prose in the author's
 * presentation: code, JSON, SQL, a command, a diff, a number, one line, yes or no, a list or table. Anything
 * else the request says about its format ("return only the post", "no preamble", "just the text") is BARE:
 * it removes what wraps the piece, and the piece keeps the standard.
 */
export function formatShape(words: string): 'SHAPE' | 'BARE' {
  return /\b(?:code|snippet|json|sql|yaml|csv|command|diff|patch|function|number|figure|yes or no|yes\/no|one[- ]line|single line|one sentence|list|bullets?|table|regex)\b/i.test(words) ? 'SHAPE' : 'BARE';
}

/** Observers whose rules shape how an output is presented, not what it says. */
const PRESENTATION = new Set(['PRESENCE', 'OPENING', 'CLOSING', 'PARAGRAPH_LENGTH', 'SENTENCE_LENGTH', 'FRAGMENT_SHARE', 'HEADINGS', 'RHYTHM', 'DISTRIBUTION']);
/** Prose rules about presentation: where a piece starts or ends, its lines, lists, headings, length. */
const PRESENTATION_WORDS = /\b(?:end(?:s|ing)?|clos(?:e|es|ing)|open(?:s|ing)?|start(?:s|ing)?|first line|last line|lines?|bullets?|lists?|headings?|paragraphs?|words? long|length|format|next:)/i;

/** The rules a request that states its own format overrides: measured presentation rules, and prose ones. */
export function presentationRules(requirements: readonly { requirementId: string; statement: string; measurement?: { observer: string } | null }[]): {
  measured: typeof requirements; prose: typeof requirements } {
  return {
    measured: requirements.filter((q) => q.measurement && PRESENTATION.has(q.measurement.observer)),
    prose: requirements.filter((q) => !q.measurement && PRESENTATION_WORDS.test(q.statement)),
  };
}

/**
 * Each listed sentence labelled where it stands; one that cannot be found as written is listed after the text.
 * Found in the text as delivered, before any label is added: as written, or (where its code spans were blanked for the
 * reader) by its words in order inside one line, each word whole. Linear in the text: no pattern is built from it.
 */
/**
 * WHETHER A SPECIFIC TO CHECK IS MARKED IN THE TEXT (`--mark-unverified`), and not only listed beside it. Off by default:
 * the text a run hands back is what gets published, and a "[needs verification]" note in it reached a live site once.
 * What is missing belongs beside the piece (`inferred`, `toCheck`), never in it. (`--no-unsourced-note`, the old way to
 * turn the mark off, is still accepted, and changes nothing now.)
 */
export const markAsked = (): boolean => argv.includes('--mark-unverified') && !argv.includes('--no-unsourced-note');

export function markUnsupported(text: string, listed: readonly string[]): string {
  const MARK = ' [needs verification: not shown in what you supplied]';
  const ends: number[] = []; const rest: string[] = [];
  // Line bounds of the delivered text: a match never runs past one. (Not sentences: a full stop inside code, as in
  // `meta.json`, is no sentence end, and a claim read with its code blanked spans it.)
  const bounds: [number, number][] = [];
  for (const m of text.matchAll(/[^\n]+/g)) bounds.push([m.index, m.index + m[0].length]);
  const isWord = (c: string | undefined): boolean => c !== undefined && /[\p{L}\p{N}_]/u.test(c);
  const wholeAt = (hay: string, needle: string, from: number, until: number): number => {
    for (let i = hay.indexOf(needle, from); i !== -1 && i + needle.length <= until; i = hay.indexOf(needle, i + 1)) {
      if (!isWord(hay[i - 1]) || !isWord(needle[0])) if (!isWord(hay[i + needle.length]) || !isWord(needle[needle.length - 1])) return i;
    }
    return -1;
  };
  for (const c of listed) {
    const claim = c.trim();
    if (!claim) continue;
    const exact = text.indexOf(claim);
    if (exact !== -1) { ends.push(exact + claim.length); continue; }
    const parts = claim.split(/\s{2,}/).map((w) => w.trim()).filter(Boolean);
    let found = -1;
    if (parts.length > 1) {
      for (const [a, b] of bounds) {
        let at = a; let ok = true;
        for (const part of parts) { const i = wholeAt(text, part, at, b); if (i === -1) { ok = false; break; } at = i + part.length; }
        if (ok) { found = at; break; }
      }
    }
    if (found === -1) rest.push(c); else ends.push(found);
  }
  let out = text;
  for (const e of [...new Set(ends)].sort((x, y) => y - x)) out = `${out.slice(0, e)}${MARK}${out.slice(e)}`;
  return rest.length ? `${out.trimEnd()}\n\n---\nNot found in what you supplied (check before you use this):\n${rest.map((c) => `- "${c}"`).join('\n')}` : out;
}

/** The shapes a request can state that code reads exactly: one line, one sentence. Null for any other. */
export function statedShape(format: string): 'line' | 'sentence' | null {
  return /\b(?:one|a single|single)\s+line\b/i.test(format) ? 'line' : /\b(?:one|a single|single)\s+sentence\b/i.test(format) ? 'sentence' : null;
}
/** How a text misses the stated shape (what it found, and how many lines or sentences over), or null when it holds it. */
export function shapeOff(text: string, shape: 'line' | 'sentence'): { detail: string; off: number } | null {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (shape === 'line') return lines.length > 1 ? { detail: `${lines.length} lines, asked for one`, off: lines.length - 1 } : null;
  const sentences = text.replace(/`[^`]*`/g, 'x').split(/(?<=[.!?])\s+(?=\S)/).filter((x) => x.trim());
  return sentences.length > 1 || lines.length > 1 ? { detail: `${sentences.length} sentences, asked for one`, off: Math.max(sentences.length, lines.length) - 1 } : null;
}

/**
 * The steps with what each asks the writer to decide, read once where none was kept: under the standard's hash for the
 * owner's steps, in the inferred method's record for steps read off the pieces. No model, or a reading that did not
 * ground, leaves a step's unit empty, which the brief serves whole (core/method/decision-units.ts, `unitFloor`).
 */
async function withUnits(L: store.StoreLayout, standardHash: string, steps: readonly BriefStep[], stated: boolean): Promise<BriefStep[]> {
  const missing = steps.filter((st) => st.unit === null);
  if (!missing.length || argv.includes('--no-model') || !canReach('discovery')) return [...steps];
  // every step, numbered by its place in the method as the build numbered them, so a dependency ("after step 2") names
  // the step it means; only the missing ones are kept from the reading
  const note = store.getMethod(L)?.text ?? '';
  const under = new Map(stepsOf(note, store.getMethodKeep(L, note)).map((st) => [st.text.trim(), st.under]));
  const input = steps.map((st) => ({ id: String(st.n), text: st.statement, under: under.get(st.statement.trim()) ?? null }));
  const d = await readContext(METHOD_UNITS, { steps: input }, contextReaderClient(), contextReaderModel(), { spentUsd: 0, capUsd: 0.2, maxCalls: 1 });
  if (d.by !== 'model') return [...steps];
  // a step the model read and left unread is kept at the floor, as a build kept it: never read again on every run
  const read = new Map(missing.map((st) => [st.id, d.value[String(st.n)] ?? unitFloor({ id: String(st.n), text: st.statement, under: under.get(st.statement.trim()) ?? null })]));
  if (stated) store.putUnits(L, standardHash, { ...store.getUnits(L, standardHash), ...Object.fromEntries(read) });
  else { const m = store.getInferredMethod(L); if (m) store.setInferredMethod(L, { ...m, steps: m.steps.map((st) => ({ ...st, unit: st.unit ?? read.get(st.id) ?? null })) }); }
  return steps.map((st) => ({ ...st, unit: st.unit ?? read.get(st.id) ?? null }));
}
