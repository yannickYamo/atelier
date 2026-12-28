// atelier/providers/anthropic.ts — ONE implementation of InferenceClient. Not core, not an adapter.
//
// Deliberately outside core/: this file knows a vendor, and core must not. Deliberately outside
// adapters/: a host is where a skill RUNS, a provider is what INFERS — conflating them is how a system
// ends up unable to change model without changing harness.
//
// The stable/variable split from the interface is honoured here, which is where the ~9x saving lives:
// the instructions are marked cache_control and the corpus is not.

import Anthropic from '@anthropic-ai/sdk';
import type { InferenceClient, InferenceRequest, InferenceResult, InferenceTermination } from '../core/inference/client.js';
import { budgetUsd, inferenceTimeoutMs, inferenceSignal, INFERENCE_MAX_RETRIES, countAdapterRetry, hasInferenceDeadline, recordDiscardedUsage, GenerationIncomplete, ModelUnavailable, isUnknownModel } from '../core/inference/client.js';
import { ANTHROPIC_PRICING, costOf, priceFor, type Pricing } from './pricing.js';
import { traceCall } from '../core/state/trace.js';

export type { Pricing } from './pricing.js';

/**
 * Anthropic's `stop_reason` vocabulary, mapped to the one core understands.
 *
 * Exported because a mapping that can only be exercised through a paid API call is a mapping nobody
 * checks. `null` happens on a streaming-shaped response and is not a completion.
 *
 * `tool_use` is COMPLETE: every request here asks for a tool call, so ending in one is the success
 * path. See `InferenceTermination`.
 */
export const anthropicTermination = (stopReason: string | null): InferenceTermination => {
  switch (stopReason) {
    case 'end_turn': case 'stop_sequence': case 'tool_use': return { kind: 'COMPLETE' };
    case 'max_tokens': return { kind: 'MAX_TOKENS' };
    case 'refusal': return { kind: 'REFUSAL' };
    default: return { kind: 'OTHER', providerValue: stopReason ?? 'null' };
  }
};

/**
 * AN ACCOUNT REFUSAL, SAID IN ONE LINE. A provider that will not serve this key (no credit left, a key it
 * does not recognise, one it forbids, or one over its rate or budget limit) answered with its raw error
 * JSON, which the CLI printed whole: a wall of braces around the one sentence a person needed. This
 * returns that sentence, with the request id a support ticket needs, or null when the failure is anything else.
 *
 * Shared by both providers and the CLI's last-resort error path, so the wording lives in one place.
 */
export function accountRefusal(status: number | undefined, body: string, requestId?: string | null): string | null {
  const id = requestId ?? /"request_id"\s*:\s*"([^"]+)"/.exec(body)?.[1] ?? /\b(req_[A-Za-z0-9]+)/.exec(body)?.[1] ?? null;
  const tail = id ? ` (request id ${id})` : '';
  if (status === 400 && /credit balance is too low|insufficient[_ ](?:credit|funds|quota)|exceeded your current quota/i.test(body)) {
    return `the API key has no credit left: add credits, or set another key${tail}.`;
  }
  if (status === 401) return `the API key was not accepted (HTTP 401): check it, or set another key${tail}.`;
  if (status === 403) return `the API key is not allowed to make this call (HTTP 403): check its permissions, or set another key${tail}.`;
  if (status === 429) return `the backend is limiting this key (HTTP 429: a rate or budget limit). Nothing more was spent; try again when the limit resets${tail}.`;
  return null;
}

// ── FORCED TOOL CHOICE, WHERE THE MODEL STILL ACCEPTS IT ─────────────────────────────────────────
//
// Every call here asks for one tool call whose input is the answer. Forcing it (`tool_choice: tool`) is
// what the qualified instruments were measured with, so it stays wherever a model accepts it. Claude Opus
// 5.5, Sonnet 5.5 and Fable 5.1 answer it with a 400; for those the call is made with `auto` and an
// explicit instruction to use the tool, and a reply without the tool call still fails closed below.
// Structured outputs (`output_config.format`) were not used: they do not support the number bounds and
// some array constraints these schemas carry, and moving every instrument to them would change what was
// measured.

/** Models this process has seen refuse forced tool choice. Learned from the API's own 400, not listed. */
const noForcedChoice = new Set<string>();
const fixedSampling = (model: string): boolean => /^claude-(?:fable-5-2|(?:sonnet|opus|haiku)-5-5)(?:[-.:]|$)/i.test(model);
const alwaysAdaptive = (model: string): boolean => /^claude-(?:fable-5-2|opus-5-5)(?:[-.:]|$)/i.test(model);
/**
 * ROOM TO THINK. A model whose thinking cannot be turned off spends it out of `max_tokens`: a reading sized for its answer
 * alone (400 tokens for which sentences a fix is about) was cut before the answer, and the reader was reported as failed.
 * The caller's limit stays the limit on the answer it sized; the thinking gets its own room on top. A ceiling, not a
 * target: a model that thinks little is billed for what it writes.
 */
/** How long a reading may take: 60 s, and 15 ms a token asked for past that, to 240 s at most (4,000 tokens: 60 s; 16,000: 240 s). */
export const READING_TIMEOUT_MS = (maxTokens: number): number => Math.max(60_000, Math.min(240_000, maxTokens * 15));
export const THINKING_ROOM = 8000;
const roomFor = (model: string): number => (alwaysAdaptive(model) ? THINKING_ROOM : 0);
/** Models that rejected a `temperature` setting: asked once, then called without one. */
const noTemperature = new Set<string>();
/** Models that refused `output_config.effort`: a prose call to them is sent without it, once known. */
const noEffort = new Set<string>();
/**
 * Endpoints that rejected `thinking: disabled`: asked once, then called without it. Every call forces a tool call,
 * which extended thinking does not take; a gateway that turns thinking on unless told otherwise answered with
 * empty or refused calls, so arms meant to be the same writer were not. Disabled is sent, and learned off on a 400.
 */
const noThinkingField = new Set<string>();
/**
 * Models that take thinking off as `between_tools` rather than `disabled` (the API's own 400 says which: "send
 * thinking: between_tools instead of disabled"): asked once, then called with that form. The model does not think
 * before answering either way; the short notes it writes between tool calls come back as thinking blocks, counted
 * below as any other. Sonnet 5.5 is known to, so no run opens with a refused call; Opus 5.5 is sent no thinking field.
 */
const betweenTools = new Set<string>(['claude-sonnet-5-5']);
/** Whether an error is the API asking for `between_tools` in place of `disabled`. */
export const wantsBetweenTools = (e: unknown): boolean => {
  const f = statusAndBody(e);
  return f?.status === 400 && /between_tools/i.test(f.body) && /disabled/i.test(f.body);
};

/**
 * Whether an error is the endpoint refusing the `thinking` FIELD itself (a 400 that names it as an extra, unknown or
 * unsupported input). A 400 that mentions thinking for another reason ("thinking may not be enabled when tool_choice
 * forces tool use", from an endpoint that turned thinking on anyway) is not that, and dropping the field would not cure it.
 */
export const refusesThinking = (e: unknown): boolean => {
  const f = statusAndBody(e);
  return f?.status === 400 && /thinking/i.test(f.body) && !/tool_choice/i.test(f.body)
    && /extra inputs|not permitted|unknown (?:field|parameter)|unrecognized|unsupported (?:field|parameter)|not supported/i.test(f.body);
};

/** Whether an error is the API refusing a temperature setting for this model (a 400 that names it). */
/** Whether an error is the API refusing the effort setting for this model: a 400 that names `effort` or `output_config`. */
export const refusesEffort = (e: unknown): boolean => {
  const f = statusAndBody(e);
  return f?.status === 400 && /effort|output_config/i.test(f.body);
};

export const refusesTemperature = (e: unknown): boolean => {
  const f = statusAndBody(e);
  return f?.status === 400 && /temperature/i.test(f.body);
};

/**
 * Whether an error is the API refusing forced tool choice for this model: a 400 that names `tool_choice`
 * and says it is not supported. Matched loosely, so a reworded message still takes the fallback; the
 * cost of a false match is one extra call with `auto`, which still fails closed.
 */
export const refusesForcedChoice = (e: unknown): boolean => {
  const f = statusAndBody(e);
  return f?.status === 400 && /tool_choice/i.test(f.body) && /not supported|unsupported|not allowed/i.test(f.body);
};

/** An SDK error's status and body, as `accountRefusal` and `isUnknownModel` read them. */
const statusAndBody = (e: unknown): { status: number | undefined; body: string; requestId: string | null } | null => {
  if (!(e instanceof Anthropic.APIError)) return null;
  const status: unknown = e.status;
  return { status: typeof status === 'number' ? status : undefined, body: JSON.stringify(e.error ?? null) + e.message, requestId: e.requestID ?? null };
};

/** A provider failure said plainly: an account refusal in one line, an unknown model as ModelUnavailable. */
const plainFailure = (e: unknown, modelId: string): Error | null => {
  const f = statusAndBody(e);
  if (!f) return null;
  const refusal = accountRefusal(f.status, f.body, f.requestId);
  if (refusal) return new Error(refusal, { cause: e });
  return isUnknownModel(f.status, f.body) ? new ModelUnavailable(modelId, f.body) : null;
};

export class AnthropicInferenceClient implements InferenceClient {
  private readonly client: Anthropic;
  constructor(private readonly modelId: string, apiKey?: string, private readonly pricing: Pricing | null = priceFor(ANTHROPIC_PRICING, modelId),
    /** `--temperature`, sent on every call that sets none of its own; it used to be recorded and never sent */
    private readonly defaultTemperature?: number) {
    // Two credential forms, both the SDK's own: an API key, or a bearer token (ANTHROPIC_AUTH_TOKEN),
    // which is what a corporate gateway issues. Accepting only the first blocked anyone behind one
    // before the SDK was ever reached. The SDK reads ANTHROPIC_BASE_URL itself.
    const key = apiKey ?? process.env.ANTHROPIC_API_KEY;
    const authToken = apiKey ? undefined : process.env.ANTHROPIC_AUTH_TOKEN;
    if (!key && !authToken) {
      throw new Error(
        'Neither ANTHROPIC_API_KEY nor ANTHROPIC_AUTH_TOKEN is set.\n'
        + '  export ANTHROPIC_API_KEY=sk-...\n'
        + '  Behind a company gateway: export ANTHROPIC_AUTH_TOKEN=... and ANTHROPIC_BASE_URL=https://<your gateway>\n'
        + 'Atelier needs an inference provider for this step. Your corpus, standard and outputs '
        + 'stay on this machine; nothing is sent anywhere except that one call.',
      );
    }
    // Retries stated rather than inherited. The SDK's own default is the same number; naming it
    // here is what lets a reader work out the worst case from this file instead of from the SDK's.
    this.client = new Anthropic({ apiKey: key ?? null, authToken: authToken ?? null, maxRetries: INFERENCE_MAX_RETRIES });
  }

  async complete(req: InferenceRequest): Promise<InferenceResult> {
    traceCall(req.toolName);
    if (req.plain) return this.completePlain(req, req.plain);
    let res: Anthropic.Message;
    // What THIS call was sent with, read before it leaves. Calls made side by side (the taste reader's, a claim
    // reader's) are all refused for the same reason at once: the first to come back records it, and the others must
    // still be sent again. Judged by what the set says on return, they were taken for a second refusal and thrown,
    // and a reader was reported as "could not run" on a model that only takes no temperature.
    const withTemperature = !fixedSampling(this.modelId) && !noTemperature.has(this.modelId) && (req.temperature ?? this.defaultTemperature) !== undefined;
    // Sonnet 5.5 and Opus 5.5 reject forced tools on supported gateways. Other models retain the learned fallback.
    const forced = !/^claude-(?:sonnet-5-5|opus-5-5|fable-5-2)(?:[-.:]|$)/i.test(this.modelId) && !noForcedChoice.has(this.modelId);
    const withThinking = !alwaysAdaptive(this.modelId) && !noThinkingField.has(this.modelId);
    const withBetween = betweenTools.has(this.modelId);
    try {
      res = await this.create(req, forced);
      // ASKED IN WORDS, ANSWERED IN WORDS: a reply under `auto` that ended with no tool call is asked for once more.
      if (!forced && res.stop_reason === 'end_turn' && !res.content.some((c) => c.type === 'tool_use')) {
        this.discard(res);
        countAdapterRetry();
        res = await this.create(req, forced);
      }
    } catch (e) {
      // A model that takes no temperature: remembered, and the same call sent again without one.
      if (refusesTemperature(e) && withTemperature) {
        noTemperature.add(this.modelId);
        countAdapterRetry(); return this.complete(req);
      }
      if (wantsBetweenTools(e) && !withBetween) {
        betweenTools.add(this.modelId);
        countAdapterRetry(); return this.complete(req);
      }
      if (refusesThinking(e) && withThinking) {
        noThinkingField.add(this.modelId);
        countAdapterRetry(); return this.complete(req);
      }
      // Once only: a call already sent without forced choice that is still refused for it is an error, not a loop of paid calls.
      if (!refusesForcedChoice(e) || !forced) throw plainFailure(e, this.modelId) ?? e;
      // A model can refuse both, one 400 at a time: the call without forced choice may then be refused for its
      // temperature. Asked again from the top, each refusal is remembered once, so this ends.
      noForcedChoice.add(this.modelId);
      countAdapterRetry(); return this.complete(req);
    }
    // what THIS call was sent with, not what the shared set says on return
    return { ...this.read(req, res), thinkingSent: withThinking ? 'disabled' : null };
  }

  /**
   * ONE PIECE AS PROSE (`req.plain`): no tool, no thinking field, the effort asked for, streamed so a long piece is never
   * cut by a request timeout. The reply's text is the piece. A model that takes no temperature is remembered as above.
   */
  private async completePlain(req: InferenceRequest, plain: NonNullable<InferenceRequest['plain']>): Promise<InferenceResult> {
    const temperature = fixedSampling(this.modelId) || noTemperature.has(this.modelId) ? undefined : req.temperature ?? this.defaultTemperature;
    let res: Anthropic.Message;
    try {
      res = await this.client.messages.stream({
        model: this.modelId,
        // a piece asked for as prose is sized by its caller with the thinking in mind (and may be capped by the person): no room is added
        max_tokens: req.maxTokens,
        ...(temperature === undefined ? {} : { temperature }),
        ...(plain.effort && !noEffort.has(this.modelId) ? { output_config: { effort: plain.effort } } : {}),
        system: [
          ...(req.stableBlock ? [{ type: 'text' as const, text: req.stableBlock, cache_control: { type: 'ephemeral' as const } }] : []),
          ...(req.variableBlock ? [{ type: 'text' as const, text: req.variableBlock, ...(req.cacheVariableBlock ? { cache_control: { type: 'ephemeral' as const } } : {}) }] : []),
        ],
        messages: [{ role: 'user', content: req.userMessage }],
      }, { timeout: inferenceTimeoutMs(req.maxTokens, 180_000), signal: inferenceSignal(), ...(hasInferenceDeadline() ? { maxRetries: 0 } : {}) }).finalMessage();
    } catch (e) {
      if (refusesTemperature(e) && temperature !== undefined) { noTemperature.add(this.modelId); countAdapterRetry(); return this.completePlain(req, plain); }
      // A model that takes no effort setting: remembered, and the piece asked for again without it.
      if (refusesEffort(e) && plain.effort && !noEffort.has(this.modelId)) { noEffort.add(this.modelId); countAdapterRetry(); return this.completePlain(req, plain); }
      throw plainFailure(e, this.modelId) ?? e;
    }
    const u = res.usage as { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
    const termination = anthropicTermination(res.stop_reason);
    if (termination.kind !== 'COMPLETE') {
      this.discard(res);
      throw new GenerationIncomplete(termination, termination.kind === 'MAX_TOKENS'
        ? `the model stopped at the ${req.maxTokens}-token limit before finishing the piece. Nothing was recorded.`
        : `${this.modelId} stopped for "${termination.kind === 'OTHER' ? termination.providerValue : termination.kind}" before finishing the piece (call: ${req.toolName}). Nothing was recorded.`, u.output_tokens);
    }
    const text = res.content.filter((c): c is Anthropic.TextBlock => c.type === 'text').map((c) => c.text).join('');
    const usage = { inputTokens: u.input_tokens, cacheReadTokens: u.cache_read_input_tokens ?? 0, cacheWriteTokens: u.cache_creation_input_tokens ?? 0, outputTokens: u.output_tokens };
    const cost = costOf(this.pricing, usage, false);
    const thinkingBlocks = res.content.filter((c) => c.type === 'thinking' || c.type === 'redacted_thinking').length;
    return { json: { piece: text }, modelId: res.model, ...usage, cost, costUsd: budgetUsd(cost), logprobs: null, termination,
      temperatureSent: temperature ?? null, thinkingBlocks, thinkingSent: null };
  }

  /** One request. `forced`: the tool call is required; otherwise it is asked for in words. */
  private create(req: InferenceRequest, forced: boolean): Promise<Anthropic.Message> {
    const temperature = fixedSampling(this.modelId) || noTemperature.has(this.modelId) ? undefined : req.temperature ?? this.defaultTemperature;
    return this.client.messages.create({
      model: this.modelId,
      max_tokens: req.maxTokens + roomFor(this.modelId),
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- older models and gateways take it; a refusal is caught and remembered (noTemperature)
      ...(temperature === undefined ? {} : { temperature }),
      // `between_tools` is what the newest models take for thinking off; the SDK's type lags the API, so it is cast
      ...(alwaysAdaptive(this.modelId) || noThinkingField.has(this.modelId) ? {} : betweenTools.has(this.modelId) ? { thinking: { type: 'between_tools' } as unknown as { type: 'disabled' } } : { thinking: { type: 'disabled' as const } }),
      // STABLE first and cached; VARIABLE second and not, unless the caller says it repeats across a run's calls
      // (`cacheVariableBlock`: the claim reader's material). Reversing these still works and costs ~9x.
      //
      // AN EMPTY STABLE BLOCK IS OMITTED, NOT SENT EMPTY. The API rejects `cache_control` on an empty
      // text block outright — "cache_control cannot be set for empty text blocks" — so a request with
      // nothing to cache fails before it is answered.
      //
      // That is not a hypothetical shape. It is exactly what a BARE control arm sends: the condition
      // with no Atelier-derived carrier at all. The whole arm was unrunnable against a real provider
      // and no test saw it, because every test that exercises this path replaces the provider. The
      // first live run found it on its first attempt.
      system: [
        ...(req.stableBlock
          ? [{ type: 'text' as const, text: req.stableBlock, cache_control: { type: 'ephemeral' as const } }]
          : []),
        ...(req.variableBlock
          ? [{ type: 'text' as const, text: req.variableBlock, ...(req.cacheVariableBlock ? { cache_control: { type: 'ephemeral' as const } } : {}) }]
          : []),
      ],
      messages: [{ role: 'user', content: forced ? req.userMessage : `${req.userMessage}\n\nAnswer by calling the ${req.toolName} tool, once.` }],
      tools: [{ name: req.toolName, description: req.toolDescription, input_schema: req.schema as Anthropic.Tool.InputSchema }],
      tool_choice: forced ? { type: 'tool', name: req.toolName } : { type: 'auto' },
    }, {
      // Per-request, because the bound depends on how much was asked for. Without it this inherits
      // the SDK's ten-minute default on every call regardless of size, and a stalled discovery run
      // spends twenty minutes over two retries before saying anything.
      // sixty seconds for a short reading; a reading asked for a long answer (the claim reader's 16,000 tokens, every figure of
      // a 4,000-word piece) gets the time to write it, up to four minutes: at sixty seconds it timed out and the piece was
      // read by the pattern check alone
      timeout: inferenceTimeoutMs(req.maxTokens, READING_TIMEOUT_MS(req.maxTokens)), signal: inferenceSignal(),
      ...(hasInferenceDeadline() ? { maxRetries: 0 } : {}),
    });
  }

  private discard(res: Anthropic.Message): void {
    const u = res.usage;
    const usage = { inputTokens: u.input_tokens, outputTokens: u.output_tokens, cacheReadTokens: u.cache_read_input_tokens ?? 0, cacheWriteTokens: u.cache_creation_input_tokens ?? 0 };
    recordDiscardedUsage(costOf(this.pricing, usage, false), usage);
  }

  /** The response, read: termination first, then the tool call. An account refusal or unknown model was said plainly above. */
  private read(req: InferenceRequest, res: Anthropic.Message): InferenceResult {
    const u = res.usage as { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
    const termination = anthropicTermination(res.stop_reason);

    // TERMINATION IS CHECKED BEFORE THE PAYLOAD, and the order is the point. Asking "is there a
    // tool_use block?" first turns a truncation into "the schema was not satisfied" — a content
    // failure that reads as the model's fault, on a call the model was never allowed to finish.
    // That misattribution is what a retracted coverage effect was built on.
    if (termination.kind !== 'COMPLETE') {
      this.discard(res);
      throw new GenerationIncomplete(termination,
        termination.kind === 'MAX_TOKENS'
          ? `the model stopped at the ${req.maxTokens}-token limit before completing the object. `
            + 'A truncated structured output is not a partial answer, it is an unparseable one. Nothing was recorded.'
          : `${this.modelId} stopped for "${termination.kind === 'OTHER' ? termination.providerValue : termination.kind}" before completing the object (call: ${req.toolName}). Nothing was recorded.`,
        u.output_tokens);
    }

    const block = res.content.find((c): c is Anthropic.ToolUseBlock => c.type === 'tool_use');
    if (!block) {
      this.discard(res);
      throw new Error(`inference returned no tool_use block (stop_reason: ${res.stop_reason}). The schema was not satisfied.`);
    }

    const usage = {
      inputTokens: u.input_tokens, cacheReadTokens: u.cache_read_input_tokens ?? 0,
      cacheWriteTokens: u.cache_creation_input_tokens ?? 0, outputTokens: u.output_tokens,
    };
    const cost = costOf(this.pricing, usage, false);
    // `res.model` and not `this.modelId`: an alias resolves server-side, and the RuntimeBinding needs
    // to record what answered rather than what we asked for.
    // NULL, AND IT IS A PROTOCOL FACT RATHER THAN AN OMISSION. The Messages API does not expose
    // per-token logprobs, so an instrument that reads a distribution cannot run on this adapter. It
    // must say which backend it needs instead of quietly producing a weaker reading here.
    const temperatureSent = fixedSampling(this.modelId) || noTemperature.has(this.modelId) ? null : req.temperature ?? this.defaultTemperature ?? null;
    // Sent with thinking off, a response should hold no thinking block; one that does is counted, never dropped silently.
    const thinkingBlocks = res.content.filter((c) => c.type === 'thinking' || c.type === 'redacted_thinking').length;
    return { json: block.input, modelId: res.model, ...usage, cost, costUsd: budgetUsd(cost), logprobs: null, termination, temperatureSent, thinkingBlocks };
  }
}
