// A PASSAGE THAT STANDS WORD FOR WORD IN SEVERAL OF THE AUTHOR'S PIECES (core/direct/pieces.ts): code counts it, the
// piece-route reading says whether it is of the page, and only then is it left out of what the writer reads.
import { describe, it, expect } from 'vitest';
import { catalogueOf, repeatedPassages, withoutPassages } from '../core/direct/pieces.js';
import { PIECE_ROUTE } from '../core/direct/route.js';

const BIO = 'Mara runs a boatyard on the north shore and writes here about wood, weather and the people who\nwork with both. She has built forty boats and sunk two.';
const SIGN = 'That is the whole of it. Come down to the yard on a Saturday and see for yourself what I mean.';
const body = (n: number): string => `# Piece ${n}\n\nThe keel for boat ${n} went down in the cold week, and I will say plainly what went wrong with it.\n\nA second paragraph for piece ${n}, about the planking.`;
const pieces = catalogueOf([1, 2, 3, 4].map((n) => ({ text: `${body(n)}\n\n${n < 4 ? `${SIGN}\n\n` : ''}${BIO}`, request: null })));
const flat = (t: string): string => t.replace(/\s+/g, ' ').trim();

describe('passages repeated across the author\'s pieces', () => {
  it('a paragraph in three or more pieces is counted, the most repeated first; one in fewer, or a short one, is not', () => {
    const r = repeatedPassages(pieces);
    expect(r.map((x) => [x.id, x.pieces, x.text])).toEqual([['r1', 4, flat(BIO)], ['r2', 3, flat(SIGN)]]);
    expect(repeatedPassages(pieces.slice(0, 2))).toEqual([]);
    expect(repeatedPassages(catalogueOf([1, 2, 3].map((n) => ({ text: `${body(n)}\n\nThanks for reading.`, request: null }))))).toEqual([]);
  });
  it('a piece without a passage keeps every other paragraph as it was', () => {
    const p = withoutPassages(pieces[0], [flat(BIO)]);
    expect(p.text).toBe(`${body(1)}\n\n${SIGN}`);
    expect(withoutPassages(pieces[0], [])).toBe(pieces[0]);
  });
  it('the reading is shown the repeated passages, and none where nothing repeats', () => {
    const x = { request: 'An essay on caulking', material: '', pieces };
    const sent = PIECE_ROUTE.prompt(x);
    expect(sent).toContain('<passage id="r1" in="4 of the 4 pieces">');
    expect(sent).toContain(flat(SIGN));
    expect(PIECE_ROUTE.prompt({ ...x, pieces: pieces.slice(0, 2) })).not.toContain('<repeated>');
  });
  it('only a passage code counted and the reading named is of the page; an id that is no passage is nothing', () => {
    const x = { request: 'An essay on caulking', material: '', pieces };
    const base = { asks_for: 'an essay', pieces: ['p1'], length: null, keep_wording: null };
    expect(PIECE_ROUTE.ground({ ...base, of_the_page: ['r1', 'r9'] }, x)?.ofThePage).toEqual([flat(BIO)]);
    expect(PIECE_ROUTE.ground({ ...base, of_the_page: [] }, x)?.ofThePage).toBeUndefined();
    expect(PIECE_ROUTE.ground(base, x)?.ofThePage).toBeUndefined();
    expect(PIECE_ROUTE.floor(x).ofThePage).toBeUndefined();
  });
});
