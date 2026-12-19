// THE CALLS A PIECE COSTS ONLY GO DOWN. A default run that needs no correction makes the calls listed below, in this
// order, and no other. A change that adds a call to a piece that needed none fails here; a change that removes one
// lowers the list in its own commit. A piece that breaks a rule the writer mends in the review costs the same calls:
// what code counts on the draft is said to the one review, never mended by a call of its own.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CLI = resolve('dist/cli/atelier.mjs');
const FX = resolve('tests/fixtures/reaction-case');
const DRAFT = '# The wharf, this week\n\nThe council voted to keep the wharf open. I walked it on Tuesday and counted the boats. Most of them were working boats. That is the part the vote was about.';
const CONTRAST = `${DRAFT} It isn't a harbour, it's a car park.`;
const BETTER = `${DRAFT} The count was forty.`;
const CHECKS = { checks: [
  { id: '1', how: 'judgement', measure: null, source: null, quote: 'No AI tells', means: 'yours to judge' },
  { id: '2', how: 'measure', measure: 'PATTERN_RATE:pattern=EM_DASH,maxPer1000=0', source: null, quote: 'No em dashes', means: 'no em dash' },
  { id: '3', how: 'measure', measure: 'PATTERN_RATE:pattern=NOT_X_ITS_Y,maxPer1000=0', source: null, quote: 'not X, it\'s Y', means: 'no "not X, it\'s Y"' },
  { id: '4', how: 'judgement', measure: null, source: null, quote: 'No named sources', means: 'yours to judge' }] };
/** the calls of a piece that needs no correction, in order: three readings, the draft, the one review, the claim reading, the style reading */
// 17 Dec 2026 (the owner's go, evidence pass): +1, the claim reading on a short brief. Under 200 characters a brief went
// unread; read on ten briefs of 29 to 99 characters, every slip planted against one was found (12 of 12), at about $0.01.
const HELD = ['emit_request_latitude', 'emit_piece_route', 'emit_editor_questions', 'writer', 'writer', 'emit_stronger', 'emit_style_read'];

let backend: ChildProcess; let port = 0;
beforeAll(async () => {
  if (!existsSync(CLI)) throw new Error(`${CLI} is missing: run \`npm run build\` first.`);
  backend = spawn(process.execPath, [resolve('tests/fixtures/scripted-backend.mjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
  port = await new Promise<number>((ok) => { backend.stdout!.on('data', (d: Buffer) => { const m = /PORT (\d+)/.exec(d.toString()); if (m) ok(Number(m[1])); }); });
}, 60_000);
afterAll(() => { backend.kill(); });

const set = (body: Record<string, unknown>): Promise<unknown> => fetch(`http://127.0.0.1:${port}/__set`, { method: 'POST', body: JSON.stringify(body) });
const bodies = async (): Promise<string[]> => ((await (await fetch(`http://127.0.0.1:${port}/__log`)).json()) as { bodies: string[] }).bodies;
const kind = (b: string): string => (JSON.parse(b) as { tools?: { function?: { name?: string } }[] }).tools?.[0]?.function?.name ?? 'writer';
const be = (): string[] => ['--provider', 'openai-compatible', '--base-url', `http://127.0.0.1:${port}`, '--model', 'scripted'];

describe('the calls a piece costs', () => {
  it('a piece that needs no correction, and one whose broken rule the review mends, make the held calls and no other', async () => {
    const data = mkdtempSync(join(tmpdir(), 'atelier-calls-data-')); const proj = mkdtempSync(join(tmpdir(), 'atelier-calls-proj-'));
    const env = { ...process.env, ATELIER_DATA: data, ATELIER_PROJECT_DIR: proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ATELIER_CONTEXT_READER: 'scripted' };
    const cli = (...a: string[]): string => execFileSync('node', [CLI, ...a], { encoding: 'utf8', cwd: proj, env, stdio: ['ignore', 'pipe', 'pipe'] });
    await set({ byTool: { emit_step_checks: CHECKS, __plain: [DRAFT, BETTER] } });
    cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be());
    const run = async (script: Record<string, unknown>): Promise<{ calls: string[]; output: string }> => {
      await set(script); const from = (await bodies()).length;
      const out = cli('invoke', '--skill', 'post-voice', 'Write a post on this week\'s news about the wharf.', '--claims', 'pattern', '--json', ...be());
      return { calls: (await bodies()).slice(from).map(kind), output: (JSON.parse(out.slice(out.indexOf('{'))) as { output: string }).output };
    };
    const clean = await run({ byTool: { __plain: [DRAFT, BETTER] } });
    expect(clean.calls).toEqual(HELD);
    // the draft breaks a ban; the writer mends it where the review names it: the same calls, and the rule holds
    const mended = await run({ byTool: { __plain: [CONTRAST, CONTRAST, CONTRAST], emit_replacements: { rewriteSpans: [] } }, when: [{ contains: 'The draft breaks this rule', answer: { text: BETTER } }] });
    expect(mended.output).toBe(BETTER);
    expect(mended.calls).toEqual(HELD);
  }, 120_000);
});
