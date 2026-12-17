// atelier/core/direct/pieces.ts — THE AUTHOR'S PIECES THE DIRECT WRITER CHOOSES FROM, AND HOW MANY FIT.
//
// The writer that beat every compiled path in blind tests was the plainest one: the author's pieces of the kind asked
// for, pasted whole, with the material and the task, then one self-review against the same pieces. So the direct
// writer (cli/direct.ts) serves pieces, not rules. This module lists the pieces a skill holds (every piece it was built
// from, and every piece the person kept from a run, `atelier keep`), and fits a chosen order of them into a budget.
//
// Which pieces suit a request is a reading (./route.ts). Its floor, when no model can read, is here: the pieces whose
// words the request shares most, weighed by how rare each word is across the pieces. A floor, said as one, never the
// decision where a reading could be made.

import { headingBlocks, proseWordsOf, proseSentencesOf } from '../observers/text.js';

/** One piece the writer may be shown. */
export interface Piece {
  /** `p1`, `p2`, … in catalogue order: what a reading answers with */
  readonly id: string;
  readonly text: string;
  /** the request the piece answered, where its file or its run carried one */
  readonly request: string | null;
  /** kept by the person from a run (`atelier keep`): writing they approved, newest first in the catalogue */
  readonly kept: boolean;
}

/** The characters of whole pieces one request is shown by default: about 20,000 tokens, the scale the winning baseline used. */
export const PIECE_BUDGET_CHARS = 80_000;

/** The pieces in one list: the person's kept pieces first (newest first), then the pieces the skill was built from. */
export function catalogueOf(built: readonly { readonly text: string; readonly request: string | null }[], kept: readonly { readonly text: string; readonly request: string | null }[] = []): Piece[] {
  const seen = new Set<string>();
  const out: Piece[] = [];
  for (const [list, isKept] of [[kept, true], [built, false]] as const) {
    for (const p of list) {
      const key = p.text.replace(/\s+/g, ' ').trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({ id: `p${out.length + 1}`, text: p.text.trim(), request: p.request?.trim() ? p.request.trim() : null, kept: isKept });
    }
  }
  return out;
}

/** The first line of a piece, without its heading marks: what a catalogue entry is named by. */
export const titleOf = (text: string): string => (text.split('\n').find((l) => l.trim())?.replace(/^#+\s*/, '').trim() ?? '').slice(0, 160);

/**
 * The pieces in `order`, as many as fit `budget` characters; the first always, whole, whatever its length (a piece is
 * never cut: a cut piece teaches a cut ending). Ids not in the catalogue are skipped, and none is taken twice.
 */
export function withinBudget(pieces: readonly Piece[], order: readonly string[], budget = PIECE_BUDGET_CHARS, maxPieces = Infinity): Piece[] {
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const out: Piece[] = [];
  let used = 0;
  for (const id of order) {
    if (out.length >= maxPieces) break;
    const p = byId.get(id);
    if (!p || out.includes(p)) continue;
    if (out.length && used + p.text.length > budget) continue;
    out.push(p);
    used += p.text.length;
  }
  return out;
}

/**
 * A PASSAGE THAT STANDS WORD FOR WORD IN SEVERAL OF THE PIECES. Five essays of one author each ended with the same
 * 60-word note about the author, and every essay written from them ended with it too (ten traced runs, 11 Dec 2026).
 * Code can count that a passage repeats; whether it is the author's writing (a sign-off, a closing call) or part of the
 * page the piece was published on is a reading (./route.ts), never decided here.
 */
export interface Repeated { readonly id: string; readonly text: string; /** how many of the pieces hold it */ readonly pieces: number }
/** The fewest words of a passage worth asking about, and the fewest pieces it must stand in. */
export const REPEATED_WORDS = 15;
export const REPEATED_PIECES = 3;
const blocksOf = (text: string): string[] => text.split(/\n\s*\n/).map((b) => b.replace(/\s+/g, ' ').trim()).filter(Boolean);

/** The passages (whole paragraphs) that stand in three or more of the pieces, the most repeated first, six at most. */
export function repeatedPassages(pieces: readonly Piece[]): Repeated[] {
  const held = new Map<string, number>();
  for (const p of pieces) for (const b of new Set(blocksOf(p.text))) if (b.split(' ').length >= REPEATED_WORDS) held.set(b, (held.get(b) ?? 0) + 1);
  return [...held].filter(([, n]) => n >= REPEATED_PIECES).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 6)
    .map(([text, n], i) => ({ id: `r${i + 1}`, text, pieces: n }));
}

/** The piece without the given passages; the paragraphs around them are left as they were. */
export function withoutPassages(piece: Piece, passages: readonly string[]): Piece {
  if (!passages.length) return piece;
  const out = new Set(passages);
  const kept = piece.text.split(/\n\s*\n/).filter((b) => !out.has(b.replace(/\s+/g, ' ').trim()));
  return { ...piece, text: kept.join('\n\n').trim() };
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
const wordsOf = (s: string): string[] => (s.toLowerCase().match(WORD) ?? []).filter((w) => w.length > 2);

/**
 * THE FLOOR: the pieces ranked by the words they share with the request, each word weighed by how few pieces hold it
 * (a word every piece holds says nothing about which one is near). Kept pieces and the order of the catalogue break ties.
 */
export function lexicalOrder(pieces: readonly Piece[], request: string): string[] {
  const asked = new Set(wordsOf(request));
  const sets = pieces.map((p) => new Set(wordsOf(`${p.request ?? ''} ${p.text}`)));
  const df = new Map<string, number>();
  for (const s of sets) for (const w of s) if (asked.has(w)) df.set(w, (df.get(w) ?? 0) + 1);
  const n = pieces.length;
  const score = (i: number): number => {
    let x = 0;
    for (const w of asked) if (sets[i].has(w)) x += Math.log(1 + n / (df.get(w) ?? 1));
    return x;
  };
  return pieces.map((p, i) => ({ id: p.id, s: score(i), i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.id);
}

/**
 * HOW A TEXT IS BUILT, IN TWO COUNTS a writer's own habits move first: headings for every 1,000 words, and the share of
 * its sentences of six words or fewer. Counted on the author's pieces and on the draft alike, never against a number of
 * ours: the author's own rate is the only bar (a study of 11 Dec: pieces carried 2.5 more headings per 1,000 words and
 * 6 points more short sentences than their authors', and the readers named exactly that).
 */
export interface Build { readonly words: number; readonly headings: number; readonly sentences: number; readonly short: number;
  /** sentences of LONG_SENTENCE_WORDS or more; and, of the texts with ten sentences or more, the highest share of short and of long ones */
  readonly long: number; readonly shortTop: number; readonly longTop: number }
export const SHORT_SENTENCE_WORDS = 6;
export const LONG_SENTENCE_WORDS = 30;
export function buildOf(texts: readonly string[]): Build {
  let words = 0; let headings = 0; let sentences = 0; let short = 0; let long = 0; let shortTop = 0; let longTop = 0;
  for (const raw of texts) {
    // a piece's title is its first heading: no heading of the piece's body
    const text = raw.trim();
    const titled = /^(?:#\s|[^\n]+\n(?:=+|-+)\s*(?:\n|$))/.test(text);
    headings += Math.max(0, headingBlocks(text).length - (titled ? 1 : 0));
    words += proseWordsOf(text);
    const ss = proseSentencesOf(text);
    const [sh, lo] = [ss.filter((s) => s.words <= SHORT_SENTENCE_WORDS).length, ss.filter((s) => s.words >= LONG_SENTENCE_WORDS).length];
    sentences += ss.length; short += sh; long += lo;
    if (ss.length >= 10) { shortTop = Math.max(shortTop, sh / ss.length); longTop = Math.max(longTop, lo / ss.length); }
  }
  return { words, headings, sentences, short, long, shortTop, longTop };
}

/** HOW A TEXT READS, FOR THE RECORD ONLY: the share of short and long sentences, commas a sentence, "you" and "I" per
 *  1,000 words. Never told to the writer or the review; kept for draft, piece and the author's pieces alike, so a run
 *  shows which step moved what. */
export interface Shape { readonly short: number; readonly long: number; readonly commas: number; readonly you: number; readonly i: number }
export function shapeOf(texts: readonly string[]): Shape {
  const ss = texts.flatMap((t) => proseSentencesOf(t.trim())); const n = Math.max(1, ss.length);
  const words = Math.max(1, ss.reduce((a, x) => a + x.words, 0)); const all = ss.map((x) => x.text).join(' ');
  const r = (x: number): number => Math.round(x * 1000) / 1000;
  const per = (re: RegExp): number => Math.round(((all.match(re) ?? []).length / words) * 10_000) / 10;
  return { short: r(ss.filter((x) => x.words <= SHORT_SENTENCE_WORDS).length / n), long: r(ss.filter((x) => x.words >= LONG_SENTENCE_WORDS).length / n),
    commas: r((all.match(/,/g) ?? []).length / n), you: per(/\byou(?:'[a-z]+|r|rs|rself)?\b/gi), i: per(/\bI(?:'[a-z]+)?\b/g) };
}

/** Where the draft is built unlike the author's pieces, in the two counts, said to the review as counts of both; '' where it is not. */
export function buildGapNote(draft: Build, theirs: Build): string {
  if (theirs.words < 200 || draft.words < 100 || theirs.sentences < 10 || draft.sentences < 5) return '';
  const out: string[] = [];
  // headings: what the author's rate gives a piece of this length, and one heading of margin
  const expected = (theirs.headings / theirs.words) * draft.words;
  if (draft.headings > Math.ceil(expected) + (theirs.headings === 0 ? 0 : 1)) {
    out.push(theirs.headings === 0
      ? `The draft carries ${draft.headings} heading${draft.headings === 1 ? '' : 's'} under its title; the author's pieces above carry none. Take them out and let the paragraphs carry the turns, as theirs do.`
      : `The draft carries ${draft.headings} headings under its title; at the rate of the author's pieces above, a piece of this length carries about ${Math.round(expected)}. Keep only the headings they would.`);
  }
  // SENTENCE LENGTH, AT BOTH ENDS. Told only of short sentences, a review joined them with no brake: long ones went from
  // 6% to 10% and the piece read heavy (a field run of 16 Dec). Each end is said only past the author's own range (the
  // highest share in any one of their pieces, and four points over their pooled share), with the other end as its limit.
  const pct = (x: number): number => Math.round(x * 100);
  const [shortOwn, longOwn] = [theirs.short / theirs.sentences, theirs.long / theirs.sentences];
  const [shortLimit, longLimit] = [Math.max(theirs.shortTop, shortOwn + 0.04), Math.max(theirs.longTop, longOwn + 0.04)];
  const [mineShort, mineLong] = [draft.short / draft.sentences, draft.long / draft.sentences];
  const shortOut = mineShort > shortLimit && draft.short - shortLimit * draft.sentences >= 2;
  const longOut = mineLong > longLimit && draft.long - longLimit * draft.sentences >= 2;
  // what the author wrote, said as such: their share over all their pieces, and the most in any one of them
  const theirShare = (own: number, top: number): string => `in the author's pieces above it is ${pct(own)}%${top > own ? `, and ${pct(top)}% in the one with the most` : ''}`;
  if (shortOut) {
    out.push(`${draft.short} of the draft's ${draft.sentences} sentences are ${SHORT_SENTENCE_WORDS} words or fewer (${pct(mineShort)}%); ${theirShare(shortOwn, theirs.shortTop)}. Where a short sentence is there for punch and the author would have written it into the sentence beside it, do that${longOut ? '' : `, keeping sentences of ${LONG_SENTENCE_WORDS} words or more at or under ${pct(longLimit)}%`}.`);
  }
  if (longOut) {
    out.push(`${draft.long} of the draft's ${draft.sentences} sentences are ${LONG_SENTENCE_WORDS} words or more (${pct(mineLong)}%); ${theirShare(longOwn, theirs.longTop)}. Split those where the author would, at the turn they would${shortOut ? '' : `, keeping sentences of ${SHORT_SENTENCE_WORDS} words or fewer at or under ${pct(shortLimit)}%`}.`);
  }
  return out.length ? `How the draft is built, counted against the author's pieces:\n${out.map((l) => `- ${l}`).join('\n')}` : '';
}
