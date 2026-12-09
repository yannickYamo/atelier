// atelier/core/direct/story.ts — ONE FOLLOW-UP WHEN THE AUTHOR'S STORY IS TOO THIN TO WRITE FROM.
//
// The story question (./questions.ts, the record) asks for a moment the author lived. An answer like "we learned a lot"
// gives the writer nothing only the author could say, and the writer then fills the gap. An editor asks once more. This
// reading decides whether the answer can carry the piece (a who, a when, a number, or a turn: what happened, then what
// changed), and if not, words the one follow-up, grounded on what the author said. It never suggests a story.
//
// Read by the small context reader, at a terminal only, and only where the three-question budget has room. With no model,
// nothing is asked: the answer goes to the writer as given.

import type { Reading } from '../inference/reading.js';

export interface StoryInput {
  /** the story question as the author saw it */
  readonly ask: string;
  /** what they typed */
  readonly answer: string;
  readonly request: string;
}
/** `specific`: the answer can carry the piece as told. `followUp`: the one question to ask when it cannot. */
export interface StoryReading { readonly specific: boolean; readonly followUp: string | null }

export const STORY_SYSTEM = `You are an editor. You asked an author for a moment they lived that shows the point of the piece they are about to write, and they answered. Say whether the answer can carry the piece as told: it is specific when it holds at least two of a who (a person, a team, a customer), a when (a day, a week, a release), a number they saw, or a turn (what happened, then what changed in what they did or believed).

When it is not specific, write the one follow-up question an editor would ask to get the rest of that same moment: one plain sentence of at most fifteen words, built on the author's own words. Never suggest what happened, never offer an example story, never ask about a different moment.`;

export const STORY_SCHEMA: Record<string, unknown> = {
  type: 'object', properties: { specific: { type: 'boolean' }, followUp: { type: ['string', 'null'] } },
  required: ['specific', 'followUp'], additionalProperties: false,
};

/** The most characters of the author's answer sent to the reader. */
export const STORY_ANSWER_SHOWN = 4000;

export const STORY_FOLLOW_UP: Reading<StoryInput, StoryReading> = {
  id: 'story-follow-up', version: '1',
  system: STORY_SYSTEM, schema: STORY_SCHEMA,
  toolName: 'emit_story_follow_up', toolDescription: 'Whether the author\'s story can carry the piece as told, and the one follow-up question when it cannot.',
  maxTokens: 300, estimateUsd: 0.005,
  prompt(input) {
    return [`The piece they asked for:\n<request>${input.request.trim().slice(0, 2000)}</request>`,
      `What you asked: ${input.ask.trim()}`,
      `What they answered:\n<answer>${input.answer.trim().slice(0, STORY_ANSWER_SHOWN)}</answer>`].join('\n\n');
  },
  // nothing typed: nothing to read
  decide(input) { return input.answer.trim() ? null : { specific: true, followUp: null }; },
  ground(raw) {
    const r = raw as { specific?: unknown; followUp?: unknown } | null;
    if (!r || typeof r.specific !== 'boolean') return null;
    if (r.specific) return { specific: true, followUp: null };
    // one question, one line: anything else is not a follow-up, and nothing is asked
    const q = typeof r.followUp === 'string' ? r.followUp.replace(/\s+/g, ' ').trim() : '';
    return { specific: false, followUp: q && q.length <= 200 && q.endsWith('?') ? q : null };
  },
  // with no reading, the answer goes to the writer as given
  floor() { return { specific: true, followUp: null }; },
};
