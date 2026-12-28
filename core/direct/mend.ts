/**
 * THE SENTENCES THAT SAY MORE THAN, OR OTHER THAN, WHAT WAS GIVEN ARE MENDED ONCE, NOT ONLY LISTED. A field run of
 * 16 Dec 2026 delivered "a check right before the last change" where the notes put it after, and the person had to find
 * and fix it by hand. The claim reading (./strength.ts) finds such sentences; this reading rewrites only those, from the
 * notes, and the run keeps a rewrite only where the claim reading then finds nothing in it and no rule code counts is
 * newly broken (cli/direct.ts). Where the notes do not settle what is right, the sentence is left and stays listed.
 */
import type { Reading } from '../inference/reading.js';
import { figuresIn } from './facts.js';
import { PIECE_READ_MAX } from './strength.js';

export interface MendInput { readonly piece: string; readonly given: string; readonly found: readonly { readonly sentence: string; readonly says: string }[] }
export interface Mend { readonly sentence: string; readonly as: string }
export interface MendReading { readonly fixes: readonly Mend[] }

export const MEND_SYSTEM = `You are the author's editor. Each sentence listed below, from the piece, says more than the notes do on its point, or says something different from them. Rewrite each one so it says what the notes say on that point and no more: in the piece's own voice and words, about as long, changing as few words as you can, so it still reads in its place. Keep every figure as the notes give it. Where the notes can be read more than one way on that point, or do not say what is right, leave the sentence out of your answer.`;

const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();

export const MEND_GIVEN: Reading<MendInput, MendReading> = {
  id: 'mend-given', version: '1',
  system: MEND_SYSTEM,
  schema: { type: 'object', properties: { fixes: { type: 'array', items: { type: 'object', properties: { sentence: { type: 'string' }, as: { type: 'string' } }, required: ['sentence', 'as'], additionalProperties: false } } }, required: ['fixes'], additionalProperties: false },
  toolName: 'emit_mends', toolDescription: 'Each listed sentence, copied exactly, with what it becomes so it says what the notes say.',
  maxTokens: 4000, estimateUsd: 0.1,
  prompt(input) {
    return `The notes:\n<notes>\n${input.given.slice(0, 60_000)}\n</notes>\n\nThe piece:\n<piece>\n${input.piece.slice(0, PIECE_READ_MAX)}\n</piece>\n\nThe sentences to rewrite, each with the words that go beyond the notes:\n${input.found.map((f) => `- "${flat(f.sentence)}" (${flat(f.says)})`).join('\n')}`;
  },
  decide(input) { return input.found.length && input.piece.trim() && input.given.trim() ? null : { fixes: [] }; },
  ground(raw, input) {
    const r = raw as { fixes?: unknown } | null;
    if (!r || !Array.isArray(r.fixes)) return null;
    const listed = new Set(input.found.map((f) => flat(f.sentence))); const given = figuresIn(input.given); const seen = new Set<string>();
    const fixes = (r.fixes as Record<string, unknown>[]).flatMap((x) => {
      const [sentence, as] = [x.sentence, x.as].map((v) => (typeof v === 'string' ? flat(v) : ''));
      // only a listed sentence, standing in the piece, once; a rewrite that says something, near its length, with no figure the notes lack
      if (!listed.has(sentence) || seen.has(sentence) || !flat(input.piece).includes(sentence) || !as || as === sentence) return [];
      if (as.length * 2 < sentence.length || as.length > sentence.length * 2 + 40) return [];
      if ([...figuresIn(as)].some((f) => !given.has(f))) return [];
      seen.add(sentence);
      return [{ sentence, as }];
    });
    return { fixes };
  },
  floor() { return { fixes: [] }; },
};
