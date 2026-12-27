// tests/atelier-fix-respects-the-ask-e2e.test.ts — `atelier fix` THROUGH THE BINARY: WHAT WAS ASKED IS WHAT HAPPENS, AND WHAT
// DID NOT HAPPEN IS SAID FIRST (27 Dec 2026).
//
// The same 30-sentence piece as tests/atelier-fix-in-place-e2e.test.ts. Four things a field session could not do in seven
// fixes: put one sentence back without rewriting the rest; read from the first line that a change was not made; get a
// sentence that reuses words an earlier fix took out; go back one fix. Against the scripted backend; expected values are
// the fixture's own strings, written out by hand.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as store from '../core/state/store.js';
import { sentencesOf } from '../core/observers/text.js';

const CLI = resolve('dist/cli/atelier.mjs');
const S = Array.from({ length: 30 }, (_, i) => `Barge ${i + 1} carries ${['coal', 'grain', 'timber', 'salt', 'wool', 'brick'][i % 6]} past the mill before ${['dawn', 'noon', 'dusk'][i % 3]} on day ${i + 1}.`);
const PIECE = [S.slice(0, 10).join(' '), S.slice(10, 20).join(' '), S.slice(20).join(' ')].join('\n\n');
const NEW5 = 'Barge 5 now waits at the lock until the evening bell.';
const passage = (s: string): string => JSON.stringify(`THE PASSAGE TO CHANGE\n"""\n${s}`).slice(1, -1);

describe('atelier fix: what was asked is what happens', () => {
  let backend: ChildProcess; let port = 0;
  beforeAll(async () => {
    if (!existsSync(CLI)) throw new Error('build first');
    backend = spawn(process.execPath, [resolve('tests/fixtures/scripted-backend.mjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
    port = await new Promise<number>((ok) => { backend.stdout!.on('data', (d: Buffer) => { const m = /PORT (\d+)/.exec(d.toString()); if (m) ok(Number(m[1])); }); });
  });
  afterAll(() => { backend.kill(); });
  const set = (body: object) => fetch(`http://127.0.0.1:${port}/__set`, { method: 'POST', body: JSON.stringify(body) });
  const setup = async () => {
    const data = mkdtempSync(join(tmpdir(), 'atelier-ask-data-')); const proj = mkdtempSync(join(tmpdir(), 'atelier-ask-proj-'));
    const env = { ...process.env, ATELIER_DATA: data, ATELIER_PROJECT_DIR: proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1', ATELIER_CONTEXT_READER: 'scripted' };
    const cli = (...a: string[]): string => execFileSync('node', [CLI, ...a], { encoding: 'utf8', cwd: proj, env, stdio: ['ignore', 'pipe', 'pipe'] });
    cli('add', '--statement', 'Name the barge in every sentence.', '--kind', 'GENERATIVE', '--applies-when', 'GENERAL', '--materiality', 'PREFERRED');
    cli('ratify-close', '--work-type', 'writing');
    cli('build', '--name', 'barges');
    const be = ['--provider', 'openai-compatible', '--base-url', `http://127.0.0.1:${port}`, '--model', 'scripted', '--claims', 'pattern', '--no-questions', '--no-plan', '--no-taste'];
    await set({ byTool: { emit_piece: { piece: `<work>${PIECE}</work>` } } });
    cli('run', 'Write the barge log for the month.', ...be);
    return { L: { root: data, skillName: 'barges' }, cli, be };
  };
  const latest = (L: store.StoreLayout) => store.listInvocations(L)[0];
  const texts = (t: string): string[] => sentencesOf(t).map((x) => x.text);

  it('"put that sentence back": one sentence is added where it goes, and all thirty others stand word for word', async () => {
    const { L, cli, be } = await setup();
    const FERRY = 'Barge 5 meets the ferry at the weir.';
    await set({ byTool: { emit_fix_scope: { sentences: [], after: 5, whole: false } }, when: [{ contains: passage(S[4]), answer: { reply: `<work>${FERRY}</work>` } }] });
    const shown = cli('fix', 'put the sentence about the ferry back after barge 5. Change nothing else.', ...be);
    const fixed = latest(L);
    expect(texts(fixed.output)).toEqual([...S.slice(0, 5), FERRY, ...S.slice(5)]);
    expect(shown).toContain('Added what you asked after sentence 5; nothing else changed.');
    expect(shown).not.toContain('The whole piece was written again');
    expect(shown).not.toContain('is as it was');
    expect(fixed.fix?.added).toEqual({ after: 5 });
    expect(fixed.fix?.diff).toEqual({ total: 30, changed: 0, outside: 0 });
    expect(fixed.fix?.spans).toEqual([{ before: S[4], after: `${S[4]} ${FERRY}` }]);
  });

  it('one of two asked changes not made: the first line says so, before anything that was changed', async () => {
    const { cli, be } = await setup();
    await set({ byTool: { emit_fix_scope: { sentences: [5, 17], whole: false } },
      when: [{ contains: passage(S[4]), answer: { reply: `<work>${NEW5}</work>` } }, { contains: passage(S[16]), answer: { reply: `<work>${S[16]}</work>` } }] });
    const shown = cli('fix', 'barges 5 and 17 should wait at the lock', ...be);
    const first = '1 of the 2 passages your words are about was changed; 1 could not be, and stands as before (why is below).';
    expect(shown).toContain(first);
    expect(shown.indexOf(first)).toBeLessThan(shown.indexOf('Changed 1 of 30 sentences'));
    expect(shown).toContain('Sentence 17, which your words are about, is as it was: the rewrite left it word for word.');
  });

  it('every asked change made: no such line', async () => {
    const { cli, be } = await setup();
    await set({ byTool: { emit_fix_scope: { sentences: [5], whole: false } }, when: [{ contains: passage(S[4]), answer: { reply: `<work>${NEW5}</work>` } }] });
    expect(cli('fix', 'barge 5 should wait at the lock', ...be)).not.toContain('passages your words are about');
  });

  it('a sentence that reuses words an earlier fix took out is written, and said: an earlier fix never vetoes a later one', async () => {
    const { L, cli, be } = await setup();
    await set({ byTool: { emit_fix_scope: { sentences: [5], whole: false } }, when: [{ contains: passage(S[4]), answer: { reply: `<work>${NEW5}</work>` } }] });
    cli('fix', 'barge 5 should wait at the lock', ...be);
    expect(latest(L).fix?.removed).toEqual(['Barge 5 carries wool past the', 'before noon on day 5']);
    // the person does not quote the old wording; the writer needs it both times it is asked
    const WANTED = 'Barge 5 carries wool past the lock and then waits.';
    await set({ byTool: { emit_fix_scope: { sentences: [5], whole: false } }, when: [{ contains: passage(NEW5), answer: { reply: `<work>${WANTED}</work>` } }] });
    const shown = cli('fix', 'say what barge 5 carries as well', ...be);
    const second = latest(L);
    expect(texts(second.output)[4]).toBe(WANTED);
    expect(shown).toContain('Wording an earlier fix took out is back, because what you asked now brought it: "Barge 5 carries wool past the".');
    expect(shown).not.toContain('is as it was');
    expect(second.fix?.restored).toEqual(['Barge 5 carries wool past the']);
    // it is the person's again: the next fix keeps out only "before noon on day 5" and what this fix itself replaced
    // ("Barge 5 now waits at the lock until the evening bell"): two stretches, not three
    await set({ byTool: { emit_fix_scope: { sentences: [17], whole: false } }, when: [{ contains: passage(S[16]), answer: { reply: '<work>Barge 17 drifts by the weir at first light.</work>' } }] });
    expect(cli('fix', 'barge 17 should drift', ...be)).toContain('Nothing earlier fixes of this piece took out (2 stretch(es)) came back.');
  });

  it('a fix reads its piece against what was given, as a run does: what the reader was not sure of is shown, and nothing is changed for it', async () => {
    const { L, cli, be } = await setup();
    await set({ byTool: { emit_fix_scope: { sentences: [5], whole: false },
      emit_stronger: { found: [], notGiven: [], unsure: [{ sentence: NEW5, says: 'until the evening bell', given: '', how: 'a time nothing gave' }] } },
      when: [{ contains: passage(S[4]), answer: { reply: `<work>${NEW5}</work>` } }] });
    const shown = cli('fix', 'barge 5 should wait at the lock', ...be);
    expect(shown).toContain(`To check: "${NEW5}" (not in what you gave)`);
    expect(texts(latest(L).output)[4]).toBe(NEW5);
  });

  it('--undo goes back one fix, shows that version, and the next fix is made from it', async () => {
    const { L, cli, be } = await setup();
    const original = latest(L).invocationId;
    await set({ byTool: { emit_fix_scope: { sentences: [5], whole: false } }, when: [{ contains: passage(S[4]), answer: { reply: `<work>${NEW5}</work>` } }] });
    expect(cli('fix', 'barge 5 should wait at the lock', ...be)).toContain('To go back to the version before: atelier fix --undo.');
    const undone = cli('fix', '--undo');
    expect(undone).toContain('Back to the version before your last fix.');
    expect(undone).toContain(S[4]);
    expect(undone).not.toContain(NEW5);
    await set({ byTool: { emit_fix_scope: { sentences: [17], whole: false } }, when: [{ contains: passage(S[16]), answer: { reply: '<work>Barge 17 drifts by the weir at first light.</work>' } }] });
    cli('fix', 'barge 17 should drift', ...be);
    const next = latest(L);
    expect(next.fix?.from).toBe(original);
    expect(texts(next.output)[4]).toBe(S[4]);
    // back past the first run there is nothing: said, exit 1, nothing changed
    cli('fix', '--undo');
    let said = '';
    try { cli('fix', '--undo'); } catch (e) { said = String((e as { stdout?: string }).stdout); }
    expect(said).toContain('Nothing to undo: the last result was not made by `atelier fix`.');
  });
});
