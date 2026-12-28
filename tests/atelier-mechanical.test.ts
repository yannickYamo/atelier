// tests/atelier-mechanical.test.ts — SIX THINGS A LONG PIECE BROKE (28 Dec 2026).
//
// A 4,000-word piece with 29 rules of judgement and 40 figures, driven by a script: the judgement reading stopped at three
// calls whatever the number of rules; the readings of the delivered piece saw its first 24,000 characters and were
// recorded as made; a length was met for the check and long for the writer; the checker's taste was listed beside real
// slips; and a reply streamed past the run's deadline was taken whole. Expected values are worked out by hand here.
import { describe, it, expect } from 'vitest';
import { describeWithEngine } from './harper-engine.js';
import { readTaste, tasteCallsFor, tasteAllowance, tasteRules, readCoverage, READ_BATCH } from '../core/taste/reader.js';
import { STRENGTH_READ, PIECE_READ_MAX } from '../core/direct/strength.js';
import { STYLE_READ } from '../core/direct/style.js';
import { MEND_GIVEN } from '../core/direct/mend.js';
import { statedLength, inWords, heldBounds, statedBounds, againstStated } from '../core/intake/length.js';
import { setGrammarProvider, ensureGrammar, resetGrammar, readGrammar } from '../core/observers/grammar.js';
import { harperGrammar } from '../providers/harper.js';
import { withInferenceLimits, inferenceSignal } from '../core/inference/client.js';
import { AnthropicInferenceClient, READING_TIMEOUT_MS } from '../providers/anthropic.js';
import { placesOf } from '../core/loop/own-words.js';
import type { InferenceClient, InferenceRequest } from '../core/inference/client.js';
import type { StandardVersion } from '../core/state/canonical-state.js';
import { anInferenceResult, aRequirement } from './fixtures.js';

const standardOf = (n: number): StandardVersion => ({ standardVersionHash: 's', requirements: Array.from({ length: n }, (_, i) =>
  aRequirement({ requirementId: `j${i + 1}`, statement: `Rule of judgement number ${i + 1}.`, materiality: 'PREFERRED' })) }) as unknown as StandardVersion;
/** A reader that follows every rule it is shown, and counts its calls. */
const reader = (): InferenceClient & { calls: number } => {
  const c = { calls: 0, complete: async (req: InferenceRequest) => {
    c.calls += 1;
    const shown = (req.userMessage.split('\n\nTEXT')[0].match(/^\d+\. /gm) ?? []).length;
    return anInferenceResult({ json: { readings: Array.from({ length: shown }, (_, i) => ({ n: i + 1, verdict: 'FOLLOWED', kind: null, quote: 'The ladder is the whole idea.', why: 'because' })) } });
  } };
  return c;
};
const TEXT = 'The ladder is the whole idea. We climb it rung by rung.';

describe('the judgement reading gets the calls its rules need', () => {
  it('twelve rules a batch, each batch read twice, one call to say which apply', () => {
    expect(READ_BATCH).toBe(12);
    expect(tasteCallsFor(standardOf(12))).toBe(3);
    expect(tasteCallsFor(standardOf(13))).toBe(5);
    expect(tasteCallsFor(standardOf(29))).toBe(7);
    expect(tasteCallsFor(standardOf(33))).toBe(7);
  });
  it('29 rules are all read: three batches, six calls, none left', async () => {
    const v = standardOf(29); const c = reader();
    const { budget, bounds } = tasteAllowance(v, 1);
    // the seven it needs, and one to spare
    expect(budget.maxCalls).toBe(8);
    const r = await readTaste(c, budget, v, TEXT, null, null, bounds);
    expect(tasteRules(v)).toHaveLength(29);
    expect(readCoverage(r)).toEqual({ read: 29, of: 29, notRead: 0 });
    expect(c.calls).toBe(6);
  });
  it('a limit the person set is kept: three calls read the first twelve, the other seventeen come back as not read, and nothing throws', async () => {
    const v = standardOf(29); const c = reader();
    const { budget, bounds } = tasteAllowance(v, 1, 3);
    expect(budget.maxCalls).toBe(3);
    const r = await readTaste(c, budget, v, TEXT, null, null, bounds);
    expect(readCoverage(r)).toEqual({ read: 12, of: 29, notRead: 17 });
    expect(r.filter((x) => x.verdict === 'NOT_READ').map((x) => x.requirementId)[0]).toBe('j13');
    expect(c.calls).toBe(2);
  });
});

describe('the readings of a delivered piece see all of a long piece', () => {
  // 28,000 characters and a last sentence no earlier text holds: past the 24,000 the readings used to stop at
  const LAST = 'The harbour board closed the ledger at 9,412 crates.';
  const long = `${'The crane lifts one crate and sets it down again. '.repeat(560)}${LAST}`;
  it('the piece is 28,052 characters, inside the 120,000 now read', () => {
    expect(long.length).toBe(50 * 560 + LAST.length);
    expect(long.length).toBeGreaterThan(24_000);
    expect(PIECE_READ_MAX).toBe(120_000);
  });
  it('the reading against what was given is shown the last sentence', () => {
    expect(STRENGTH_READ.prompt({ piece: long, given: 'notes' })).toContain(LAST);
  });
  it('so is the reading of how the author writes', () => {
    expect(STYLE_READ.prompt({ items: [{ id: 'h1', kind: 'habit', text: 'Short openings.' }], piece: long })).toContain(LAST);
  });
  it('and the correction of a sentence found in it', () => {
    expect(MEND_GIVEN.prompt({ piece: long, given: 'notes', found: [] })).toContain(LAST);
  });
});

describe('one rule for a stated length, for the check and for the writer', () => {
  const held = (asked: string) => heldBounds(inWords(statedLength(asked)!)!);
  it('"at most 4,000 words": the stated ceiling is 4,000 and the piece is held to 4,400, so 4,138 is met', () => {
    const s = inWords(statedLength('Write at most 4,000 words on the harness.')!)!;
    expect(statedBounds(s)).toEqual([null, 4000]);
    expect(heldBounds(s)).toEqual([null, 4400]);
    expect(againstStated(4138, s)).toBe('met');
    expect(againstStated(4401, s)).toBe('long');
  });
  it('"about 4,000 words" is held to 3,600 to 4,400, the same as before', () => {
    expect(held('Write about 4,000 words on the harness.')).toEqual([3600, 4400]);
  });
  it('"exactly 4,000 words" is held to 4,000', () => {
    expect(held('Write exactly 4,000 words on the harness.')).toEqual([4000, 4000]);
  });
});

describeWithEngine('the grammar check lists slips, not its own taste', () => {
  it('a serial comma and "excellent" for "very good" are not listed; "they was" and "teh" are', async () => {
    process.env.ATELIER_GRAMMAR = 'on';
    resetGrammar(); setGrammarProvider(harperGrammar); await ensureGrammar();
    const r = readGrammar('We bought apples, pears and plums. The result was very good. They was late and teh report is done.', {});
    const listed = [...r.confirmed, ...r.uncertain].map((s) => s.text);
    expect(listed).toEqual(['was', 'teh']);
  });
});

describe('a call ends at the run\'s deadline, however its reply arrives', () => {
  it('the signal of a call made inside a run of 80 ms is aborted once 80 ms have passed', async () => {
    const signal = withInferenceLimits({ spentUsd: 0, capUsd: 1 }, 80, () => inferenceSignal());
    expect(signal.aborted).toBe(false);
    await new Promise((ok) => setTimeout(ok, 160));
    expect(signal.aborted).toBe(true);
  });
  it('the Anthropic client sends that signal with a streamed piece and with a reading', async () => {
    const c = new AnthropicInferenceClient('claude-haiku-4-5', 'sk-ant-test-key');
    const got: (AbortSignal | undefined)[] = [];
    (c as unknown as { client: unknown }).client = { messages: {
      create: async (_p: unknown, o: { signal?: AbortSignal }) => { got.push(o.signal); return { stop_reason: 'tool_use', model: 'm', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'tool_use', id: 't', name: 'emit_x', input: {} }] }; },
      stream: (_p: unknown, o: { signal?: AbortSignal }) => { got.push(o.signal); return { finalMessage: async () => ({ stop_reason: 'end_turn', model: 'm', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: 'The piece.' }] }) }; } } };
    const req = { stableBlock: 's', variableBlock: '', userMessage: 'u', toolName: 'emit_x', toolDescription: 'd', schema: { type: 'object', properties: {} }, maxTokens: 400 };
    await withInferenceLimits({ spentUsd: 0, capUsd: 1 }, 80, async () => {
      await c.complete(req);
      await c.complete({ ...req, plain: { effort: 'high' } });
    });
    expect(got).toHaveLength(2);
    await new Promise((ok) => setTimeout(ok, 160));
    expect(got.map((s) => s?.aborted)).toEqual([true, true]);
  });
});

describe('a reading asked for a long answer has the time to write it', () => {
  it('60 s to 4,000 tokens, 240 s at the claim reader\'s 16,000, never more', () => {
    expect(READING_TIMEOUT_MS(400)).toBe(60_000);
    expect(READING_TIMEOUT_MS(4000)).toBe(60_000);
    expect(READING_TIMEOUT_MS(8000)).toBe(120_000);
    expect(READING_TIMEOUT_MS(16_000)).toBe(240_000);
    expect(READING_TIMEOUT_MS(64_000)).toBe(240_000);
  });
});

describe('a sentence with a hyphen is found in the piece', () => {
  it('"write-up" is found where it stands (the pattern threw, and a fix said its sentences were not read)', () => {
    const piece = 'Before. Our internal write-up ran to 13 figures. After.';
    expect(placesOf(piece, 'Our internal write-up ran to 13 figures.')).toEqual([{ start: 8, end: 48 }]);
  });
});
