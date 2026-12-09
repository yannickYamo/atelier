// tests/atelier-host-asks-first.test.ts — IN CLAUDE CODE THE PERSON IS THERE, SO THE SKILL ASKS FIRST.
//
// The defect (25 Nov, three headless Claude Code sessions): with facts-only notes and "write a blog post", the host wrote
// straight away with the point and the goal guessed. It asked only when the person said they could answer.
// Expected values are written out by hand.
import { describe, it, expect } from 'vitest';
import { hostSteps } from '../renderers/agent-skill/render.js';

describe('before the host writes', () => {
  const s = hostSteps('blog', 'Blog posts for engineering leaders, to share what one team changed.').replace(/\s+/g, ' ');
  it('asks first by default: the person is present', () => {
    expect(s).toMatch(/The person is here with you, so ask before you write/);
  });
  it('writes without asking only where the request already says the point and the goal, or they say "just write"', () => {
    expect(s).toMatch(/unless the request and its notes already say what they are arguing/);
    expect(s).toMatch(/"just write"/);
  });
  it('one message: what it understood, the questions with suggestions, and "ok" takes the suggestions', () => {
    expect(s).toMatch(/one message/);
    expect(s).toMatch(/what you understood/);
    expect(s).toMatch(/"ok" takes the suggestions/);
  });
  it('keeps its limits: at most three, never suggests their story, no choice among what was given', () => {
    expect(s).toMatch(/at most three/);
    expect(s).toMatch(/Never suggest their story/);
    expect(s).toMatch(/a choice among what was given/);
  });
  it('asks for a moment they lived, follows up once on a thin one, and writes no story as theirs when they gave none', () => {
    expect(s).toMatch(/their story: a moment they lived that shows the point \(a mistake, a number they measured, a moment they changed their mind\)/);
    expect(s).toMatch(/fewer than two of a who, a when, a number or a turn\), ask one follow-up about that same moment, once: it is the same question, not a fourth/);
    expect(s).toMatch(/If they give no story, write none as theirs/);
  });
});
