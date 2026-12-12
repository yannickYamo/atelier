// A REVIEW NEVER BREAKS A RULE THE DRAFT HELD (cli/direct.ts, `refine`). The self-review returns the whole piece; where
// its piece breaks a rule code holds and the first draft did not, the first draft is delivered, the person is told in one
// line, and the record says the review was not taken, with why. Run through the shipped binary on the scripted backend.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { hostSteps } from '../renderers/agent-skill/render.js';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CLI = resolve('dist/cli/atelier.mjs');
const FX = resolve('tests/fixtures/reaction-case');
const DRAFT = '# The wharf, this week\n\nThe council voted to keep the wharf open. I walked it on Tuesday and counted the boats. Most of them were working boats. That is the part the vote was about.';
const BROKEN = `${DRAFT} It was close — closer than anyone said.`;
/** a contrast the person banned, which the scripted rewriter leaves standing */
const CONTRAST = `${DRAFT} It isn't a harbour, it's a car park.`;
const BETTER = `${DRAFT} The count was forty.`;
const CHECKS = { checks: [
  { id: '1', how: 'judgement', measure: null, source: null, quote: 'No AI tells', means: 'yours to judge' },
  { id: '2', how: 'measure', measure: 'PATTERN_RATE:pattern=EM_DASH,maxPer1000=0', source: null, quote: 'No em dashes', means: 'no em dash' },
  { id: '3', how: 'measure', measure: 'PATTERN_RATE:pattern=NOT_X_ITS_Y,maxPer1000=0', source: null, quote: 'not X, it\'s Y', means: 'no "not X, it\'s Y"' },
  { id: '4', how: 'judgement', measure: null, source: null, quote: 'No named sources', means: 'yours to judge' }] };

let backend: ChildProcess; let port = 0;
beforeAll(async () => {
  if (!existsSync(CLI)) throw new Error(`${CLI} is missing: run \`npm run build\` first.`);
  backend = spawn(process.execPath, [resolve('tests/fixtures/scripted-backend.mjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
  port = await new Promise<number>((ok) => { backend.stdout!.on('data', (d: Buffer) => { const m = /PORT (\d+)/.exec(d.toString()); if (m) ok(Number(m[1])); }); });
}, 60_000);
afterAll(() => { backend.kill(); });

const set = (byTool: Record<string, unknown>): Promise<unknown> => fetch(`http://127.0.0.1:${port}/__set`, { method: 'POST', body: JSON.stringify({ byTool }) });
const session = (): ((...a: string[]) => { code: number; out: string; err: string }) & { proj: string } => {
  const data = mkdtempSync(join(tmpdir(), 'atelier-rev-data-')); const proj = mkdtempSync(join(tmpdir(), 'atelier-rev-proj-'));
  const env = { ...process.env, ATELIER_DATA: data, ATELIER_PROJECT_DIR: proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ATELIER_CONTEXT_READER: 'scripted' };
  const run = (...a: string[]): { code: number; out: string; err: string } => {
    try { return { code: 0, out: execFileSync('node', [CLI, ...a], { encoding: 'utf8', cwd: proj, env, stdio: ['ignore', 'pipe', 'pipe'] }), err: '' }; }
    catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout, err: x.stderr }; }
  };
  return Object.assign(run, { proj });
};
const be = (): string[] => ['--provider', 'openai-compatible', '--base-url', `http://127.0.0.1:${port}`, '--model', 'scripted'];
const jsonOf = (out: string): { output: string; direct?: { review: { ran: boolean; why?: string } } | null } => JSON.parse(out.slice(out.indexOf('{'))) as { output: string; direct?: { review: { ran: boolean; why?: string } } | null };


describe('the self-review and the rules code holds', () => {
  it('a review that breaks the person\'s ban, which the sentence repair does not mend, is not taken: the draft is delivered, said, and on the record', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, CONTRAST] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    await set({ __plain: [DRAFT, CONTRAST], emit_replacements: { rewriteSpans: [] } });
    const r = cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be());
    const j = jsonOf(r.out);
    expect(j.direct, r.out + r.err).toBeTruthy();
    expect(j.output).toBe(DRAFT);
    expect(j.direct?.review.ran).toBe(false);
    expect((j.direct?.review as { broke?: string[] }).broke).toHaveLength(1);
    expect(r.err + r.out).toContain('which the first draft held, so the first draft is delivered');
    // and `atelier run --report` says it beside the piece
    await set({ __plain: [DRAFT, CONTRAST], emit_replacements: { rewriteSpans: [] } });
    const ran = cli('run', 'Write a post on this week\'s news about the wharf.', '--skill', 'post-voice', '--claims', 'pattern', '--no-questions', '--report', ...be());
    expect(ran.out, ran.err).toContain('This is the first draft: the review of it was not used, because it broke a rule the draft held');
  }, 120_000);

  it('a review that breaks a rule the repair does not mend is corrected once on that rule, and kept where the rule then holds', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, CONTRAST] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    // the draft, the review that breaks the ban, then the one correction, which holds it
    await set({ __plain: [DRAFT, CONTRAST, BETTER], emit_replacements: { rewriteSpans: [] } });
    const r = cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be());
    const j = jsonOf(r.out);
    expect(j.output, r.out + r.err).toBe(BETTER);
    expect(j.direct?.review.ran).toBe(true);
    expect(r.err + r.out).not.toContain('so the first draft is delivered');
    const bodies = ((await (await fetch(`http://127.0.0.1:${port}/__log`)).json()) as { bodies: string[] }).bodies;
    const asked = bodies.filter((b) => b.includes('Change the piece so each one holds, with the smallest change that does it.'));
    expect(asked.length).toBeGreaterThanOrEqual(1);
    expect(asked[asked.length - 1]).toContain('It breaks this rule of the author');
  }, 120_000);

  it('a review whose broken sentence the repair mends is kept, with what it added', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, BROKEN] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    await set({ __plain: [DRAFT, BROKEN] });
    const j = jsonOf(cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be()).out);
    expect(j.output).not.toContain('—');
    expect(j.output).toContain('closer than anyone said');
    expect(j.direct?.review).toEqual({ ran: true });
  }, 120_000);

  it('a review that breaks nothing is taken as before', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, BETTER] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    await set({ __plain: [DRAFT, BETTER] });
    const j = jsonOf(cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be()).out);
    expect(j.direct?.review).toEqual({ ran: true });
    expect(j.output).toContain('The count was forty.');
  }, 120_000);
  // THE RULES CODE COUNTS ARE READ ON THE DRAFT FIRST, AND SAID TO THE REVIEW (core/direct/prompt.ts, `countedNote`)
  it('the review is told which counted rules the draft breaks, with what was found, and nothing of the rules it holds; the record keeps the counts', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, BETTER] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    const reviews = async (): Promise<string[]> => ((await (await fetch(`http://127.0.0.1:${port}/__log`)).json()) as { bodies: string[] }).bodies.filter((b) => b.includes('Here is your draft:'));
    // a draft that holds them: named as held, none as broken
    await set({ __plain: [DRAFT, BETTER] });
    const held = jsonOf(cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be()).out);
    const first = (await reviews()).pop() ?? '';
    // only what is broken is named: the rules the draft holds add nothing to what the review is asked
    expect(first).not.toContain('by count');
    const told = (held.direct as unknown as { build?: { counted?: { broken: number; held: number } } }).build?.counted;
    expect(told?.broken).toBe(0);
    expect(told?.held).toBeGreaterThanOrEqual(1);
    // a draft that breaks the ban: named as broken, with what code found, before the review
    await set({ __plain: [CONTRAST, BETTER] });
    const fixed = jsonOf(cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be()).out);
    const second = (await reviews()).pop() ?? '';
    expect(second).toContain('The draft breaks this rule of the author\'s, by count. Make it hold:');
    expect(second).toContain('(found: ');
    expect(fixed.output).toBe(BETTER);
    expect((fixed.direct as unknown as { build?: { counted?: { broken: number } } }).build?.counted?.broken).toBe(1);
  }, 120_000);
  // THREE OUTCOMES, IN THE PERSON'S WORDS (cli/commands/run.ts): the piece is always handed over; the table's own words
  // (Delivery, trusted-fail) stay behind --report.
  it('a piece that breaks a required rule is handed over with the rule in the person\'s words, no verdict word and no table words', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [CONTRAST, CONTRAST], emit_replacements: { rewriteSpans: [] } });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    expect(cli('amend', '--skill', 'post-voice', '--consequence', 'trusted-fail=block,untrusted-fail=block', '--reason', 'a broken ban is to be fixed').code).toBe(0);
    await set({ __plain: [CONTRAST, CONTRAST, CONTRAST, CONTRAST], emit_replacements: { rewriteSpans: [] } });
    const r = cli('run', 'Write a post on this week\'s news about the wharf.', '--skill', 'post-voice', '--claims', 'pattern', '--no-questions', ...be());
    expect(r.code, r.out + r.err).toBe(1);
    expect(r.out.startsWith('# The wharf, this week')).toBe(true);
    expect(r.out).toMatch(/^Not met: /m);
    expect(r.out).toContain('Not right? atelier fix "<what was wrong>"');
    expect(r.out).not.toMatch(/^(Ready|Needs a look|Needs a fix)\b/m);
    expect(r.out).not.toMatch(/BLOCKED|Delivery:|trusted-fail|not for use|held back/);
  }, 120_000);

  it('a clean piece ends with the way to fix it, and nothing else', async () => {
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, DRAFT] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    await set({ __plain: [DRAFT, DRAFT] });
    const r = cli('run', 'Write a post on this week\'s news about the wharf.', '--skill', 'post-voice', '--claims', 'pattern', '--no-questions', ...be());
    expect(r.code, r.out + r.err).toBe(0);
    expect(r.out.startsWith('# The wharf, this week')).toBe(true);
    expect(r.out.trimEnd()).toBe(DRAFT);
    expect(r.out).not.toMatch(/Delivery:|trusted-fail/);
  }, 120_000);
});

describe('the three outcomes, and where a host is told to check', () => {
  it('the installed skill orders the check by its exact command, in its first 2,000 characters, and verify says the outcome first', async () => {
    expect(hostSteps('posts')).toContain('run `atelier verify --skill posts <file>`');
    const cli = session();
    await set({ emit_step_checks: CHECKS, __plain: [DRAFT, DRAFT] });
    expect(cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be()).code).toBe(0);
    const proj = cli.proj;
    const md = readFileSync(join(proj, '.claude', 'skills', 'post-voice', 'SKILL.md'), 'utf8');
    expect(md.slice(0, 2000)).toContain('run `atelier verify --skill post-voice <file>`');
    writeFileSync(join(proj, 'd.md'), DRAFT);
    const v = cli('verify', '--skill', 'post-voice', 'd.md', '--claims', 'pattern');
    expect(v.out, v.err).toMatch(/^(Ready|Needs a look|Needs a fix)\.\n/);
  }, 120_000);
});

describe('what the build says, and the words people type', () => {
  it('a stated step whose written check the examples do not pass is said beside the step, with what was found; `atelier list` shows the skills', async () => {
    const cli = session();
    const SRC = '(text) => { const n = (text.match(/\\bthe\\b/g) || []).length; return { ok: n === 0, detail: n + " places where it says \\"the\\"", spans: [] }; }';
    await set({ emit_step_checks: { checks: [{ id: '1', how: 'written', measure: null, source: SRC, quote: 'No AI tells', means: 'never the word "the"' }, ...CHECKS.checks.slice(1)] }, __plain: [DRAFT, DRAFT] });
    const built = cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be());
    expect(built.code, built.out + built.err).toBe(0);
    expect(built.out).toMatch(/- No AI tells\.\n {6}! Your example may not follow this: \d+ places where it says "the"\. The writer is told the rule; it is yours to judge on each piece\./);
    const listed = cli('list');
    expect(listed.code, listed.err).toBe(0);
    expect(listed.out).toContain('post-voice');
  }, 120_000);
});
