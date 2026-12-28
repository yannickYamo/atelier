// tests/atelier-run-not-lost-e2e.test.ts — A RUN THAT IS STOPPED HAS LOST NOTHING (28 Dec 2026).
//
// Through the binary, against the scripted backend made slow: the piece is saved the moment it is drafted; a run killed
// outright leaves it, `atelier fix` says where it is, and the same request run again starts from it without asking the
// writer for a draft; a run asked to stop records what it has and hands it over; and what the run is doing is shown as
// it happens, also where nobody is at a terminal. Expected values are the fixture's own strings.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as store from '../core/state/store.js';

const CLI = resolve('dist/cli/atelier.mjs');
const FX = resolve('tests/fixtures/reaction-case');
const PIECE = '# The wharf, this week\n\nThe council voted to keep the wharf open. I walked it on Tuesday and counted the boats. Most of them were working boats. That is the part the vote was about.';
const OTHER = '# Another piece\n\nThis is another piece altogether, which must not be used.';
const ASK = 'Write a post on this week\'s news about the wharf.';
const CHECKS = { checks: [{ id: '1', how: 'judgement', measure: null, source: null, quote: 'No AI tells', means: 'yours to judge' }] };

describe('a run that is stopped has lost nothing', () => {
  let backend: ChildProcess; let port = 0;
  beforeAll(async () => {
    if (!existsSync(CLI)) throw new Error('build first');
    backend = spawn(process.execPath, [resolve('tests/fixtures/scripted-backend.mjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
    port = await new Promise<number>((ok) => { backend.stdout!.on('data', (d: Buffer) => { const m = /PORT (\d+)/.exec(d.toString()); if (m) ok(Number(m[1])); }); });
  });
  afterAll(() => { backend.kill(); });
  const set = (body: object) => fetch(`http://127.0.0.1:${port}/__set`, { method: 'POST', body: JSON.stringify(body) });
  const plainCalls = async (): Promise<number> => ((await (await fetch(`http://127.0.0.1:${port}/__log`)).json()) as { bodies: string[] }).bodies.filter((b) => !(JSON.parse(b) as { tools?: unknown[] }).tools?.length).length;
  const setup = async () => {
    const data = mkdtempSync(join(tmpdir(), 'atelier-lost-data-')); const proj = mkdtempSync(join(tmpdir(), 'atelier-lost-proj-'));
    const env = { ...process.env, ATELIER_DATA: data, ATELIER_PROJECT_DIR: proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ATELIER_CONTEXT_READER: 'scripted' };
    const cli = (...a: string[]) => spawnSync('node', [CLI, ...a], { encoding: 'utf8', cwd: proj, env });
    const be = ['--provider', 'openai-compatible', '--base-url', `http://127.0.0.1:${port}`, '--model', 'scripted'];
    await set({ byTool: { emit_step_checks: CHECKS, __plain: [PIECE] } });
    const built = cli('new', join(FX, 'voice'), '--method', join(FX, 'rules.md'), '--name', 'post-voice', '--yes', '--latitude', 'creative', ...be);
    if (built.status !== 0) throw new Error(built.stderr);
    const L = { root: data, skillName: 'post-voice' };
    const args = ['run', ASK, '--skill', 'post-voice', '--claims', 'pattern', '--no-questions', ...be];
    /** Start a run in a process group of its own and resolve once its stream says the draft was saved. */
    const start = () => {
      const child = spawn('node', [CLI, ...args], { cwd: proj, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = ''; let err = '';
      child.stdout.setEncoding('utf8').on('data', (d: string) => { out += d; });
      const saved = new Promise<void>((ok) => { child.stderr.setEncoding('utf8').on('data', (d: string) => { err += d; if (/draft written, \d+ words: saved/.test(err)) ok(); }); });
      const closed = new Promise<number>((ok) => { child.on('close', (code) => { ok(code ?? -1); }); });
      return { child, saved, closed, out: () => out, err: () => err };
    };
    return { L, cli, be, args, start };
  };
  const before = (L: store.StoreLayout): number => store.listInvocations(L).length;

  it('killed outright after the draft: the piece is on disk, fix says where, and the same request starts from it', async () => {
    const { L, cli, be, args, start } = await setup(); const had = before(L);
    // the draft comes at once; every prose call after it (the review) takes a minute
    await set({ byTool: { __plain: [PIECE] }, slow: { __plain: 60_000, __plainSkip: 1 } });
    const run = start();
    await run.saved;
    process.kill(-run.child.pid!, 'SIGKILL');
    await run.closed;
    expect(before(L)).toBe(had);
    const left = store.getUnfinished(L);
    expect(left?.stage).toBe('draft');
    expect(left?.text).toBe(PIECE);
    const fix = cli('fix', 'shorter', ...be);
    expect(fix.status).not.toBe(0);
    expect(fix.stderr).toContain('the last run was stopped before it finished');
    expect(fix.stderr).toContain(store.unfinishedPath(L));
    // the same request again, the backend at its usual speed: no draft is asked for, and the run is recorded
    await set({ byTool: { __plain: [OTHER] } });
    const calls = await plainCalls();
    const again = cli(...args);
    expect(again.stderr).toContain('the last run of this request was stopped before it finished');
    expect(again.stdout + again.stderr).not.toContain('atelier: ');
    // one prose call at most (the review of the saved draft), where a run from nothing makes two
    expect(await plainCalls() - calls).toBeLessThanOrEqual(1);
    expect(before(L)).toBe(had + 1);
    expect(store.getUnfinished(L)).toBeNull();
  }, 120_000);

  it('asked to stop while the review is in flight: the run records the piece it has and hands it over', async () => {
    const { L, start } = await setup(); const had = before(L);
    await set({ byTool: { __plain: [PIECE] }, slow: { __plain: 60_000, __plainSkip: 1 } });
    const run = start();
    await run.saved;
    const at = Date.now();
    run.child.kill('SIGTERM');
    await run.closed;
    expect(Date.now() - at).toBeLessThan(30_000);
    expect(run.out()).toContain('That is the part the vote was about.');
    expect(run.err()).toContain('stopping: saving the piece as it stands');
    const recs = store.listInvocations(L);
    expect(recs).toHaveLength(had + 1);
    expect(recs[0].output).toBe(PIECE);
    expect(store.getUnfinished(L)).toBeNull();
  }, 120_000);

  it('Ctrl-C at a terminal reaches the front door and the engine at once, and is passed on again: still one stop, and the piece is recorded', async () => {
    const { L, start } = await setup(); const had = before(L);
    await set({ byTool: { __plain: [PIECE] }, slow: { __plain: 60_000, __plainSkip: 1 } });
    const run = start();
    await run.saved;
    // the whole group, as a terminal does it
    process.kill(-run.child.pid!, 'SIGINT');
    await run.closed;
    expect(run.out()).toContain('That is the part the vote was about.');
    expect(store.listInvocations(L)).toHaveLength(had + 1);
    expect(store.listInvocations(L)[0].output).toBe(PIECE);
  }, 120_000);

  it('what the run is doing is shown as it happens, with nobody at a terminal', async () => {
    const { cli, args } = await setup();
    await set({ byTool: { __plain: [PIECE] } });
    const r = cli(...args);
    expect(r.status).toBe(0);
    const said = r.stderr.split('\n');
    expect(said).toContain('writing the draft');
    expect(said.some((l) => /^draft written, \d+ words: saved$/.test(l))).toBe(true);
    expect(said).toContain('checking your rules, and the names and figures against what you gave');
    // the mark that carries a progress line from the engine is never shown
    expect(said.some((l) => l.startsWith('~ '))).toBe(false);
  }, 120_000);
});
