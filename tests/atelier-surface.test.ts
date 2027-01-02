// tests/atelier-surface.test.ts — THE CODE A DEFAULT RUN CAN REACH ONLY GOES DOWN, AND SO DOES THE NUMBER OF MODEL READINGS.
//
// Every defect a person met lived in code a run could reach. So the reach of the two front doors is a number held
// here: the files and lines reached by value imports from the writer (cli/direct.ts) and from the check
// (cli/commands/verify.ts). A change that raises either fails; a change that deletes lowers the number in the same
// commit. The count of exported model readings is held the same way: a new reading retires one.

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SOURCE = ['cli', 'core', 'adapters', 'providers', 'renderers'];

/** The relative modules a file imports for their values: `import type` and `export type` carry no code. */
function valueImports(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const out: string[] = [];
  for (const m of text.matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^'"`;]*?\sfrom\s+)?['"](\.{1,2}\/[^'"]+)['"]/gm)) out.push(m[1]);
  for (const m of text.matchAll(/\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) out.push(m[1]);
  return out.flatMap((spec) => {
    const base = resolve(dirname(file), spec).replace(/\.m?js$/, '');
    const hit = [`${base}.ts`, `${base}.mts`, join(base, 'index.ts')].find((p) => existsSync(p));
    return hit ? [hit] : [];
  });
}

/** Every source file reached from `entry`, itself included, with the lines they hold. */
export function reach(entry: string): { files: number; lines: number } {
  const seen = new Set<string>(); const todo = [resolve(ROOT, entry)];
  while (todo.length) { const f = todo.pop()!; if (seen.has(f)) continue; seen.add(f); todo.push(...valueImports(f)); }
  let lines = 0; for (const f of seen) lines += readFileSync(f, 'utf8').split('\n').length;
  return { files: seen.size, lines };
}

const sourceFiles = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? sourceFiles(p) : /\.m?ts$/.test(n) ? [p] : []; });

/** Exported model readings: a constant typed `Reading<…>` or a function that returns one. */
export function readings(): string[] {
  return SOURCE.flatMap((d) => sourceFiles(join(ROOT, d))).flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/^export (?:const (\w+)\s*:\s*Reading<|function (\w+)\([^)]*\)\s*:\s*Reading<)/gm)].map((m) => `${relative(ROOT, f)}:${m[1] ?? m[2]}`));
}

// THE HELD NUMBERS. Lower them in the commit that deletes. A rise is the owner's decision, named in its commit:
// 17 Nov 2026, +2 lines on verify's side: the person's stated purpose reaches the writer.
// 19 Nov 2026, +20 and +12 (owner's go): with --style-review, the draft is read against the author's pieces by another model.
// 20 Nov 2026, +1 file and +147 lines, +5 on verify's side (owner's order): --voice-select, what a request takes of the pieces.
// 23 Nov 2026, +2 and +2 (owner's order): a fix in place is told what was asked of the piece before (the record's fix.earlier).
// 24 Nov 2026, -5 and +16 on verify's side (owner's order, the intent-first pass): the lines under a piece a run hands over.
// 24 Nov 2026, +31, and +1 file and +132 lines on verify's side (owner's rulings, same pass): the card in the installed skill, enter takes the suggestion, the material's wording kept where asked.
// 25 Nov 2026, +31 and +16 (owner's order, delight pass and its audit fixes): what the agent writes in one sentence; the brief shows what is settled, each open question asked once.
// 25 Nov 2026 (owner's go, voice repairs): the direct writer no longer cuts a long paragraph in code.
// 25 Nov 2026 (owner's go, same pass): a line the author repeats in their pieces is kept as written; on the direct writer a borrowed fact is dropped, not kept as an assumption.
// 25 Nov 2026 (owner's go, same pass): ATELIER_QUOTES_TO_WRITER=1, off until blind pairs, lets the writer quote what the notes quote.
// 25 Nov 2026 (owner's ruling, same pass): a paragraph length is layout, not taste: on the default run it guides the writer and never holds the piece.
// 26 Nov 2026 (owner's go, closing round): in Claude Code the skill asks before it writes.
// 9 Dec 2026 (owner's go, the story question): +1 file, +133 lines and +23 on verify's side, and one reading (story-follow-up): the author is asked for a moment they lived, a thin answer gets one follow-up, a piece with none is written without a made-up one, and one line under the piece says so.
// 9 Dec 2026 (owner's go, same feature): +22: how the author writes is read in a call per kind, so the author's answers and method steps are read at all.
// 9 Dec 2026 (owner's go, the story as told): +1 file, +97 lines and +15 on verify's side, and one reading (strength-read, Opus): where the author gave their story, the writer adds nothing to it, and each sentence that says more than they gave is listed under the piece.
// 10 Dec 2026, +52 lines for direct and +7 for verify. Draft revision, brief-stated intent, word targets and their run records.
// 10 Dec 2026: provider-aware routing, attempt accounting, deadlines, and stage telemetry.
// 11 Dec 2026 (owner's go, built as theirs): +109 lines and +23 on verify's side, no new reading: the pieces decide how the piece is built, the draft's build is counted against theirs, the person's words reach the writer whole, the stated length is read from the brief and corrected once.
// 11 Dec 2026 (owner's go, same day): a reviewed piece that breaks a rule is corrected once on that rule before the first draft is taken; the author's past is written only where they gave it.
// 11 Dec 2026 (owner's "execute" on the checks plan): +26 lines and +16 on verify's side, no new reading: the rules code counts are read on the draft and said to the review.
// 12 Dec 2026 (owner's go, "fix everything"): +49 lines and +2 on verify's side, no new reading: a passage standing word for word in three or more of the pieces is counted, the piece-route reading says whether it is of the page, and one that is stays out of what the writer reads.
// 12 Dec 2026 (the owner's go): +13 lines and +2 on verify's side, one reading made smaller: the story reading of the delivered piece reads only the paragraphs changed since the draft's.
// 14 Dec 2026 (the owner's go): +15 lines and +3 on verify's side. Where no story was given and enough else was, the delivered piece is read once against what was given and each sentence that says more is listed under it; the same request starts from the same pieces; what was understood is said back at a terminal with or without an open question.
// 16 Dec 2026 (the owner's go, first shot): +1 file, +81 lines and +2 on verify's side, and one reading (notes-as-facts). Long notes written as prose reach the writer as their facts; a stretch copied from them is no longer the review's to mend; the author's rate of "isn't X, it's Y" is held on a build with a method too, and told to the writer.
// 16 Dec 2026 (the owner's go, close-out): +17 lines. Fitting the length only cuts, never pads; sentence length is said at both ends, each with the other as its brake.
// 16 Dec 2026 (the owner's go, close-out pass 2): +1 file, +103 lines, +8 on verify's side, and one reading (mend-given). What the claim reading finds is mended once from what was given and kept only where the reading then finds nothing; a short brief with facts in it is read too; the record keeps how draft, review and piece read.
// 17 Dec 2026 (the owner's go, evidence pass): +47 lines and +14 on verify's side, no new reading. A draft cut off at its token limit is written once more with twice the room and the stop is on the record; a run that stops says what it spent; a step of the method past what the writer is shown of it is told as a rule; a brief of any length is read against what was given, what it says not to name included; only a sentence against what was given is mended.
const HELD = {
// 17 Dec 2026 (closing pass, the owner's go): +25 lines and +17 on verify's side, no new reading. A long piece gets the time and calls its checks need (they had been refused once the draft and review spent the default), and a claim reading that could not run is said under the piece.
// 18 Dec 2026 (field feedback): +5 lines. The claim reading starts on the piece as reviewed, beside the checks of names and figures, and the wait is said; planned work said as done is named to the review.
// 27 Dec 2026 (the owner's go, after a field run): +11 lines on both sides, no new reading and no new check. A reading on a model that always thinks is sent room for the thinking above its answer (it was cut off and reported as a reader that failed), and a sentence carrying the person's own notes is never dropped as talk of the piece's making.
// 27 Dec 2026 (the owner's go, after the retest): +17 lines and +9 on verify's side, no new reading. What the claim reading hesitated over is kept and shown beside the notes' words (code had discarded it, and with it everything an editor then caught by hand); a rule not met quotes the passage found.
// 27 Dec 2026 (the owner's go, release 1.2.1): +3 lines and +6 on verify's side, no new reading. A claim reader that fails during a check says the failure alone; its standing stays with the full account.
// 28 Dec 2026 (the owner's go, release 1.2.2, after a field run of a 4,000-word piece): +123 lines and +83 on verify's side, no new reading. The piece is saved as drafted and as reviewed and a stopped run starts from it; what a run is doing is shown as it happens; a call ends at the run's deadline; the judgement reading gets the calls its rules need; one rule for a stated length.
// 2 Jan 2027 (the owner's go): +8 lines on each side, no new reading and no model call. One sentence to the writer on the author's comparisons (core/direct/prompt.ts), with the blind reading that led to it.
  'cli/direct.ts': { files: 148, lines: 35632 },
  'cli/commands/verify.ts': { files: 123, lines: 30917 },
} as const;
const READINGS_HELD = 43;

describe('the code a default run can reach only goes down', () => {
  it.each(Object.entries(HELD))('%s reaches no more than it did', (entry, held) => {
    const now = reach(entry);
    expect(now.files, `files reached from ${entry}`).toBeLessThanOrEqual(held.files);
    expect(now.lines, `lines reached from ${entry}`).toBeLessThanOrEqual(held.lines);
  });
  it('the held numbers are the present ones: a deletion lowers them in its own commit', () => {
    for (const [entry, held] of Object.entries(HELD)) expect(reach(entry)).toEqual(held);
  });
});

describe('a new model reading retires one', () => {
  it('the count of exported readings does not rise', () => {
    const now = readings();
    expect(now.length, now.join('\n')).toBeLessThanOrEqual(READINGS_HELD);
  });
});
