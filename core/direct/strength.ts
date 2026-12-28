// A CLAIM MADE STRONGER THAN WHAT WAS GIVEN, IN TRUE WORDS. The check of specifics traces names and figures; it does
// not see "always" where the notes say "usually", "proves" where they say "suggests", "every" where they say "most".
// Nor does it see a reason or an event the notes never gave ("the reason I rebuilt the loop"): listed too, with nothing quoted
// from the notes. One reading over the piece and what was given lists such sentences beside the piece. It changes nothing: the person
// decides whether the stronger claim is theirs. Grounded: the sentence is the piece's own words, and what the notes
// say is the notes' own words, so a finding the reader made up never reaches the person.

import type { Reading } from '../inference/reading.js';

export interface StrengthInput { readonly piece: string; readonly given: string }
export interface Stronger { readonly sentence: string; readonly says: string; readonly given: string }
/** `given` is empty where the notes give nothing on it: a reason or an event of the piece's own */
export interface StrengthReading { readonly found: readonly Stronger[];
  /** what the reader hesitated over: never acted on, shown to the author beside their notes' words, theirs to keep or change */
  readonly unsure?: readonly Stronger[] }
export const STRENGTH_MAX = 12;
/**
 * The least given, in characters, for a piece with no story of the author's to be read against it. A brief of a sentence
 * holds facts that matter ("the beta is planned for March; pricing is not approved", 54 characters), and below the old floor
 * of 200 it went unread. Read on ten briefs of 29 to 99 characters (17 Dec 2026, x2): every slip planted against one was
 * found (12 of 12), none failed, and what else was listed was the piece's own invention (an alert "added", "the most
 * requested feature of the year"), listed as every specific not given is. Only an empty request is not read.
 */
export const GIVEN_MIN_CHARS = 1;

export const STRENGTH_SYSTEM = `You compare one piece of writing with the notes it was written from, as a careful editor who will be blamed for every false alarm. You answer with three lists. Under "found", each sentence of the piece that claims MORE than the notes support, or says something DIFFERENT from them, on a point the notes speak to:

- a wider scope: "always", "every", "all", "never", "none" where the notes say "usually", "most", "some", "about", or give a count short of all (the notes say 11 of 21, the piece says every one);
- more certainty or a present fact where the notes hedge or speak of a plan: "stops", "is", "already does" where the notes say "may", "does not claim to", "next it will";
- a result of one test, one version or one kind of judge said as general (the notes say model judges, the piece says readers; the notes say one earlier test was level, the piece says it won every test);
- a limit of the notes dropped: the notes say "partly", "in testing", "about", and the piece states the claim without it;
- the same point said DIFFERENTLY: an order or a direction turned round (one thing said to come before another where the notes put it after, a rise told as a fall), a figure the notes give as where something ended up said as how much it changed, or the reverse, a comparison turned round or made against something else, or work the notes give as planned, in progress or tried said as done;
- what the notes say not to say: a name, a figure or a fact the notes say not to name, share or mention (or to name only in other words), said in the piece. Here "given" is the notes' words that say so.

For each: "sentence" copied exactly from the piece; "says", the few words in it that go further or differ, copied exactly from that sentence; "given", the words of the notes on the same point, copied exactly from the notes; "how", in under ten words, what the piece adds that the notes do not support.

Under "notGiven", always answered apart from the first list, each sentence that states as fact a REASON or an EVENT the notes do not give anywhere: why something was done, built or changed ("the reason I rebuilt the loop", "because customers kept asking"), or something the writer or anyone else did, decided, saw, tried or was told (a rebuild, a meeting, a failure, a conversation) that the notes never mention. For these, "says" is the words that state the reason or the event, "given" is the empty string, and "how" names what was made up. A reason or event the notes give in other words is not listed; neither is an opinion, a general truth, advice, a hypothetical ("say you ship on a Friday"), or a plain conclusion drawn from what the notes do say.

Read the whole notes before deciding: a claim the notes support anywhere, in any words, is not listed. Never list a rewording of equal strength, a sentence that says the same as the notes with a figure or limit kept, a weaker claim, an opinion, an instruction to the reader, or a sentence on something the notes do not speak to. If you cannot say what was widened or turned round, do not list it.

Most pieces written from notes have none or one: an empty list is the usual answer, and a right one. Before you answer, test each finding: for a reason or an event, search the notes once more for it in any words, and drop it if it is there; for the rest, put the piece's words and the notes' words side by side, and if a fair reader would say they claim the same ("is caught" and "gets caught", "checked" and "matched", "every time" and "every later piece"), drop it. Put under "found" and "notGiven" only what would be false, or unproven, on the notes alone. Anything you hesitated over goes under "unsure", which no one reads.`;

const ONE = { type: 'object', properties: { sentence: { type: 'string' }, says: { type: 'string' }, given: { type: 'string' }, how: { type: 'string' } }, required: ['sentence', 'says', 'given', 'how'], additionalProperties: false };
const flat = (s: string): string => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * How much of a piece the readings of a delivered piece are shown (this one, ./style.ts, ./mend.ts): 120,000 characters,
 * some 17,000 words. It was 24,000, so the last 600 words of a 4,000-word piece were never read and the reading was
 * recorded as made. A piece past this is said to be read in part (cli/direct.ts).
 */
export const PIECE_READ_MAX = 120_000;

export const STRENGTH_READ: Reading<StrengthInput, StrengthReading> = {
  // v9 (27 Dec 2026): what the reader hesitated over is kept and shown, never acted on. The reader's words are unchanged: it
  // is still told no one reads that list, which is what keeps the first two lists strict. On a field piece all three things
  // its editor then caught by hand ("faster" told as "cheaper", a forecast the notes never made, the wrong subject) were in it.
  id: 'strength-read', version: '9',
  system: STRENGTH_SYSTEM, schema: { type: 'object', properties: { found: { type: 'array', items: ONE }, notGiven: { type: 'array', items: ONE }, unsure: { type: 'array', items: ONE } }, required: ['found', 'notGiven', 'unsure'], additionalProperties: false },
  toolName: 'emit_stronger', toolDescription: 'Each sentence of the piece that says more than the notes do on the same point.',
  maxTokens: 3000, estimateUsd: 0.15,
  prompt(input) { return `The notes:\n<notes>\n${input.given.slice(0, 60_000)}\n</notes>\n\nThe piece:\n<piece>\n${input.piece.slice(0, PIECE_READ_MAX)}\n</piece>`; },
  // nothing given, or nothing written: nothing to compare
  decide(input) { return input.piece.trim() && input.given.trim() ? null : { found: [] }; },
  ground(raw, input) {
    const r = raw as { found?: unknown; notGiven?: unknown; unsure?: unknown } | null;
    if (!r || !Array.isArray(r.found)) return null;
    // a reason or an event of the piece's own has its own list, so the reader answers it every time; it quotes nothing from the notes
    const all = [...(r.found as Record<string, unknown>[]), ...(Array.isArray(r.notGiven) ? (r.notGiven as Record<string, unknown>[]).map((x): Record<string, unknown> => ({ ...x, given: '' })) : [])];
    const piece = flat(input.piece); const given = flat(input.given); const seen = new Set<string>();
    const grounded = (x: Record<string, unknown>): Stronger[] => {
      const [sentence, says, from] = [x.sentence, x.says, x.given].map((v) => (typeof v === 'string' ? v.trim() : ''));
      // both sides in their own words, the stronger words inside the sentence, each sentence once
      // what the reader hesitated over it puts in a list of its own, never read here: a yes-or-no field was left out one answer in two
      if (sentence.length < 8 || says.length < 2 || seen.has(flat(sentence))) return [];
      if (!piece.includes(flat(sentence)) || !flat(sentence).includes(flat(says))) return [];
      // a claim made stronger quotes the notes; a reason or event of the piece's own quotes nothing, and its words are not theirs
      if (from ? from.length < 4 || !given.includes(flat(from)) : says.length < 8 || given.includes(flat(says))) return [];
      seen.add(flat(sentence));
      return [{ sentence, says, given: from.slice(0, 200) }];
    };
    const found = all.flatMap(grounded);
    // held to the same quoting as a finding (the sentence in the piece, the notes' words in the notes), each sentence once
    const unsure = (Array.isArray(r.unsure) ? (r.unsure as Record<string, unknown>[]) : []).flatMap(grounded);
    return { found: found.slice(0, STRENGTH_MAX), ...(unsure.length ? { unsure: unsure.slice(0, STRENGTH_MAX) } : {}) };
  },
  floor() { return { found: [] }; },
};
