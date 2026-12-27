// tests/atelier-thinking-room.test.ts — A READING ON A MODEL THAT ALWAYS THINKS HAS ROOM TO ANSWER (27 Dec 2026).
//
// A reading is sized for its answer (400 tokens for which sentences a fix is about). A model whose thinking cannot be
// turned off spends that thinking out of the same limit, so the answer was cut and the reader reported as failed.
// Intercepted at the SDK boundary: what is sent is the caller's limit plus the room, only on such a model, and never on
// a piece asked for as prose (its caller sizes it, and the person may cap it).
import { describe, it, expect } from 'vitest';
import { AnthropicInferenceClient, THINKING_ROOM } from '../providers/anthropic.js';

const READING = { stableBlock: 'how to read', variableBlock: '', userMessage: 'Which sentences?', toolName: 'emit_fix_scope', toolDescription: 'Say which.',
  schema: { type: 'object', properties: { whole: { type: 'boolean' } } }, maxTokens: 400 };
const toolAnswer = { stop_reason: 'tool_use', model: 'm', usage: { input_tokens: 10, output_tokens: 20 }, content: [{ type: 'tool_use', id: 't', name: 'emit_fix_scope', input: { whole: false } }] };
const textAnswer = { stop_reason: 'end_turn', model: 'm', usage: { input_tokens: 10, output_tokens: 20 }, content: [{ type: 'text', text: 'The piece.' }] };

const sentBy = async (model: string, req: object): Promise<Record<string, unknown>> => {
  const c = new AnthropicInferenceClient(model, 'sk-ant-test-key');
  const sent: Record<string, unknown>[] = [];
  (c as unknown as { client: unknown }).client = { messages: {
    create: async (p: Record<string, unknown>) => { sent.push(p); return toolAnswer; },
    stream: (p: Record<string, unknown>) => { sent.push(p); return { finalMessage: async () => textAnswer }; } } };
  await c.complete(req as Parameters<AnthropicInferenceClient['complete']>[0]);
  return sent[0];
};

describe('room to think', () => {
  it('the room is 8000 tokens', () => { expect(THINKING_ROOM).toBe(8000); });
  it('a reading on a model that always thinks is sent its 400 plus the room: 8400', async () => {
    expect((await sentBy('claude-opus-5-5', READING)).max_tokens).toBe(8400);
    expect((await sentBy('claude-fable-5-2', READING)).max_tokens).toBe(8400);
  });
  it('a reading on a model whose thinking is turned off is sent what it asked: 400', async () => {
    expect((await sentBy('claude-haiku-4-5', READING)).max_tokens).toBe(400);
  });
  it('a piece asked for as prose keeps its caller\'s limit on every model', async () => {
    expect((await sentBy('claude-opus-5-5', { ...READING, toolName: 'emit_piece', maxTokens: 32000, plain: { effort: 'high' } })).max_tokens).toBe(32000);
  });
});
