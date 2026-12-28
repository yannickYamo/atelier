// THE DIRECT WRITER (cli/direct.ts): the author's pieces of the kind asked for, the material, the task, a draft as prose,
// one self-review, and the person's own rules and corrections where there are some. The parts that decide what the
// writer reads are tested as functions (which pieces, what fits, what a reading may answer, what each turn says, what a
// person's edit teaches); the run is tested through the shipped binary on the scripted backend: what each call carried,
// what the record says, and the ways out of it (`--pipeline legacy`, `--no-review`, a test run). Then `atelier keep`:
// a kept piece is written from first, and the sentences the person changed are shown to the next review as theirs.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync, spawn, type ChildProcess, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as store from '../core/state/store.js';
import { getEval } from '../core/state/eval-store.js';
import { SAID_UNREAD } from '../core/eval/wording.js';
import { catalogueOf, withinBudget, lexicalOrder, titleOf } from '../core/direct/pieces.js';
import { PIECE_ROUTE, voiceOnly } from '../core/direct/route.js';
import { piecesBlock, taskBlock, reviewAsk, rulesBlock, EDITS_SHOWN, RULES_SHOWN, DIRECT_POINTS_NOTE, ANSWERS_HEAD, VOICE_ONLY_NOTE } from '../core/direct/prompt.js';
import { editPairs, correctionsOf, sentencesOf, MAX_PAIRS, type KeptPiece } from '../core/direct/kept.js';
import { directWhyNot, builtPieces } from '../cli/direct.js';
import { NO_STORY_NOTE, STORY_AS_TOLD_NOTE } from '../core/direct/questions.js';
import { argv } from '../cli/runtime.js';
import type { StandardVersion } from '../core/state/canonical-state.js';
import type { Voice } from '../core/compiler/voice.js';

// ── THE PIECES ────────────────────────────────────────────────────────────────────────────────────────────────────
describe('the catalogue and what fits', () => {
  it('kept pieces come first, a piece held twice is listed once, and ids follow the order', () => {
    const c = catalogueOf([{ text: '# A\n\nbuilt one', request: ' asked A ' }, { text: '# B\n\nbuilt two', request: null }], [{ text: '# B\n\nbuilt  two', request: 'kept B' }]);
    expect(c.map((p) => [p.id, titleOf(p.text), p.kept, p.request])).toEqual([['p1', 'B', true, 'kept B'], ['p2', 'A', false, 'asked A']]);
  });
  it('the first piece in the order is taken whole whatever its length; the rest only as they fit; unknown ids are skipped', () => {
    const c = catalogueOf([{ text: 'x'.repeat(500), request: null }, { text: 'y'.repeat(300), request: null }, { text: 'z'.repeat(100), request: null }]);
    expect(withinBudget(c, ['p1', 'p9', 'p2', 'p3', 'p1'], 200).map((p) => p.id)).toEqual(['p1']);
    expect(withinBudget(c, ['p2', 'p3', 'p1'], 450).map((p) => p.id)).toEqual(['p2', 'p3']);
    expect(withinBudget(c, ['p9'], 450)).toEqual([]);
  });
  it('the floor ranks by the request\'s rare words: a word every piece holds decides nothing', () => {
    const c = catalogueOf([
      { text: '# Notes apps compared\n\nObsidian against Bear, the sync and the export, side by side.', request: null },
      { text: '# Why I quit\n\nThe sync was the reason, and the reason was me.', request: null },
      { text: '# On sync\n\nEvery sync tool fails the same way.', request: null }]);
    expect(lexicalOrder(c, 'Compare Obsidian and Bear for sync')[0]).toBe('p1');
  });
});

describe('which pieces a request is written from: a reading, grounded', () => {
  const pieces = catalogueOf([{ text: '# One\n\na', request: null }, { text: '# Two\n\nb', request: 'a comparison' }]);
  const input = { request: 'Compare two tools', material: '', pieces };
  it('one piece or none leaves nothing to choose: decided by code', () => {
    expect(PIECE_ROUTE.decide?.({ ...input, pieces: pieces.slice(0, 1) })).toEqual({ order: ['p1'], kind: null });
    expect(PIECE_ROUTE.decide?.(input)).toBeNull();
  });
  it('an id not in the catalogue is dropped, a repeat once; nothing grounded is no answer', () => {
    expect(PIECE_ROUTE.ground({ asks_for: ' a comparison ', pieces: ['p9', 'p2', 'p2', 'p1'] }, input)).toEqual({ order: ['p2', 'p1'], kind: 'a comparison' });
    expect(PIECE_ROUTE.ground({ asks_for: 'x', pieces: ['p9'] }, input)).toBeNull();
    expect(PIECE_ROUTE.ground({ asks_for: 'x' }, input)).toBeNull();
  });
  it('the length the request states is the reading\'s words, found in the request; a quote not there is no reading of it', () => {
    const asked = { ...input, request: 'Compare the 500 words I pasted with Bear, in about 2,000 words.' };
    expect(PIECE_ROUTE.ground({ asks_for: 'x', pieces: ['p1'], length: 'about 2,000 words' }, asked)).toEqual({ order: ['p1'], kind: 'x', length: 'about 2,000 words' });
    expect(PIECE_ROUTE.ground({ asks_for: 'x', pieces: ['p1'], length: null }, asked)).toEqual({ order: ['p1'], kind: 'x', length: null });
    expect(PIECE_ROUTE.ground({ asks_for: 'x', pieces: ['p1'], length: 'about 3,000 words' }, asked)).toEqual({ order: ['p1'], kind: 'x' });
  });
  it('the catalogue it reads names each piece by title, opening and the request it answered; never a piece whole', () => {
    const long = catalogueOf([{ text: `# Long\n\n${'word '.repeat(400)}TAIL`, request: null }, { text: '# Two\n\nb', request: 'a comparison' }]);
    const p = PIECE_ROUTE.prompt({ ...input, pieces: long });
    expect(p).toContain('Title: Long'); expect(p).toContain('Request it answered: a comparison');
    expect(p).not.toContain('TAIL');
  });
});

// ── WHAT EACH TURN SAYS ───────────────────────────────────────────────────────────────────────────────────────────
describe('what the writer and the review are sent', () => {
  const pieces = catalogueOf([{ text: '# A post\n\nThe body.', request: 'Write "a" post' }]);
  it('the pieces whole, with the request each answered; the material and the task apart', () => {
    const s = piecesBlock(pieces);
    expect(s).toContain('<piece n="1" request="Write \'a\' post">\n# A post\n\nThe body.\n</piece>');
    const t = taskBlock({ material: [{ name: 'notes', text: ' the notes ' }], task: ' the task ' });
    expect(t).toContain('<material name="notes">\nthe notes\n</material>');
    expect(t).toContain('How the piece is written comes from the author\'s pieces above.');
    expect(t).toContain('<task>\nthe task\n</task>');
  });
  it('the author\'s own rules only where they stated some, at most RULES_SHOWN, and the review is told to hold them', () => {
    expect(rulesBlock([])).toBe(''); expect(rulesBlock(undefined)).toBe('');
    const many = Array.from({ length: RULES_SHOWN + 5 }, (_, i) => `Rule ${i + 1}.`);
    const b = rulesBlock(many);
    expect(b).toContain('- Rule 1.'); expect(b).toContain(`- Rule ${RULES_SHOWN}.`); expect(b).not.toContain(`- Rule ${RULES_SHOWN + 1}.`);
    expect(taskBlock({ material: [], task: 't', rules: ['No em dashes.'] })).toContain('<rules>\n- No em dashes.\n</rules>');
    expect(reviewAsk('d', { material: [], rules: ['No em dashes.'] })).toContain('anything that breaks one of the author\'s rules');
    expect(reviewAsk('d', { material: [] })).not.toContain('rules');
  });
  it('the review sees the draft, what it must come from, and the person\'s corrections as theirs, at most EDITS_SHOWN', () => {
    const edits = Array.from({ length: EDITS_SHOWN + 2 }, (_, i) => ({ before: `Old ${i}.`, after: i === 0 ? '' : `New ${i}.` }));
    const r = reviewAsk(' the draft ', { material: [{ name: 'n', text: 't' }], edits });
    expect(r).toContain('<draft>\nthe draft\n</draft>');
    expect(r).toContain('Fix anything they would not write, any figure, name or story that does not come from the material and the task, and any claim made stronger than these support (work given as planned, in progress, tried or built to do something said as done or as what it does; a hedge or a limit dropped). Change only what needs changing; leave the rest of the draft as it is.');
    expect(r).toContain('- "Old 0." was cut'); expect(r).toContain('- "Old 1." became "New 1."');
    expect(r).not.toContain(`Old ${EDITS_SHOWN}.`);
    expect(reviewAsk('d', { material: [] })).toContain('that does not come from the task, and any claim made stronger than it supports (work given as planned, in progress, tried or built to do something said as done or as what it does; a hedge or a limit dropped).');
  });
});

// ── WHAT A PERSON'S EDIT TEACHES ──────────────────────────────────────────────────────────────────────────────────
describe('the edits read off a kept piece: by code, sentence by sentence', () => {
  const delivered = 'We shipped the new sync engine today. It is faster in every way. Thanks to the team for the push. More soon.';
  it('a text kept as delivered teaches nothing', () => { expect(editPairs(delivered, delivered)).toEqual([]); });
  it('one sentence for one between unchanged neighbours is that sentence changed, however few words it kept', () => {
    const kept = 'We shipped the new sync engine today. It cut sync time from 9 seconds to 2 on my laptop. Thanks to the team for the push. More soon, and try it.';
    expect(editPairs(delivered, kept)).toEqual([
      { before: 'It is faster in every way.', after: 'It cut sync time from 9 seconds to 2 on my laptop.' },
      { before: 'More soon.', after: 'More soon, and try it.' }]);
  });
  it('a sentence cut is cut; a sentence added is no pair; several for several are paired by shared words', () => {
    expect(editPairs(delivered, 'We shipped the new sync engine today. It is faster in every way. More soon.')).toEqual([{ before: 'Thanks to the team for the push.', after: '' }]);
    expect(editPairs(delivered, `${delivered} Try it tonight.`)).toEqual([]);
    expect(editPairs('Intro. One thing about sync speed. Unrelated filler line. Outro.', 'Intro. A thing about sync speed today. Outro.'))
      .toEqual([{ before: 'One thing about sync speed.', after: 'A thing about sync speed today.' }, { before: 'Unrelated filler line.', after: '' }]);
  });
  it('a heading and a list item are sentences of their own, and the pairs stop at MAX_PAIRS', () => {
    expect(sentencesOf('# Title\n- one item\n- two item\n\nA line. Another.')).toEqual(['# Title', '- one item', '- two item', 'A line.', 'Another.']);
    const long = Array.from({ length: MAX_PAIRS + 5 }, (_, i) => `Sentence number ${i} here.`).join(' ');
    expect(editPairs(long, 'Nothing alike at all.').length).toBe(MAX_PAIRS);
  });
  it('the corrections the review is shown: the newest kept piece\'s first', () => {
    const k = (at: string, before: string): KeptPiece => ({ id: at, at, request: null, text: '', from: null, edits: [{ before, after: '' }] });
    expect(correctionsOf([k('2026-01-01', 'old'), k('2026-03-01', 'new')], 1)).toEqual([{ before: 'new', after: '' }]);
  });
});

// ── WHAT A REQUEST TAKES OF THE PIECES ────────────────────────────────────────────────────────────────────────────
// A person who brings their own draft and asks for it "in the same voice" wants how the author sounds, never how their
// piece is built: with one golden, its section order was a rule every piece was checked by, and the writer copied its form.
describe('what a request takes of the author\'s pieces: the whole of how they write, or their voice only', () => {
  const pieces = [{ id: 'p1', text: '# Field notes\n\nWe measured first.', request: null, kept: false }];
  const req = 'rewrite my notes in the same voice';
  it('with the selector a single piece is still read, and the reading is asked what the request takes', () => {
    expect(PIECE_ROUTE.decide({ request: req, material: '', pieces, select: true })).toBeNull();
    expect(PIECE_ROUTE.decide({ request: req, material: '', pieces })).not.toBeNull();
    expect(PIECE_ROUTE.prompt({ request: req, material: '', pieces, select: true })).toContain('"takes"');
    expect(PIECE_ROUTE.prompt({ request: req, material: '', pieces })).not.toContain('"takes"');
  });
  it('voice only stands on the request\'s own words; anything else is the whole', () => {
    const x = { request: req, material: '', pieces, select: true };
    expect(PIECE_ROUTE.ground({ asks_for: 'a rewrite', pieces: ['p1'], length: null, takes: 'voice', takes_quote: 'in the same voice' }, x)).toMatchObject({ takes: 'voice', takesQuote: 'in the same voice' });
    expect(PIECE_ROUTE.ground({ asks_for: 'a rewrite', pieces: ['p1'], length: null, takes: 'voice', takes_quote: 'words it never said' }, x)?.takes).toBe('whole');
    expect(PIECE_ROUTE.ground({ asks_for: 'a rewrite', pieces: ['p1'], length: null, takes: 'whole', takes_quote: null }, x)?.takes).toBe('whole');
    expect(PIECE_ROUTE.floor(x).takes).toBeUndefined();
  });
  it('voice only: the structure rules read off the pieces are set aside; the person\'s own rules and every other rule held', () => {
    const r = (id: string, observer: string | null, provenance = 'DISCOVERED'): unknown => ({ requirementId: id, statement: `rule ${id}`, provenance, measurement: observer ? { observer, params: {} } : null });
    const std = { requirements: [r('shape', 'SHAPE'), r('heads', 'HEADINGS'), r('mine', 'HEADINGS', 'EXPERT_STATED'), r('hedge', 'HEDGE_RATE')] } as unknown as StandardVersion;
    const v = voiceOnly(std);
    expect(v.setAside).toEqual([{ id: 'shape', statement: 'rule shape' }, { id: 'heads', statement: 'rule heads' }]);
    expect(v.std.requirements.map((q) => q.requirementId)).toEqual(['mine', 'hedge']);
  });
});

// ── WHICH PATH A RUN TAKES ────────────────────────────────────────────────────────────────────────────────────────
describe('which path a run takes (directWhyNot), with no flag on the command line', () => {
  const std = { requirements: [], latitude: { level: 'GROUNDED' } } as unknown as StandardVersion;
  const voice = { wholePieces: [{ text: '# A\n\nbody', request: null }] } as unknown as Voice;
  const base = { voice, std, contract: false, strict: false };
  const withArgs = <T>(args: string[], f: () => T): T => { argv.push(...args); try { return f(); } finally { argv.splice(argv.length - args.length, args.length); } };
  it('a skill built from pieces, nothing else asked: direct', () => { expect(directWhyNot(base)).toBeNull(); });
  it('what only the compiled path can hold takes it, and says why', () => {
    expect(directWhyNot({ ...base, contract: true })).toMatch(/output contract/);
    expect(directWhyNot({ ...base, std: null })).toMatch(/no standard/);
    expect(directWhyNot({ ...base, strict: true })).toMatch(/strict delivery/);
    expect(directWhyNot({ ...base, shortForm: true })).toMatch(/short piece/);
    // a request held strict ("use only these figures") stays direct: its figures are held by the claim check at that level
    expect(directWhyNot({ ...base, held: 'STRICT' })).toBeNull();
    // a skill built from one example writes from it
    expect(directWhyNot({ ...base, voice: null, exemplar: { text: '# Memo\n\nbody' } })).toBeNull();
    expect(builtPieces(null, { text: '# Memo\n\nbody', request: 'Write the pricing memo.' })).toEqual([{ text: '# Memo\n\nbody', request: 'Write the pricing memo.' }]);
    expect(builtPieces(voice, { text: 'ignored' })).toEqual([{ text: '# A\n\nbody', request: null }]);
    // a skill held strict is written the direct way too, its checks held at that level
    expect(directWhyNot({ ...base, std: { ...std, latitude: { level: 'STRICT' } } as unknown as StandardVersion })).toBeNull();
    expect(directWhyNot({ ...base, voice: { ...voice, form: 'REPLY' } as unknown as Voice })).toMatch(/answers/);
    expect(directWhyNot({ ...base, voice: null })).toMatch(/none of the author's pieces/);
  });
  it('--pipeline direct overrides a strict skill and a reply skill, never strict delivery or a short piece', () => {
    withArgs(['--pipeline', 'direct'], () => {
      expect(directWhyNot({ ...base, held: 'STRICT' })).toBeNull();
      expect(directWhyNot({ ...base, voice: { ...voice, form: 'REPLY' } as unknown as Voice })).toBeNull();
      expect(directWhyNot({ ...base, strict: true })).toMatch(/strict delivery/);
      expect(directWhyNot({ ...base, shortForm: true })).toMatch(/short piece/);
    });
  });
  it('an unknown pipeline is refused before anything else is read; legacy and the compiled flags take the compiled path', () => {
    withArgs(['--pipeline', 'fast'], () => { expect(() => directWhyNot({ ...base, contract: true })).toThrow(/--pipeline takes direct or legacy/); });
    withArgs(['--pipeline', 'legacy'], () => { expect(directWhyNot(base)).toMatch(/--pipeline legacy/); });
    for (const f of ['--candidate', '--correcting', '--fix-of', '--corrections-of', '--moves', '--deep']) withArgs([f], () => { expect(directWhyNot(base), f).not.toBeNull(); });
    withArgs(['--drafts=3'], () => { expect(directWhyNot(base)).toMatch(/--drafts is read by the compiled path/); });
  });
});

// ── THROUGH THE BINARY ────────────────────────────────────────────────────────────────────────────────────────────
const CLI = resolve('dist/cli/atelier.mjs');
let backend: ChildProcess; let port = 0;
const url = (): string => `http://127.0.0.1:${port}`;
const BACKEND = (): string[] => ['--provider', 'openai-compatible', '--base-url', url(), '--model', 'scripted'];
const setBackend = (payload: unknown): Promise<Response> => fetch(`${url()}/__set`, { method: 'POST', body: JSON.stringify(payload) });
interface Body { tools?: { function?: { name?: string } }[]; messages: { role: string; content: string }[]; max_tokens?: number }
const bodies = async (): Promise<Body[]> => ((await (await fetch(`${url()}/__log`)).json()) as { bodies: string[] }).bodies.map((b) => JSON.parse(b) as Body);
const textOf = (b: Body): string => b.messages.map((m) => m.content).join('\n');
/** The prose calls (no tool) served since `from` log entries: the log keeps every call of the backend's life. */
const plainSince = async (from: number): Promise<Body[]> => (await bodies()).slice(from).filter((b) => !b.tools?.length);
const mark = async (): Promise<number> => (await bodies()).length;

const COMPARE = (n: number): string => `# Obsidian against Bear, round ${n}\n\nI ran both for a month on the same notes. Obsidian keeps plain files; Bear keeps a database you cannot open. Sync on Bear was faster, export on Obsidian was honest.\n\n## Where each one wins\n\nBear wins on the phone. Obsidian wins the day you leave. That is the whole trade, and I would make it again.\n`;
const ESSAY = '# Why I stopped chasing tools\n\nFor years I changed notes apps every spring, as if the next one would make me think better. It never did. The habit was the problem, and the habit was mine.\n\nWhat changed was small: I stopped reading launch posts. The notes stayed where they were, and so did I.\n';
const PERSONA = { points: [{ aspect: 'close', description: 'Closes on a short plain sentence.', frequency: 'OFTEN', quote: 'That is the whole trade.' }] };

interface Seed { data: string; proj: string; run: (...a: string[]) => { code: number; out: string } }
const seed = (files: Readonly<Record<string, string>>, extraEnv: Readonly<Record<string, string>> = {}): Seed => {
  const data = mkdtempSync(join(tmpdir(), 'atelier-direct-data-')); const proj = mkdtempSync(join(tmpdir(), 'atelier-direct-proj-'));
  for (const [name, text] of Object.entries(files)) { mkdirSync(join(proj, name, '..'), { recursive: true }); writeFileSync(join(proj, name), text); }
  const env: NodeJS.ProcessEnv = { ...process.env, ATELIER_DATA: data, ATELIER_PROJECT_DIR: proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1', ...extraEnv };
  delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN;
  if (!extraEnv.ATELIER_CONTEXT_READER) delete env.ATELIER_CONTEXT_READER;
  const run = (...a: string[]): { code: number; out: string } => {
    try { return { code: 0, out: execFileSync('node', [CLI, ...a], { encoding: 'utf8', cwd: proj, env, stdio: ['ignore', 'pipe', 'pipe'] }) }; }
    catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: x.stdout + x.stderr }; }
  };
  return { data, proj, run };
};
interface Direct { version: string; asked: string; from: number; pieces: { id: string; title: string; kept: boolean }[]; route: { by: string; kind: string | null }; effort: string; review: { ran: boolean; why?: string }; corrections: number }
interface Out { output: string; invocationId: string; direct?: Direct | null; eval?: unknown; certificate?: unknown }
const jsonOf = (out: string): Out => JSON.parse(out.slice(out.indexOf('\n{') + 1, out.lastIndexOf('\n}') + 2)) as Out;
const FILES = { 'posts/compare-1.md': COMPARE(1), 'posts/compare-2.md': COMPARE(2), 'posts/essay.md': ESSAY, 'notes.md': 'Notes: Logseq is local-first and free; Craft is paid and syncs through its own cloud.' };
const DRAFT = '# Logseq against Craft\n\nA first draft.';
/** A field the request states, in its own words. */
const STATED_REQ = { statedIn: 'request', quote: 'Compare Logseq and Craft', ask: null, options: [], default: null };
const REVIEWED = '# Logseq against Craft\n\nI ran both for a week on the same notes. Logseq is local-first and free. Craft is paid and syncs through its own cloud. That is the whole trade.';

describe('a run through the binary, written the direct way', () => {
  beforeAll(async () => {
    if (!existsSync(CLI)) throw new Error(`${CLI} is missing: run \`npm run build\` first.`);
    backend = spawn(process.execPath, [resolve('tests/fixtures/scripted-backend.mjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
    port = await new Promise<number>((ok) => { backend.stdout!.on('data', (d: Buffer) => { const m = /PORT (\d+)/.exec(d.toString()); if (m) ok(Number(m[1])); }); });
  }, 60_000);
  afterAll(() => { backend.kill(); });

  it('hashtags past the author\'s own count are removed; a request that speaks of hashtags, for or against, has none removed and is told the count', async () => {
    const s = await built();
    const TAGGED = `${REVIEWED}\n\n#notes #apps`;
    await setBackend({ byTool: { __plain: [DRAFT, TAGGED] } });
    const plain = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--claims', 'pattern', ...BACKEND());
    expect(plain.out).toContain('Hashtags removed (2)');
    await setBackend({ byTool: { __plain: [DRAFT, TAGGED] } });
    const spoken = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes. No hashtags.', '--claims', 'pattern', ...BACKEND());
    expect(spoken.out).not.toContain('Hashtags removed');
    expect(spoken.out).toContain('Hashtags left in (2): your pieces carry none, and your request speaks of hashtags, so none was removed.');
  }, 120_000);

  it('a reading that could not be made is said, and the record says the reader of specifics failed', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CLAIMS: 'model', ATELIER_CLAIMS_MODEL: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    // the reader of specifics answers with nothing it can use
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_specifics: { nonsense: true } } });
    const r = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', ...BACKEND());
    expect([0, 1], r.out).toContain(r.code);
    expect(r.out).toContain("(the editor's questions were not read: the reading could not be grounded in the material; none is asked)");
    expect(r.out).toContain('(the reader that traces each specific to what you gave could not run; a pattern check read the piece instead');
    const rec = store.listInvocations({ root: s.data, skillName: 'posts' }).at(-1);
    expect(rec?.settings?.claim?.degraded).toBe(true);
  }, 120_000);

  it('the claim reader reads the delivered piece once: nothing is cut on this path, so a second read buys nothing', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CLAIMS: 'model', ATELIER_CLAIMS_MODEL: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_specifics: { specifics: [] } } });
    const m0 = await mark();
    const r = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', ...BACKEND());
    expect([0, 1], r.out).toContain(r.code);
    expect(jsonOf(r.out).direct).toBeTruthy();
    const reads = (await bodies()).slice(m0).filter((b) => b.tools?.some((t) => t.function?.name === 'emit_specifics'));
    expect(reads.length).toBe(1);
  }, 120_000);

  // THE PERSON'S ANSWERS ARE THEIRS, SAID SO TO THE CLAIM READER: labelled and ahead of the material, a fact given in an
  // answer is cited to the answer.
  it('the claim reader is told what the person answered before the draft, as their own words, ahead of the material', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CLAIMS: 'model', ATELIER_CLAIMS_MODEL: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_specifics: { specifics: [] } } });
    const m0 = await mark();
    s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--answers', 'proof=I ran both for a week', '--json', ...BACKEND());
    const read = (await bodies()).slice(m0).find((b) => b.tools?.some((t) => t.function?.name === 'emit_specifics'));
    const t = read ? textOf(read) : '';
    expect(t).toContain(ANSWERS_HEAD);
    expect(t.indexOf('I ran both for a week')).toBeGreaterThan(t.indexOf(ANSWERS_HEAD));
    expect(t.indexOf(ANSWERS_HEAD)).toBeLessThan(t.indexOf('Logseq is local-first'));
  }, 120_000);

  it('a count in words the claim reader missed is still listed beside the piece', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CLAIMS: 'model', ATELIER_CLAIMS_MODEL: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const COUNTED = `${REVIEWED} We moved eleven or twelve teams over to it.`;
    await setBackend({ byTool: { __plain: [DRAFT, COUNTED], emit_specifics: { specifics: [] } } });
    const r = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', ...BACKEND());
    const j = jsonOf(r.out) as Out & { toCheck: unknown };
    expect(JSON.stringify(j.toCheck)).toContain('We moved eleven or twelve teams over to it.');
  }, 120_000);

  // MATERIAL WRITTEN AS FINISHED SENTENCES IS FACTS, NOT A VOICE: a README given with a request set the piece's voice and
  // its phrases came through whole. The writer is told it is points to write from, and stretches copied from it are found.
  it('material in finished sentences is served as points, and a stretch copied from it is found on the record', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const README = 'Logseq keeps every note as a plain file on your own disk, forever. Craft keeps your notes in its own cloud and charges for sync.';
    const s = seed({ ...FILES, 'readme.md': README }, {});
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const COPYING = `${REVIEWED} Logseq keeps every note as a plain file on your own disk.`;
    await setBackend({ byTool: { __plain: [COPYING, COPYING] } });
    const m0 = await mark();
    const j = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'readme=readme.md', '--json', '--claims', 'pattern', ...BACKEND()).out) as Out & { copied?: { runs: number } };
    expect(textOf((await plainSince(m0))[0])).toContain(DIRECT_POINTS_NOTE);
    expect(j.copied?.runs ?? 0).toBeGreaterThan(0);
  }, 120_000);

  // FOUR WAYS THE DEFAULT RUN FAILED QUIETLY (audit of 9 Nov), each held through the binary.
  const ASKS = (id: string): Record<string, unknown> => ({ statedIn: 'NONE', quote: null, ask: `What is the ${id}?`, options: ['first', 'second'], default: 'first' });
  const EDITOR = { fields: { point: ASKS('point'), goal: ASKS('goal'), record: { statedIn: 'NONE', quote: null, ask: 'What will you name?', options: [] }, reader: ASKS('reader') } };
  const built = async (files: Record<string, string> = FILES): Promise<ReturnType<typeof seed>> => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(files);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    return s;
  };
  it('a review that answers with a remark is not the piece: the first draft is delivered, and the record says the review did not run', async () => {
    const s = await built();
    await setBackend({ byTool: { __plain: [REVIEWED, 'No changes needed.'] } });
    const j = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', ...BACKEND()).out);
    expect(j.output).toBe(REVIEWED);
    expect(j.direct?.review).toEqual({ ran: false, why: 'its reply was not the piece (3 words against the draft\'s 32)' });
  }, 120_000);
  it('a draft cut off at its token limit is written once more with twice the room, and the stop is on the record; a second stop ends the run with what it spent', async () => {
    const s = await built();
    const ask = 'Compare Logseq and Craft for my notes in about 300 words.';
    let from = await mark();
    await setBackend({ cutNext: { __plain: 1 }, byTool: { __plain: [DRAFT, REVIEWED] } });
    const j = jsonOf(s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=notes.md', '--json', ...BACKEND()).out) as Out & { direct: { cutShort: { stage: string; limit: number; again: number }[] } };
    expect(j.output).toBe(REVIEWED);
    const sent = (await plainSince(from)).map((b) => b.max_tokens);
    // the cut draft, the draft again at twice its limit, then the review
    expect(sent[1]).toBe(sent[0]! * 2);
    expect(j.direct.cutShort).toEqual([expect.objectContaining({ stage: 'draft', limit: sent[0], again: sent[1] })]);
    // the stopped call is paid for and counted: three prose calls on the run's ledger
    expect(getEval({ root: s.data, skillName: 'posts' }, j.invocationId)?.spend?.find((l) => l.purpose === 'writing')?.calls).toBe(3);
    // stopped twice: the run ends, says so, and says what it spent
    from = await mark();
    await setBackend({ cutNext: { __plain: 2 }, byTool: { __plain: [DRAFT, REVIEWED] } });
    const twice = s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=notes.md', '--json', ...BACKEND());
    expect(twice.code).not.toBe(0);
    expect(twice.out).toMatch(/stopped at the \d+-token limit/);
    // the record of a run that stopped says what it spent and how long it ran
    const head = JSON.parse(twice.out.slice(0, twice.out.indexOf('\n'))) as { state: string; costUsd: number; durationMs: number };
    expect(head).toMatchObject({ state: 'ERROR', costUsd: expect.any(Number), durationMs: expect.any(Number) });
    expect((await plainSince(from)).length).toBe(2);
  }, 180_000);
  it('a draft cut off under a limit the person set is written again within it, at low effort; a limit on the run\'s calls or spend is not passed to write it again', async () => {
    const s = await built();
    let from = await mark();
    await setBackend({ cutNext: { __plain: 1 }, byTool: { __plain: [DRAFT, REVIEWED] } });
    const j = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--max-tokens', '4000', ...BACKEND()).out) as Out & { direct: { cutShort: { limit: number; again: number }[] } };
    expect((await plainSince(from)).map((b) => b.max_tokens)).toEqual([4000, 4000, 4000]);
    expect(j.direct.cutShort).toEqual([expect.objectContaining({ limit: 4000, again: 4000 })]);
    // a limit that admits the cut draft and not a second prose call: the draft is not sent again, and the run stops
    // (the scripted backend bills nothing, so the run's call limit stands in for its dollar cap: both are held where every call is paid)
    const before = (await bodies()).slice(from).findIndex((b) => !b.tools?.length);
    from = await mark();
    await setBackend({ cutNext: { __plain: 1 }, byTool: { __plain: [DRAFT, REVIEWED] } });
    const capped = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--max-calls', String(before + 1), ...BACKEND());
    expect(capped.code).not.toBe(0);
    expect((await plainSince(from)).length).toBe(1);
  }, 180_000);
  it('a long piece gets the calls its checks need unless the person set them; a claim reading that could not run is said under the piece', async () => {
    const s = await built();
    type Lim = Out & { direct: { limits: { maxCalls: number; remainingMs: number } } };
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const long = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes in about 2,450 words.', '--with', 'notes=notes.md', '--json', ...BACKEND()).out) as Lim;
    // widened by the top of the stated range, a little above 2,450 words
    expect(long.direct.limits.maxCalls).toBeGreaterThanOrEqual(27);
    expect(long.direct.limits.remainingMs).toBeGreaterThan(360_000);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const set = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes in about 2,450 words.', '--with', 'notes=notes.md', '--json', '--max-calls', '18', '--timeout-ms', '200000', ...BACKEND()).out) as Lim;
    expect(set.direct.limits.maxCalls).toBe(18);
    expect(set.direct.limits.remainingMs).toBeLessThanOrEqual(200_000);
    // the claim reading answers with nothing usable: the piece is handed over, and the line under it says it was not checked
    await setBackend({ emptyNext: { emit_stronger: 2 }, byTool: { __plain: [DRAFT, REVIEWED] } });
    const unread = s.run('run', 'Compare Logseq and Craft for my notes.', '--skill', 'posts', '--with', 'notes=notes.md', ...BACKEND());
    expect(unread.out).toContain(SAID_UNREAD);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_stronger: { found: [], notGiven: [], unsure: [] } } });
    const m0 = (await bodies()).length;
    const read = s.run('run', 'Compare Logseq and Craft for my notes, read.', '--skill', 'posts', '--with', 'notes=notes.md', ...BACKEND());
    expect(read.out).not.toContain(SAID_UNREAD);
    // read as soon as the review is in, and not again on a piece nothing changed after it
    expect((await bodies()).slice(m0).filter((b) => b.tools?.[0]?.function?.name === 'emit_stronger')).toHaveLength(1);
  }, 240_000);
  it('an answer belongs to the request and its notes: the same request over other notes is not told it', async () => {
    const s = await built({ ...FILES, 'other.md': 'Notes: Bear is paid and syncs through iCloud; Obsidian is free and local.' });
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const ask = 'Compare the two for my notes.';
    const a = jsonOf(s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=notes.md', '--answers', 'point=local files outlive every tool', '--json', ...BACKEND()).out) as Out & { answers: { id: string; answer: string }[] };
    expect(a.answers).toEqual([{ id: 'point', answer: 'local files outlive every tool' }]);
    // an answered question is no longer listed as one to ask
    expect(((a as unknown as { questions: { id: string }[] }).questions).some((q) => q.id === 'point')).toBe(false);
    // the same request and notes again: the answer is still theirs
    const again = jsonOf(s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=notes.md', '--json', ...BACKEND()).out) as Out & { answers: { id: string; answer: string }[] };
    expect(again.answers).toEqual([{ id: 'point', answer: 'local files outlive every tool' }]);
    // the same words asked over other notes: another piece, and nothing settled for it
    const m0 = await mark();
    const b = jsonOf(s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=other.md', '--json', ...BACKEND()).out) as Out & { answers: unknown[] };
    expect(b.answers).toEqual([]);
    expect(JSON.stringify((await bodies()).slice(m0))).not.toContain('local files outlive every tool');
  }, 180_000);
  it('atelier run says the questions nobody answered before the piece, with their options and how to answer', async () => {
    const s = await built();
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    // both streams, the questions being on the other one
    const env: NodeJS.ProcessEnv = { ...process.env, ATELIER_DATA: s.data, ATELIER_PROJECT_DIR: s.proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1' };
    delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; delete env.ATELIER_CONTEXT_READER;
    const both = (...a: string[]): { out: string; err: string } => { const x = spawnSync('node', [CLI, ...a], { encoding: 'utf8', cwd: s.proj, env }); return { out: x.stdout, err: x.stderr }; };
    const r = both('run', 'Compare Logseq and Craft for my notes.', '--skill', 'posts', '--with', 'notes=notes.md', ...BACKEND());
    // on the other stream, before the piece; the piece is still the only thing on stdout
    expect(r.err).toContain('Only you can say these; the writer decided them this time:');
    expect(r.err).toContain('  - point: What is the point? (a) first; b) second)');
    expect(r.err).toContain('  - record: What will you name?\n');
    expect(r.err).toContain('  To answer, run again with --answers "point=<letter or your words>,goal=<letter or your words>,record=<your words>".');
    expect(r.out).not.toContain('Only you can say');
    // the closing checks take minutes on a long piece: the wait is said on the other stream, never in the piece
    // the closing checks take minutes on a long piece: the engine says the wait on its other stream (atelier invoke, an
    // agent), never in the piece; atelier run keeps its own stream to the outcome
    const engine = both('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', ...BACKEND());
    expect(engine.err).toContain('~ reading the piece against what you gave');
    expect(engine.out).not.toContain('(checking the piece');
    expect(r.err).not.toContain('(checking the piece');
    const answered = both('run', 'Compare Logseq and Craft for my notes.', '--skill', 'posts', '--with', 'notes=notes.md', '--answers', 'point=a,goal=b,record=Our two shutdowns', ...BACKEND());
    expect(answered.err).not.toContain('Only you can say');
  }, 180_000);
  // AT A TERMINAL THE QUESTIONS COME BEFORE THE DRAFT, IN ONE RUN. Run under a real pseudo-terminal (`script`), since the
  // whole point is what happens when a person is there; skipped where `script -qec` is not to be had (macOS, Windows).
  const pty = process.platform === 'linux' && spawnSync('script', ['-qec', 'true', '/dev/null']).status === 0;
  it.skipIf(!pty)('atelier run at a terminal asks the editor\'s questions before it writes, and the answers reach the writer', async () => {
    const s = await built();
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const m0 = await mark();
    const env: NodeJS.ProcessEnv = { ...process.env, ATELIER_DATA: s.data, ATELIER_PROJECT_DIR: s.proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1' };
    delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; delete env.ATELIER_CONTEXT_READER;
    const cmd = ['node', CLI, 'run', '"Compare Logseq and Craft for my notes."', '--skill', 'posts', '--with', 'notes=notes.md', ...BACKEND()].join(' ');
    const r = spawnSync('script', ['-qec', cmd, '/dev/null'], { encoding: 'utf8', cwd: s.proj, env, input: 'b\nfiles I can open in ten years\njust write it\n' });
    expect(r.status, r.stdout).toBe(0);
    const seen = r.stdout.replace(/\r/g, '');
    const asked = seen.indexOf('What is the point?'); const wrote = seen.indexOf('writing…'); const piece = seen.indexOf(REVIEWED.slice(0, 40));
    expect(asked).toBeGreaterThan(-1);
    expect(wrote).toBeGreaterThan(asked);
    expect(piece).toBeGreaterThan(wrote);
    // nothing is listed after the fact: the person was asked, and "just write it" was their answer to the rest
    expect(seen).not.toContain('Only you can say');
    // what was read is shown first, one prompt per open question
    expect(seen).toContain('What is the point?');
    // what they typed reached the writer
    expect(JSON.stringify((await bodies()).slice(m0))).toContain('files I can open in ten years');
  }, 180_000);
  it.skipIf(!pty)('the keyboard closed at a question (Ctrl-D) still writes the piece', async () => {
    const s = await built();
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const env: NodeJS.ProcessEnv = { ...process.env, ATELIER_DATA: s.data, ATELIER_PROJECT_DIR: s.proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1' };
    delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; delete env.ATELIER_CONTEXT_READER;
    const cmd = ['node', CLI, 'run', '"Compare Logseq and Craft for my notes."', '--skill', 'posts', '--with', 'notes=notes.md', ...BACKEND()].join(' ');
    const r = spawnSync('script', ['-qec', cmd, '/dev/null'], { encoding: 'utf8', cwd: s.proj, env, input: '\x04' });
    expect(r.status, r.stdout).toBe(0);
    expect(r.stdout.replace(/\r/g, '')).toContain(REVIEWED.slice(0, 40));
  }, 180_000);
  it('a descriptor to ask on that is not there never ends a run', async () => {
    const s = await built();
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const r = spawnSync('node', [CLI, 'run', 'Compare Logseq and Craft for my notes.', '--skill', 'posts', '--with', 'notes=notes.md', ...BACKEND()],
      { encoding: 'utf8', cwd: s.proj, input: '', env: { ...process.env, ATELIER_DATA: s.data, ATELIER_PROJECT_DIR: s.proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ATELIER_ASK_FD: '3' } });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain(REVIEWED.slice(0, 40));
  }, 180_000);
  it('a length the request states and the piece misses is listed beside it; one it meets is not', async () => {
    const s = await built();
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const j = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes, in about 2,000 words.', '--with', 'notes=notes.md', '--json', ...BACKEND()).out) as Out & { inferred: { kind: string; what: string; settled: string }[] };
    expect(j.inferred.filter((i) => i.kind === 'length')).toEqual([{ kind: 'length', what: 'the request asks for 2,000 words', settled: '32 words written, too short', add: 'atelier fix "make it 2,000 words"' }]);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const ok = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes, in under 100 words.', '--with', 'notes=notes.md', '--json', ...BACKEND()).out) as Out & { inferred: { kind: string }[] };
    expect(ok.inferred.filter((i) => i.kind === 'length')).toEqual([]);
  }, 180_000);

  // THE FLAGS OF THE DEFAULT RUN, each held to what it says (cli/help.ts): the effort asked, how much writing is shown,
  // and the work form the build is told, which decides whether a run writes directly at all.
  it('--effort is the effort the piece is written at, and a value it does not take is refused; --piece-chars caps the pieces shown', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const low = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--json', '--claims', 'pattern', '--effort', 'low', ...BACKEND()).out);
    expect(low.direct?.effort).toBe('low');
    expect(low.direct?.pieces.length).toBe(3);
    const bad = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--claims', 'pattern', '--effort', 'turbo', ...BACKEND());
    expect(bad.code).not.toBe(0);
    expect(bad.out).toMatch(/--effort takes low, medium, high, xhigh, max; got "turbo"/);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    // a cap smaller than any piece still shows one: the first the reading chose
    const one = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--json', '--claims', 'pattern', '--piece-chars', '10', ...BACKEND()).out);
    expect(one.direct?.pieces.length).toBe(1);
    expect(one.direct?.from).toBe(3);
  }, 120_000);
  it('--work-form says the work form as given: document writes directly, reply is recorded as replies, another value is refused', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES);
    const wrong = s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', '--work-form', 'memo', ...BACKEND());
    expect(wrong.code).not.toBe(0);
    expect(wrong.out).toMatch(/--work-form takes reply or document/);
    const built = s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', '--work-form', 'document', ...BACKEND());
    expect(built.code, built.out).toBe(0);
    expect(built.out).toMatch(/Work form: documents, as you said\./);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    expect(jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--json', '--claims', 'pattern', ...BACKEND()).out).direct).toBeTruthy();
    const replies = seed(FILES);
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const r = replies.run('new', 'posts', 'answer messages in my voice', '--name', 'posts', '--work-form', 'reply', ...BACKEND());
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/Work form: replies in a conversation, as you said\./);
  }, 180_000);
  it('what the work is: read at the build and said once, the person\'s card replaces it, and the editor is told it; a total its rows miss is listed', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED],
      emit_purpose_card: { kind: 'a comparison of note apps', kindQuote: 'Obsidian against Bear', reader: null, readerQuote: null, purpose: 'Says which app to pick.', purposeQuote: 'Bear wins on the phone', settles: ['which app wins, for whom'] } } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    const built = s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND());
    expect(built.code, built.out).toBe(0);
    expect(built.out).toContain('What this work is, read from your pieces: This work: a comparison of note apps; for: Says which app to pick; each piece settles: which app wins, for whom.');
    const amended = s.run('amend', '--skill', 'posts', '--card', 'reader=someone leaving an app; settles=which app wins; settles=what leaving costs');
    expect(amended.out).toContain('What this work is, now yours: This work: a comparison of note apps; read by someone leaving an app; for: Says which app to pick; each piece settles: which app wins; what leaving costs.');
    const TABLE = `${REVIEWED}\n\n| App | Price |\n|---|---|\n| Logseq | 0 |\n| Craft | 10 |\n| Total | 12 |`;
    await setBackend({ byTool: { __plain: [DRAFT, TABLE], emit_editor_questions: { decisions: [], fields: {} } } });
    const m0 = await mark();
    const r = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--claims', 'pattern', ...BACKEND());
    const editor = (await bodies()).slice(m0).find((b) => b.tools?.some((t) => t.function?.name === 'emit_editor_questions'));
    expect(editor ? textOf(editor) : '').toContain('read by someone leaving an app');
    expect(r.out).toContain('Arithmetic to check (1): table 1, Price: the total says 12, the rows above it add up to 10.');
  }, 180_000);
  it('--pieces takes whole or excerpts, and nothing else, before anything is read', () => {
    const s = seed(FILES);
    const r = s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', '--pieces', 'some', '--no-model');
    expect(r.code).not.toBe(0);
    expect(r.out).toMatch(/--pieces takes whole or excerpts, got "some"/);
  });
  it('the draft and the review are prose with no tool; the pieces travel whole; the reviewed piece is delivered; the record says so', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const m0 = await mark();
    const r = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...BACKEND());
    expect([0, 1], r.out).toContain(r.code);
    const j = jsonOf(r.out);
    expect(j.output).toBe(REVIEWED);
    expect(j.direct).toMatchObject({ version: '1', asked: 'Compare Logseq and Craft for my notes.', from: 3, effort: 'high', review: { ran: true }, corrections: 0 });
    // the first draft is on the record whatever the review and the checks did, so a draft can be read against the piece
    expect(store.getInvocation({ root: s.data, skillName: 'posts' }, j.invocationId)?.repair?.draft).toBe(DRAFT);
    // no reader set up: the shared-words floor chose, said as such, and the comparisons rank above the essay
    expect(j.direct?.route.by).toBe('floor');
    expect(j.direct?.pieces[0].title).toMatch(/^Obsidian against Bear/);
    expect(j.eval).toBeTruthy();
    const plain = await plainSince(m0);
    expect(plain.length).toBe(2);
    // the writer reads the pieces whole, the material and the task; the review reads the draft against the same
    expect(textOf(plain[0])).toContain(COMPARE(1).trim()); expect(textOf(plain[0])).toContain('<material name="notes">'); expect(textOf(plain[0])).toContain('<task>\nCompare Logseq and Craft');
    expect(textOf(plain[1])).toContain(`<draft>\n${DRAFT}\n</draft>`); expect(textOf(plain[1])).toContain(COMPARE(1).trim());
    // the record is a run like any other: the first draft kept, the record read back by the store
    const rec = store.getInvocation({ root: s.data, skillName: 'posts' }, j.invocationId);
    expect(rec?.direct?.version).toBe('1'); expect(rec?.repair?.draft).toBe(DRAFT); expect(rec?.settings?.flags.testRun).toBeUndefined();

    // A TEST RUN is marked as one, so nothing that learns from runs reads it
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const t = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--json', '--claims', 'pattern', '--test-run', ...BACKEND()).out);
    expect(store.getInvocation({ root: s.data, skillName: 'posts' }, t.invocationId)?.settings?.flags.testRun).toBe(true);

    // --no-review: one call, the draft delivered, and the record says why
    await setBackend({ byTool: { __plain: [DRAFT] } });
    const m1 = await mark();
    const n = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--json', '--claims', 'pattern', '--no-review', ...BACKEND()).out);
    expect(n.output).toBe(DRAFT); expect(n.direct?.review).toEqual({ ran: false, why: 'turned off (--no-review)' });
    expect((await plainSince(m1)).length).toBe(1);

    // --pipeline legacy: the compiled path, with no direct record; an unknown pipeline is refused
    await setBackend({ byTool: { emit_piece: { piece: REVIEWED } } });
    const l = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--json', '--claims', 'pattern', '--pipeline', 'legacy', '--no-questions', ...BACKEND()).out);
    expect(l.direct ?? null).toBeNull();
    const bad = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--pipeline', 'fast', ...BACKEND());
    expect(bad.code).not.toBe(0); expect(bad.out).toContain('--pipeline takes direct or legacy');
  }, 180_000);

  it('a reading of the request chooses the pieces when one is set up; an answer it cannot ground falls to the floor', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const essayId = (j: Out): string | undefined => j.direct?.pieces.find((p) => p.title.startsWith('Why I stopped'))?.id;
    // the reading names the essay alone: only the essay is shown
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_piece_route: { asks_for: 'an essay', pieces: ['p1', 'p2', 'p3'].slice(2) } } });
    const first = jsonOf(s.run('invoke', '--skill', 'posts', 'Write an essay on why I stopped changing tools.', '--json', '--claims', 'pattern', ...BACKEND()).out);
    expect(first.direct?.route).toMatchObject({ by: 'model', kind: 'an essay' });
    expect(first.direct?.pieces.length).toBe(1); expect(first.direct?.pieces[0].id).toBe('p3');
    // ids the catalogue does not hold: the floor, and every piece in its order
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_piece_route: { asks_for: 'x', pieces: ['p9'] } } });
    const floor = jsonOf(s.run('invoke', '--skill', 'posts', 'Write an essay on why I gave up changing tools.', '--json', '--claims', 'pattern', ...BACKEND()).out);
    expect(floor.direct?.route.by).toBe('floor'); expect(floor.direct?.pieces.length).toBe(3);
    expect(essayId(floor)).toBeDefined();
    // the first request asked again starts from the same piece: its route is kept, and the reading is not drawn again
    const again = jsonOf(s.run('invoke', '--skill', 'posts', 'Write an essay on why I stopped changing tools.', '--json', '--claims', 'pattern', ...BACKEND()).out);
    expect(again.direct?.route).toMatchObject({ by: 'model', kind: 'an essay' });
    expect(again.direct?.pieces.map((x) => x.id)).toEqual(['p3']);
  }, 180_000);

  it('with --voice-select a request for the person\'s own content in the author\'s voice is written as that, and said; without it, nothing changes', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const ask = 'Rewrite my notes in the same voice.';
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_piece_route: { asks_for: 'a rewrite', pieces: ['p1'], length: null, takes: 'voice', takes_quote: 'in the same voice' } } });
    let m0 = await mark();
    const on = jsonOf(s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--no-questions', '--voice-select', ...BACKEND()).out) as Out & { direct: { takes?: { as: string; quote: string; setAside: unknown[] } } };
    expect(on.direct?.takes).toMatchObject({ as: 'voice', quote: 'in the same voice' });
    expect(Array.isArray(on.direct?.takes?.setAside)).toBe(true);
    expect(textOf((await plainSince(m0))[0])).toContain(VOICE_ONLY_NOTE);
    m0 = await mark();
    const off = jsonOf(s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND()).out) as Out & { direct: { takes?: unknown } };
    expect(off.direct?.takes).toBeUndefined();
    expect(textOf((await plainSince(m0))[0])).not.toContain(VOICE_ONLY_NOTE);
  }, 180_000);

  it('a request held strict ("use only these figures") stays direct, and a figure the notes lack blocks the piece', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const INVENTED = `${REVIEWED} Craft costs 40 dollars a month.`;
    const task = 'Compare Logseq and Craft for my notes. Use only the figures in the notes.';
    // held at the skill's own level: the invented figure is listed beside the piece, and the piece goes out
    await setBackend({ byTool: { __plain: [DRAFT, INVENTED], emit_request_latitude: { level: 'NONE', quote: null } } });
    const free = s.run('invoke', '--skill', 'posts', task, '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...BACKEND());
    expect(free.code, free.out.slice(-1500)).toBe(0);
    expect(jsonOf(free.out).direct).toBeTruthy();
    // held strict by the request: still direct, and the figure nothing given holds blocks the piece (exit 1)
    await setBackend({ byTool: { __plain: [DRAFT, INVENTED], emit_request_latitude: { level: 'STRICT', quote: 'Use only the figures in the notes' } } });
    const held = s.run('invoke', '--skill', 'posts', task, '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...BACKEND());
    // a run that exits 1 carries its stderr after the JSON
    const j = JSON.parse(held.out.slice(held.out.indexOf('\n{') + 1, held.out.lastIndexOf('\n}') + 2)) as Out & { record?: { latitude?: string } };
    expect(j.direct).toBeTruthy();
    expect(j.record?.latitude).toBe('STRICT');
    expect(held.code, held.out).toBe(1);
  }, 180_000);

  it('how the author writes is read after the draft: beside the piece by default; with --style-review only the misses reach the review; never the writer', async () => {
    await setBackend({ byTool: { emit_persona: { points: [{ ...PERSONA.points[0], quote: 'That is the whole trade' }] }, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const go = (...more: string[]): Out => jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--no-questions', ...more, ...BACKEND()).out);
    type Styled = Out & { direct: { style?: { on: string; steered: boolean; by: string; found: { id: string; held: boolean | null; quote?: string }[] } } };
    // report only: read on the delivered piece, held with the piece's own words; the review and the writer are told nothing
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_style_read: { items: [{ id: 'h1', held: true, quote: 'That is the whole trade.' }] } } });
    let m0 = await mark();
    const r = go() as Styled;
    expect(r.output).toBe(REVIEWED);
    expect(r.direct.style).toMatchObject({ on: 'piece', steered: false, by: 'model', found: [{ id: 'h1', kind: 'habit', text: 'Closes on a short plain sentence.', held: true, quote: 'That is the whole trade.' }] });
    let plain = await plainSince(m0);
    expect(plain.map(textOf).join('\n')).not.toContain('Where the draft does not yet write as the author does');
    expect(textOf(plain[0])).not.toContain('Closes on a short plain sentence');
    // --style-review: read on the first draft; what it does not hold is told to the review, with the author's sentence
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_style_read: { items: [{ id: 'h1', held: false, quote: null }] } } });
    m0 = await mark();
    const st = go('--style-review') as Styled & { direct: { style?: { draft?: unknown } } };
    // then read again on the piece the review returned: the record keeps both, so what the review fixed is shown
    expect(st.direct.style).toMatchObject({ on: 'piece', steered: true, found: [{ id: 'h1', held: false }], draft: [{ id: 'h1', held: false }] });
    expect((await bodies()).slice(m0).filter((b) => b.tools?.[0]?.function?.name === 'emit_style_read')).toHaveLength(3);
    // the habits on the draft, the draft against the author's pieces (its own call), then the piece
    plain = await plainSince(m0);
    expect(textOf(plain[1])).toContain('Where the draft does not yet write as the author does:\n- Closes on a short plain sentence (theirs: "That is the whole trade"): the draft does not.');
    expect(textOf(plain[0])).not.toContain('Closes on a short plain sentence');
    // --style-review also reads the draft, in a call of its own, against the author's pieces whole: a sentence the author
    // would not have written that way reaches the review, quoted, and is on the record; the writer is never told
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_style_read: { items: [{ id: 'h1', held: true, quote: 'A first draft.' }], drift: [{ sentence: 'A first draft.', move: 'a fragment as a paragraph' }] } } });
    m0 = await mark();
    const dr = go('--style-review') as Styled & { direct: { drift?: { sentences?: unknown } } };
    plain = await plainSince(m0);
    expect(textOf(plain[1])).toContain('- "A first draft." (a fragment as a paragraph)');
    expect(textOf(plain[0])).not.toContain('a fragment as a paragraph');
    expect(dr.direct.drift?.sentences).toEqual([{ sentence: 'A first draft.', move: 'a fragment as a paragraph' }]);
    const reads = (await bodies()).slice(m0).filter((b) => b.tools?.[0]?.function?.name === 'emit_style_read');
    expect(reads.filter((b) => textOf(b).includes("The author's pieces, whole:")).length).toBe(1);
    expect(textOf(reads.find((b) => textOf(b).includes("The author's pieces, whole:"))!)).toContain('What was asked of the piece:\n<request>');
    // by default the reading is shown no pieces, and nothing of it is on the record
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_style_read: { items: [{ id: 'h1', held: true, quote: 'A first draft.' }], drift: [{ sentence: 'A first draft.', move: 'x' }] } } });
    m0 = await mark(); const plainRun = go() as Styled & { direct: { drift?: unknown } };
    expect((await bodies()).slice(m0).filter((b) => textOf(b).includes("The author's pieces, whole:")).length).toBe(0);
    expect(plainRun.direct.drift).toBeUndefined();
    // with no method of the author's, the steps the build read off their pieces are read on the piece as their method
    store.setInferredMethod({ root: s.data, skillName: 'posts' }, { schema: 1, reader: 'scripted', reading: 'x', builtAt: '2026-11-08', steps: [{ id: 'i1', text: 'End on the trade-off, in one line.', piece: 'piece-1', quote: 'That is the whole trade', unit: null }] });
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_style_read: { items: [{ id: 's1', held: true, quote: 'That is the whole trade.' }] } } });
    m0 = await mark();
    expect((go() as Styled).direct.style?.found).toMatchObject([{ id: 'h1' }, { id: 's1', kind: 'step', text: 'End on the trade-off, in one line.', held: true }]);
    // the steps are read in a call of their own, without the habits (core/direct/style.ts, styleGroups)
    const stepRead = (await bodies()).slice(m0).filter((b) => b.tools?.[0]?.function?.name === 'emit_style_read').map(textOf).find((t) => t.includes('- [s1] End on the trade-off, in one line.'));
    expect(stepRead).toBeTruthy();
    expect(stepRead).not.toContain('[h1]');
    // --no-style: nothing read
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    expect((go('--no-style') as Styled).direct.style).toBeUndefined();
  }, 180_000);

  it('revises the named draft, serves grounded intent and story without questions, and gives review the word target', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] } } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted', ATELIER_REVIEW_MODEL: 'scripted-reviewer' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const draft = 'Local files matter. My notes need to outlive any one app.';
    const story = 'I lost a year of notes when my app shut down.';
    const task = `Compare Logseq and Craft for product managers in about 70 words. ${story}`;
    writeFileSync(join(s.proj, 'draft.md'), draft);
    const stated = (quote: string) => ({ statedIn: 'request', quote, ask: null, options: [] });
    await setBackend({ byTool: {
      __plain: [`${draft} ${story}`, REVIEWED],
      emit_editor_questions: { fields: {
        point: stated('Compare Logseq and Craft'), goal: stated('Compare Logseq and Craft'),
        reader: stated('product managers'), record: stated(story),
      } },
      emit_piece_route: { asks_for: 'comparison', pieces: ['p1'], length: 'about 70 words' },
    } });
    const before = await mark();
    const j = jsonOf(s.run('invoke', '--skill', 'posts', task, '--with', 'draft=draft.md', '--json', '--claims', 'pattern', ...BACKEND()).out);
    const [writer, review] = (await plainSince(before)).map(textOf);
    expect(writer).toContain(`<source-draft>\n${draft}\n</source-draft>`);
    expect(writer).not.toContain(DIRECT_POINTS_NOTE);
    expect(writer).toContain(STORY_AS_TOLD_NOTE);
    expect(writer).toContain('between 63 and 77 words');
    expect(review).toContain('The current draft is');
    expect(j.direct).toMatchObject({
      toldWriter: ['intent', 'sourceDraft', 'storyAsTold', 'requestedLength'],
      questions: { asked: [], answered: [] },
      revision: { source: 'draft', sourceSentences: 2 },
      story: { source: 'stated', asked: false, answered: false },
      inference: expect.arrayContaining([expect.objectContaining({ stage: 'emit_piece', role: 'target' }),
        expect.objectContaining({ stage: 'emit_review', requestedModel: 'scripted-reviewer', status: 'ok' })]),
    });
    expect((await bodies()).slice(before).some((b) => b.tools?.[0]?.function?.name === 'emit_stronger')).toBe(true);
  }, 180_000);

  it('the author\'s story is read on the piece in a call of its own: carried, it is on the record with its quote; lost, the line under the piece says so', async () => {
    await setBackend({ byTool: { emit_persona: { points: [{ ...PERSONA.points[0], quote: 'That is the whole trade' }] }, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const EDITOR = { fields: { point: STATED_REQ, goal: { statedIn: 'NOT_NEEDED', quote: null, ask: null, options: [] },
      record: { statedIn: 'NONE', quote: null, ask: 'When did you first see your notes outlive an app?', options: [] }, reader: STATED_REQ } };
    const STORY = 'record=I lost a year of notes when my app shut down in 2023';
    // carried: the answer is read on the piece and held with the piece's own words
    // the piece says more than they gave: "for a week" is in nothing they gave
    const ADDED = { found: [], notGiven: [{ sentence: 'I ran both for a week on the same notes.', says: 'for a week', given: '', how: 'made up' }], unsure: [] };
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR, emit_stronger: ADDED, emit_style_read: { items: [{ id: 'a1', held: true, quote: 'That is the whole trade.' }, { id: 'h1', held: true, quote: 'That is the whole trade.' }] } } });
    const m0 = await mark();
    const carried = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--answers', STORY, ...BACKEND()).out);
    expect((carried.direct as unknown as { story: unknown }).story).toEqual({ asked: true, answered: true, passed: false, present: true, quote: 'That is the whole trade.', strength: 'read',
      added: [{ sentence: 'I ran both for a week on the same notes.', says: 'for a week' }], reread: { changed: 1, of: 2 } });
    // the writer and the review are told the story is theirs as they told it
    const told = await plainSince(m0);
    expect(textOf(told[0])).toContain(STORY_AS_TOLD_NOTE);
    expect(textOf(told[1])).toContain('take out any event, person, number, result, reaction, feeling or habit of theirs added to it that they did not say');
    // the reading of what was added is shown all they gave: their story among it
    const strength = (await bodies()).slice(m0).filter((b) => b.tools?.[0]?.function?.name === 'emit_stronger').map(textOf);
    expect(strength).toHaveLength(2);
    expect(strength[0]).toContain('I lost a year of notes when my app shut down in 2023');
    // the delivered piece is read only where it changed since the draft was read: the title paragraph stood, and is not sent again
    expect(strength[0]).toContain('<piece>\n# Logseq against Craft');
    expect(strength[1]).toContain('<piece>\nI ran both for a week on the same notes.');
    expect(strength[1]).not.toContain('# Logseq against Craft\n\nI ran both');
    // the answer and the habit were each read in a call of their own
    const reads = (await bodies()).slice(m0).filter((b) => b.tools?.[0]?.function?.name === 'emit_style_read').map(textOf);
    expect(reads).toHaveLength(2);
    expect(reads.filter((t) => t.includes('[a1]') && !t.includes('[h1]'))).toHaveLength(1);
    expect(reads.filter((t) => t.includes('[h1]') && !t.includes('[a1]'))).toHaveLength(1);
    // lost: not held in the piece, and the line under it says so
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR, emit_stronger: ADDED, emit_style_read: { items: [{ id: 'a1', held: false, quote: null }, { id: 'h1', held: true, quote: 'That is the whole trade.' }] } } });
    const lost = s.run('run', 'Compare Logseq and Craft for my notes, again.', '--skill', 'posts', '--with', 'notes=notes.md', '--claims', 'pattern', '--answers', STORY, ...BACKEND());
    expect(lost.out).toContain('Your story didn\'t make it into the piece: atelier fix "use my story about …"');
    expect(lost.out).toContain('Said more than you told me: "I ran both for a week on the same notes."');
    // no story given: the story is not read for what was added, and a short brief (a line of notes) is still read once
    // against what was given, its findings listed apart from the story
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR, emit_stronger: ADDED } });
    const m1 = await mark();
    const none = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft, with no story.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...BACKEND()).out);
    expect((await bodies()).slice(m1).filter((b) => b.tools?.[0]?.function?.name === 'emit_stronger')).toHaveLength(1);
    expect((none.direct as unknown as { story: { added?: unknown } }).story.added).toBeUndefined();
    expect((none.direct as unknown as { given: { strength: string } }).given.strength).toBe('read');
    // no story, and enough given to hold a piece to: read once, on the delivered piece, never told to the review, listed under it
    writeFileSync(join(s.proj, 'long.md'), `Notes: Logseq is local-first and free; Craft is paid and syncs through its own cloud.\n${'I use both for client work, and neither has lost a note of mine so far. '.repeat(9)}`);
    const m2 = await mark();
    const given = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft from my long notes.', '--with', 'notes=long.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND()).out);
    expect((given.direct as unknown as { given: unknown }).given).toEqual({ strength: 'read', added: [{ sentence: 'I ran both for a week on the same notes.', says: 'for a week' }] });
    expect((given.direct as unknown as { story?: unknown }).story).toBeUndefined();
    const once = (await bodies()).slice(m2).filter((b) => b.tools?.[0]?.function?.name === 'emit_stronger').map(textOf);
    expect(once).toHaveLength(1);
    expect(once[0]).toContain('<piece>\n# Logseq against Craft\n\nI ran both for a week');
    for (const t of await plainSince(m2)) expect(textOf(t)).not.toContain('Check these passages against the author');
    const under = s.run('run', 'Compare Logseq and Craft from my long notes, again.', '--skill', 'posts', '--with', 'notes=long.md', '--claims', 'pattern', '--no-questions', ...BACKEND());
    expect(under.out).toContain('Said more than you told me: "I ran both for a week on the same notes."');
  }, 180_000);

  it('a figure corrected from the notes is no longer listed to check: what is listed is read on the piece as delivered', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    writeFileSync(join(s.proj, 'long.md'), `Notes: 42 percent of users kept both apps, in a survey.\n${'I use both for client work, and neither has lost a note of mine so far. '.repeat(9)}`);
    const WRONG = 'A survey found that 89 percent of users kept both apps.'; const RIGHT = 'A survey found that 42 percent of users kept both apps.';
    const piece = `${REVIEWED}\n\n${WRONG}`;
    const ask = ['invoke', '--skill', 'posts', 'Compare Logseq and Craft from my long notes.', '--with', 'notes=long.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND()];
    const listed = (j: unknown): string => JSON.stringify((j as { toCheck: unknown }).toCheck);
    // not corrected: the sentence with 89 percent is delivered, and listed to check
    await setBackend({ byTool: { __plain: [piece, piece], emit_stronger: { found: [], notGiven: [], unsure: [] } } });
    const left = jsonOf(s.run(...ask).out);
    expect(left.output).toContain(WRONG);
    expect(listed(left)).toContain('89 percent');
    // corrected from the notes: 42 percent is delivered, and nothing about 89 percent is listed any more
    await setBackend({ byTool: { __plain: [piece, piece], emit_stronger: { found: [{ sentence: WRONG, says: '89 percent', given: '42 percent of users kept both apps', how: 'another figure' }], notGiven: [], unsure: [] },
      emit_mends: { fixes: [{ sentence: WRONG, as: RIGHT }] } }, when: [{ contains: RIGHT, answer: { found: [], notGiven: [], unsure: [] } }] });
    const fixed = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft from my long notes, once more.', ...ask.slice(4)).out);
    expect(fixed.output).toContain(RIGHT); expect(fixed.output).not.toContain(WRONG);
    expect(listed(fixed)).not.toContain('89 percent');
  }, 180_000);

  it('what the claim reading finds is mended once from what was given; a mend the reading still finds is put back and stays listed', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    writeFileSync(join(s.proj, 'long.md'), `Notes: Logseq: local-first, no fee. Craft: a subscription, synced by its maker.\n${'I use both for client work, and neither has lost a note of mine so far. '.repeat(9)}`);
    const WEEK = 'I ran both for a week on the same notes.'; const MENDED = 'I ran both on the same notes.';
    // tied to words of the notes: a claim made other than them, so it is mended
    const ADDED = { found: [{ sentence: WEEK, says: 'for a week', given: 'I use both for client work', how: 'a span the notes do not give' }], notGiven: [], unsure: [] };
    const run = async (reread: unknown, ask: string) => {
      await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_stronger: ADDED, emit_mends: { fixes: [{ sentence: WEEK, as: MENDED }] } }, when: [{ contains: MENDED, answer: reread }] });
      const m = await mark();
      const r = s.run('invoke', '--skill', 'posts', ask, '--with', 'notes=long.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND());
      const j = jsonOf(r.out);
      return { j: j as unknown as { output: string; direct: { mended?: unknown; given?: { added?: unknown } } }, calls: (await bodies()).slice(m) };
    };
    // the mend holds: the reading, run again on the paragraph that changed, finds nothing in it
    const held = await run({ found: [], notGiven: [], unsure: [] }, 'Compare Logseq and Craft from my long notes.');
    expect(held.j.output).toContain(MENDED); expect(held.j.output).not.toContain(WEEK);
    expect(held.j.direct.mended).toEqual([{ sentence: WEEK, as: MENDED }]);
    expect(held.j.direct.given?.added).toEqual([]);
    const mends = held.calls.filter((b) => b.tools?.[0]?.function?.name === 'emit_mends').map(textOf);
    expect(mends).toHaveLength(1);
    expect(mends[0]).toContain(`- "${WEEK}" (for a week)`);
    // only the changed paragraph is read again: two readings in all, the second of the mended sentence's paragraph
    const reads = held.calls.filter((b) => b.tools?.[0]?.function?.name === 'emit_stronger').map(textOf);
    expect(reads).toHaveLength(2); expect(reads[1]).toContain(MENDED); expect(reads[1]).not.toContain('# Logseq against Craft');
    // the mend does not hold: the reading still finds it, so the sentence is put back and stays listed
    const off = await run({ found: [], notGiven: [{ sentence: MENDED, says: 'the same notes', given: '', how: 'made up' }], unsure: [] }, 'Compare Logseq and Craft from my long notes, again.');
    expect(off.j.output).toContain(WEEK);
    expect(off.j.direct.mended).toBeUndefined();
    expect(off.j.direct.given?.added).toEqual([{ sentence: WEEK, says: 'for a week' }]);
    // a sentence that only adds what nothing given speaks to (a figure of the author's own, "round 2") is not mended toward
    // notes that say nothing on it: no mend is asked for, it stands as written and stays listed
    const ROUND = 'I ran both for round 2 of my notes.';
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED.replace(WEEK, ROUND)], emit_stronger: { found: [], notGiven: [{ sentence: ROUND, says: 'for round 2', given: '', how: 'made up' }], unsure: [] }, emit_mends: { fixes: [{ sentence: ROUND, as: 'I ran both on my notes.' }] } } });
    const m = await mark();
    const theirs = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft from my long notes, a third time.', '--with', 'notes=long.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND()).out) as unknown as { output: string; direct: { mended?: unknown; given?: { added?: unknown } } };
    expect((await bodies()).slice(m).some((b) => b.tools?.[0]?.function?.name === 'emit_mends')).toBe(false);
    expect(theirs.output).toContain(ROUND); expect(theirs.direct.mended).toBeUndefined();
    expect(theirs.direct.given?.added).toEqual([{ sentence: ROUND, says: 'for round 2' }]);
  }, 180_000);

  it('long notes written as prose reach the writer as their facts; copying is never the review\'s; the author\'s rate of "isn\'t X, it\'s Y" is told to the writer', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    // pieces long enough for a rate to be counted on them (150 words and more)
    const long = (t: string): string => `${t}\n${t.split('\n').slice(1).join('\n').repeat(3)}`;
    const s = seed({ ...FILES, 'posts/compare-1.md': long(COMPARE(1)), 'posts/compare-2.md': long(COMPARE(2)), 'posts/essay.md': long(ESSAY) }, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const prose = Array.from({ length: 30 }, (_, i) => `Logseq kept every one of my ${i + 1} notebooks local and free, while Craft charged for syncing them through its own cloud.`).join(' ');
    writeFileSync(join(s.proj, 'prose.md'), prose);
    const lines = Array.from({ length: 30 }, (_, i) => `Logseq: notebook ${i + 1} kept local, free; Craft: paid sync through own cloud`);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_facts: { lines } } });
    const m0 = await mark();
    const out = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft from my notes.', '--with', 'notes=prose.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND()).out);
    expect((out.direct as unknown as { notesAsFacts?: number }).notesAsFacts).toBe(30);
    const [draft, review] = (await plainSince(m0)).map(textOf);
    // the writer reads the facts, never the notes' sentences
    expect(draft).toContain('Logseq: notebook 1 kept local, free; Craft: paid sync through own cloud');
    expect(draft).not.toContain('kept every one of my 1 notebooks local and free');
    // the rate of the contrastive verdict is among the rules the writer reads, before the draft
    expect(draft).toMatch(/<rules>[\s\S]*contrastive verdicts[\s\S]*<\/rules>/);
    // the review is never handed the copied stretches
    expect(review).not.toContain('copied from the material');
    // the same notes on the next run are the same lines, read once
    const m1 = await mark();
    s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft from my notes, again.', '--with', 'notes=prose.md', '--json', '--claims', 'pattern', '--no-questions', ...BACKEND());
    expect((await bodies()).slice(m1).filter((b) => b.tools?.[0]?.function?.name === 'emit_facts')).toHaveLength(0);
  }, 180_000);

  it('a fact only one of the author\'s pieces held is rewritten where it stands to state only what was given', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    // one of the author's pieces names a file of its own case
    const s = seed({ ...FILES, 'posts/compare-1.md': COMPARE(1).replace('Obsidian keeps plain files;', 'Obsidian keeps plain files in `vault.json`;') }, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const BORROWED = `${REVIEWED}\n\nMy notes sync through vault.json every hour.`;
    await setBackend({ byTool: { __plain: [DRAFT, BORROWED], emit_rewrites: { rewrites: [{ id: 1, text: 'Sync speed is the one thing I did not measure.' }] } } });
    const r = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--no-style', ...BACKEND()).out) as Out & { direct: { grounded?: { found: number; rewritten: number } } };
    expect(r.output).not.toContain('vault.json');
    expect(r.output).toContain('Sync speed is the one thing I did not measure.');
    expect(r.direct.grounded).toMatchObject({ found: 1, rewritten: 1 });
  }, 180_000);

  it('the editor\'s questions are the four fields only: a decision named by the reading is not asked, and an answer still reaches the writer on the next run', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const field = { statedIn: 'NONE', quote: null, ask: 'A field question?', options: ['x', 'y'] };
    const EDITOR = { decisions: [{ id: 'Who Pays', decides: 'whether the comparison counts the cost', ask: 'Does the price decide it for you?', options: ['Yes', 'No'], default: 'Yes' }],
      fields: { point: field, goal: { statedIn: 'NOT_NEEDED', quote: null, ask: null, options: [] }, record: { statedIn: 'NOT_NEEDED', quote: null, ask: null, options: [] }, reader: STATED_REQ } };
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const quiet = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--json', '--claims', 'pattern', ...BACKEND()).out) as Out & { questions: { id: string }[] };
    expect(quiet.questions.map((q) => q.id)).toEqual(['point']);
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const m0 = await mark();
    s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--json', '--claims', 'pattern', '--answers', 'point=b', ...BACKEND());
    expect(textOf((await plainSince(m0))[0])).toContain('- What the author is saying that others are not, and why now: y');
    // the next run of the same request reads nothing again, and the answer still reaches the writer
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: { fields: { point: { ...field, ask: 'Worded otherwise?' }, goal: field, record: field, reader: field } } } });
    const m1 = await mark();
    const later = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--json', '--claims', 'pattern', ...BACKEND()).out) as Out & { questions: { id: string }[] };
    expect(later.questions).toEqual([]);
    expect(textOf((await plainSince(m1))[0])).toContain('- What the author is saying that others are not, and why now: y');
  }, 180_000);

  it('the editor\'s questions: asked where nothing states them, unanswered they change nothing, answered they reach the writer; the method is shown whole', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const METHOD = 'Open on the pain the reader lives with. Give every feature its reason. End on the idea, never an ask.';
    writeFileSync(join(s.data, 'skills', 'posts', 'method.md'), METHOD);
    const EDITOR = { fields: {
      point: { statedIn: 'NONE', quote: null, ask: 'What are you saying that others miss?', options: ['Local files outlive any app', 'Paying buys sync, not freedom'] },
      goal: { statedIn: 'material', quote: 'Craft is paid and syncs through its own cloud', ask: null, options: [] },
      record: { statedIn: 'NONE', quote: null, ask: 'What will you put on record?', options: [] },
      reader: STATED_REQ,
    } };
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    let m0 = await mark();
    const quiet = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...BACKEND());
    const j = jsonOf(quiet.out) as Out & { questions: { id: string }[]; answers: unknown[] };
    // the goal is stated in the notes and the reader in the request, so the point and the record are asked
    expect(j.questions.map((q) => q.id)).toEqual(['point', 'record']);
    expect(j.answers).toEqual([]);
    expect((j.direct as unknown as { questions: unknown }).questions).toEqual({ by: 'model', asked: ['point', 'record'], answered: [] });
    let plain = await plainSince(m0);
    // Nobody answered. The writer reads the grounded intent, with no suggested answer.
    expect(textOf(plain[0])).toContain('What the author wants this piece to say');
    expect(textOf(plain[0])).toContain('Craft is paid and syncs through its own cloud');
    expect(textOf(plain[0])).not.toContain('Local files outlive any app');
    expect(textOf(plain[0])).toContain(`<method>\n${METHOD}\n</method>`);
    expect(textOf(plain[1])).toContain('anything that goes against their method');
    // asked for their story and given none: the writer makes the point without one, the review takes out any made up,
    // and the record says it was asked and not answered
    expect(textOf(plain[0])).toContain(NO_STORY_NOTE);
    expect(textOf(plain[1])).toContain('the author gave no story of their own');
    expect((j.direct as unknown as { story: unknown }).story).toEqual({ asked: true, answered: false, passed: false, present: false });
    expect(JSON.stringify(JSON.parse(quiet.out.slice(quiet.out.indexOf('\n{') + 1)))).toContain('--answers \\"point=<letter or your words>,record=<your words>\\"');
    // answered (a letter, and the person's own words): the direct path still writes it, and the writer reads the answers
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    m0 = await mark();
    const answered = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft for my notes.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern',
      '--answers', 'point=b,record=I exported 400 notes from both last spring', ...BACKEND()).out);
    expect(answered.direct).toBeTruthy();
    plain = await plainSince(m0);
    expect(textOf(plain[0])).toContain('- What the author is saying that others are not, and why now: Paying buys sync, not freedom');
    expect(textOf(plain[0])).toContain('- What the author lived that shows it (a mistake, a number they measured, a moment they changed their mind), in their words: I exported 400 notes from both last spring');
    // their story was given: the writer is not told to go without one, and the record says it was answered
    expect(textOf(plain[0])).not.toContain(NO_STORY_NOTE);
    expect((answered.direct as unknown as { story: unknown }).story).toMatchObject({ asked: true, answered: true, passed: false });
    // what the author wants leads what the writer reads, before the material
    expect(textOf(plain[0]).indexOf('What the author wants this piece to say')).toBeLessThan(textOf(plain[0]).indexOf('<material'));
    expect(store.getTold({ root: s.data, skillName: 'posts' }).map((t) => t.id)).toEqual(['point', 'record']);
  }, 180_000);

  it.skipIf(!pty)('their story left to the writer with enter: under the piece, one plain line says so, inside the four lines', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const EDITOR = { fields: {
      point: STATED_REQ, goal: { statedIn: 'NOT_NEEDED', quote: null, ask: null, options: [] },
      record: { statedIn: 'NONE', quote: null, ask: 'When did you first see your notes outlive an app?', options: [] }, reader: STATED_REQ,
    } };
    const env: NodeJS.ProcessEnv = { ...process.env, ATELIER_DATA: s.data, ATELIER_PROJECT_DIR: s.proj, ATELIER_PRICE_IN: '1', ATELIER_PRICE_OUT: '1' };
    delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; delete env.ATELIER_CONTEXT_READER;
    const atTerminal = (task: string): string => {
      const cmd = ['node', CLI, 'run', `"${task}"`, '--skill', 'posts', '--with', 'notes=notes.md', '--claims', 'pattern', ...BACKEND()].join(' ');
      // enter on the story question, then Ctrl-D at "Anything else?"
      return spawnSync('script', ['-qec', cmd, '/dev/null'], { encoding: 'utf8', cwd: s.proj, env, input: '\n\x04' }).stdout.replace(/\r/g, '');
    };
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: EDITOR } });
    const out = atTerminal('Compare Logseq and Craft for my notes.');
    expect(out).toContain('When did you first see your notes outlive an app?');
    expect(out).toContain('No story of yours in this one. Add one: atelier fix "add the time I…"');
    // a run where the story was not asked (not needed for it) says nothing of it
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: { fields: { ...EDITOR.fields, record: { statedIn: 'NOT_NEEDED', quote: null, ask: null, options: [] } } } } });
    expect(atTerminal('Compare Logseq and Craft for my notes, briefly.')).not.toContain('No story of yours');
  }, 180_000);

  it('the editor\'s questions are the same on the same notes, and an answer belongs to the request it was given for', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES, { ATELIER_CONTEXT_READER: 'scripted' });
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const ask = (point: string): Record<string, unknown> => ({ fields: {
      point: { statedIn: 'NONE', quote: null, ask: point, options: ['Local files outlive any app', 'Paying buys sync, not freedom'] },
      goal: { statedIn: 'NONE', quote: null, ask: 'What should it do?', options: ['Export', 'Stay'] },
      record: { statedIn: 'NONE', quote: null, ask: 'What will you name?', options: [] },
      reader: { statedIn: 'NONE', quote: null, ask: 'Who reads it?', options: ['Me', 'My team'] },
    } });
    const T = 'Compare Logseq and Craft for my notes.';
    type Q = Out & { questions: { id: string; ask: string }[]; answers: { id: string; answer: string }[] };
    const run = async (task: string, editor: Record<string, unknown>, ...more: string[]): Promise<Q> => {
      await setBackend({ byTool: { __plain: [DRAFT, REVIEWED], emit_editor_questions: editor } });
      return jsonOf(s.run('invoke', '--skill', 'posts', task, '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...more, ...BACKEND()).out) as Q;
    };
    // the second draw of the reader words its question otherwise: the same input asks what it asked the first time
    const first = await run(T, ask('What are you saying that others miss?'));
    const again = await run(T, ask('What is your own take?'));
    expect(again.questions).toEqual(first.questions);
    expect(again.questions[0].ask).toBe('What are you saying that others miss?');
    // answered once for this request: on the next run of it, the answer reaches the writer again and is not asked
    await run(T, ask('x'), '--answers', 'point=b');
    const m0 = await mark();
    const later = await run(T, ask('What are you saying that others miss?'));
    expect(later.answers).toEqual([{ id: 'point', answer: 'Paying buys sync, not freedom' }]);
    expect(textOf((await plainSince(m0))[0])).toContain('- What the author is saying that others are not, and why now: Paying buys sync, not freedom');
    // another request is another piece: last request's point is not its answer; the suggestion is offered to ask
    // the person with, and nobody saw it, so it is not served
    const other = await run('Why I keep my notes in plain files.', ask('What are you saying that others miss?'));
    expect(other.answers).toEqual([]);
    expect((other.questions as unknown as { id: string; default: string }[]).find((q) => q.id === 'point')?.default).toBe('Local files outlive any app');
  }, 180_000);

  it('atelier keep: a kept piece is written from first, and what the person changed is shown to the next review as theirs', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    expect(s.run('keep', '--skill', 'posts').out).toContain('has no run to keep yet');
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const j = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--json', '--claims', 'pattern', ...BACKEND()).out);
    // the person published it with one sentence changed and one cut
    const edited = REVIEWED.replace('I ran both for a week on the same notes.', 'I gave each of them one full week of my real notes.').replace(' That is the whole trade.', '');
    writeFileSync(join(s.proj, 'published.md'), edited);
    const k = s.run('keep', '--skill', 'posts', j.invocationId, 'published.md');
    expect(k.code, k.out).toBe(0); expect(k.out).toMatch(/kept k[0-9a-f]{8}: "Logseq against Craft" from run .*, with 2 correction\(s\) read from your edits/);
    const kept = store.getKept({ root: s.data, skillName: 'posts' });
    expect(kept.length).toBe(1); expect(kept[0].request).toBe('Compare Logseq and Craft.');
    expect(kept[0].edits).toEqual([{ before: 'I ran both for a week on the same notes.', after: 'I gave each of them one full week of my real notes.' }, { before: 'That is the whole trade.', after: '' }]);
    expect(s.run('keep', '--skill', 'posts', '--list').out).toContain(kept[0].id);
    // the next run: the kept piece first in the catalogue, the corrections in the review's turn
    await setBackend({ byTool: { __plain: [DRAFT, REVIEWED] } });
    const m2 = await mark();
    const next = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft again.', '--json', '--claims', 'pattern', ...BACKEND()).out);
    expect(next.direct?.from).toBe(4); expect(next.direct?.corrections).toBe(2);
    expect(next.direct?.pieces.some((p) => p.kept)).toBe(true);
    const review = (await plainSince(m2))[1];
    expect(textOf(review)).toContain('- "I ran both for a week on the same notes." became "I gave each of them one full week of my real notes."');
    expect(textOf(review)).toContain('- "That is the whole trade." was cut');
    // removed: gone from the catalogue
    expect(s.run('keep', '--skill', 'posts', '--remove', kept[0].id).out).toContain('0 kept piece(s) left');
    expect(store.getKept({ root: s.data, skillName: 'posts' })).toEqual([]);
    expect(s.run('keep', '--skill', 'posts', '--remove', 'k00000000').code).not.toBe(0);
    // a file that is no edit of the newest run, kept with no run named: a piece of its own, with no corrections read from it
    writeFileSync(join(s.proj, 'other-piece.md'), '# On backups\n\nI keep three copies of everything. One of them is never in the house.');
    const lone = s.run('keep', '--skill', 'posts', 'other-piece.md');
    expect(lone.code, lone.out).toBe(0); expect(lone.out).toContain('shares no sentence with your newest run');
    const own = store.getKept({ root: s.data, skillName: 'posts' });
    expect(own.length).toBe(1); expect(own[0].edits).toEqual([]); expect(own[0].from).toBeNull();
    // a reason code given with a rating is counted where the ratings are read
    const rated = s.run('rate', next.invocationId, 'no', 'ran long', '--reason', 'too-long', '--skill', 'posts');
    expect(rated.out).toContain('Your reason is kept and counted by atelier eval; by itself it changes no run.');
    expect(s.run('eval', '--skill', 'posts').out).toContain('1 run(s) you would not ship: too-long');
  }, 180_000);
});

describe('what the direct path must not lose (found in review)', () => {
  beforeAll(async () => {
    backend = spawn(process.execPath, [resolve('tests/fixtures/scripted-backend.mjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
    port = await new Promise<number>((ok) => { backend.stdout!.on('data', (d: Buffer) => { const m = /PORT (\d+)/.exec(d.toString()); if (m) ok(Number(m[1])); }); });
  }, 60_000);
  afterAll(() => { backend.kill(); });
  const INVENTED = `${REVIEWED} It cost me 49 dollars in its first year, and 3,000 readers wrote in.`;

  it('a fix replayed whole, a candidate, a short piece, strict delivery even under --pipeline direct: the compiled path, said', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, emit_piece: { piece: REVIEWED }, __plain: [DRAFT, REVIEWED] } });
    const s = seed(FILES);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    // a short class names no compiled flag
    for (const extra of [['--correcting', 'far too long'], ['--limit', '280'], ['--class', 'x-post'], ['--strict', '--pipeline', 'direct']]) {
      const r = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--json', '--claims', 'pattern', '--no-questions', ...extra, ...BACKEND());
      expect(r.out, extra.join(' ')).toContain('{');
      expect(jsonOf(r.out).direct ?? null, extra.join(' ')).toBeNull();
    }
    const bad = s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--pipeline', 'fast', '--deep', ...BACKEND());
    expect(bad.out).toContain('--pipeline takes direct or legacy');
  }, 180_000);

  it('the record carries how the run was asked; `atelier run` shows the specifics to check; --no-repair still reads the piece', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, INVENTED] } });
    const s = seed(FILES);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const L = { root: s.data, skillName: 'posts' };
    await setBackend({ byTool: { __plain: [DRAFT, INVENTED] } });
    const j = jsonOf(s.run('invoke', '--skill', 'posts', '--task', 'Compare Logseq and Craft.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--provenance', 'DEV_PROBE', '--max-tokens', '4000', ...BACKEND()).out) as Out & { inferred: { kind: string; what: string }[]; answer: string; toCheck: string[]; maxTokens: number };
    const rec = store.getInvocation(L, j.invocationId);
    expect(rec?.provenance).toBe('DEV_PROBE');
    expect(rec?.request?.source).toBe('FLAG');
    // --max-tokens lowers the ceiling of a prose call, and the record says what was sent
    expect(j.maxTokens).toBe(4000); expect(rec?.settings?.maxTokens).toBe(4000);
    expect((await bodies()).filter((b) => !b.tools?.length).at(-1)).toMatchObject({ max_tokens: 4000 });
    // the specifics not in what was given: listed as `inferred`, and under the answer
    expect(j.toCheck.length).toBeGreaterThan(0);
    expect(j.inferred.some((i) => i.kind === 'specific')).toBe(true);
    // the text handed back is the piece itself: a note in it would be published
    expect(j.answer).toBe(j.output);
    // `atelier run`, the person's command, shows them
    await setBackend({ byTool: { __plain: [DRAFT, INVENTED] } });
    const shown = s.run('run', 'Compare Logseq and Craft.', '--skill', 'posts', '--with', 'notes=notes.md', '--claims', 'pattern', ...BACKEND());
    expect(shown.out).toMatch(/^Check: "[^\n]*(49 dollars|3,000 readers)[^\n]*" \(not in your notes\)$/m);
    // --no-repair: nothing changed, and the evaluation still read the piece
    await setBackend({ byTool: { __plain: [DRAFT, INVENTED] } });
    const n = jsonOf(s.run('invoke', '--skill', 'posts', 'Compare Logseq and Craft.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', '--no-repair', ...BACKEND()).out) as Out & { toCheck: string[]; state?: string };
    expect(n.output).toBe(INVENTED);
    expect(n.toCheck.length).toBeGreaterThan(0);
  }, 180_000);

  it('what the person answered before the draft is given: a sentence of their answer is never listed for them to check', async () => {
    await setBackend({ byTool: { emit_persona: PERSONA, emit_holds_back: { ids: [] }, __plain: [DRAFT, INVENTED] } });
    const s = seed(FILES);
    expect(s.run('new', 'posts', 'write posts in my voice', '--name', 'posts', ...BACKEND()).code).toBe(0);
    const listed = async (...extra: string[]): Promise<string[]> => {
      await setBackend({ byTool: { __plain: [DRAFT, INVENTED] } });
      const j = jsonOf(s.run('invoke', '--skill', 'posts', '--task', 'Compare Logseq and Craft.', '--with', 'notes=notes.md', '--json', '--claims', 'pattern', ...extra, ...BACKEND()).out) as Out & { inferred: { kind: string; what: string }[] };
      return j.inferred.filter((i) => i.kind === 'specific' && /49 dollars|3,000 readers/.test(i.what)).map((i) => i.kind);
    };
    expect(await listed()).toEqual(['specific']);
    expect(await listed('--answers', 'proof=It cost me 49 dollars in its first year, and 3,000 readers wrote in.')).toEqual([]);
  }, 180_000);
});
