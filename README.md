# Atelier

Atelier learns what good writing means to you from the pieces you admire, your own or a writer's you want to sound like, then writes new ones that way. Before it writes a word, it asks what you believe, and builds the piece on your answer. After, it reads the piece against your notes, so you know what you're signing.

The promise: a piece you can publish after light edits, at most two rounds of `atelier fix`. That holds for a post every week, and for the one piece that matters: an application, a launch memo, a letter to the board.

[![CI](https://github.com/yannickYamo/atelier/actions/workflows/ci.yml/badge.svg)](https://github.com/yannickYamo/atelier/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](package.json)

<p align="center"><img src="docs/how-it-works.svg" alt="Your best work goes in. Atelier learns your taste and shows each habit beside a sentence of yours. It writes every new piece in your voice, for that request. It reads each piece before you do: made-up facts flagged, copied passages caught." width="100%"></p>

## What it's like

Say you have six engineering posts you're happy with. Here they are: the six sample posts in [examples/blog](examples/blog). You build a skill from them:

```text
$ atelier new ./posts "blog posts like these" --name posts

Reading your pieces…

How these 6 pieces are written:
  - Headings are blunt declarative sentences naming the action or finding…
      "We deleted our staging environment"
  - Opens mid-situation with a date, a number, or a bare fact; never scene-sets or greets the reader.
      "It cost $14k a month and it had not caught a production bug in seven months."
  - Each piece is a short post-mortem of one concrete change already made and lived with…
      "Here is what we actually did about it."

Engineering blog posts, to share what one team changed and what it learned.
  Enter to keep, or say it in your words:

"posts" is ready.
```

Each habit comes with a sentence of yours, so you can see where it came from. If the last line is wrong, type it the way you'd say it.

The pieces don't have to be yours. Six essays by a writer you admire, or your company's best pages, work the same way. Atelier learns how they write, and a passage lifted from them is caught, so you sound like them without copying them.

Now you want a post. You have a page of notes about flaky tests (ours aren't in the repo; any page of your own works the same way):

```text
$ atelier run "A post on how we stopped flaky tests from blocking merges, for other engineering teams" --with notes=notes.md

Point: What do you believe about flaky tests that most teams get wrong?
  a) Re-running is the real cost, not the flaky tests
  b) Blocking merges on unowned tests trains people to ignore CI
  c) Quarantine with owner and deadline beats fixing flakes ad hoc
  enter for a, or your own words:
Your story: When did you first see that a red pipeline had stopped meaning anything?
  your words, or enter to skip: week two, a real outage sat red for a day
What happened next, or what number showed it?
  your words, or enter to skip: nobody looked. 2.3 re-runs per merged PR on the dashboard
For: Which team situation should the closing if-then prompt address?
  a) Teams where engineers habitually re-run CI instead of reading failures
  b) Teams with a large suite and a shared main branch
  c) Teams considering a quarantine label for the first time
  enter for a, or your own words:
Anything else? Say it, or enter to write:

# The expensive part of a flaky test is the re-run

…

The cost was somewhere else. The typical merged PR needed 2.3 re-runs before it went green.
Engineers had learned that a red pipeline usually means nothing, so they stopped reading failures
and started clicking the button.
…
I do not think we fixed our tests. I think we made a red pipeline mean something again, and
people went back to reading it.

Not right? atelier fix "<what was wrong>"
```

That's a run, shortened. The first question matters most: it makes you decide what you think before a word is written, the way a good editor would. The whole piece grows from that choice. Atelier asked three things: what you think, a moment only you lived that shows it, and who it's for. Your first answer was too thin to write from, so it asked once more. It asks only what your notes don't already say, and never something it can decide itself, like how to open or what order to use. Press Enter and you get the suggestion.

Your story is the one question with no suggestion, because a model can't know what you lived. Skip it and the piece makes its point from your notes, with no "I once…" made up for you. Not every piece needs one: an opinion or a statement of values can be written from the point alone. One line under the piece tells you:

```text
No story of yours in this one. Add one: atelier fix "add the time I…"
```

The piece is in the voice of your six posts. It uses only figures from your notes and your answer. If a sentence holds a name or a figure you never gave, it's quoted under the piece:

```text
Check: "I am not going to claim the 7 are fine." (not in your notes)
```

Your story and your notes stay the way you gave them. If a sentence says more than you did, it's quoted too:

```text
Said more than you told me: "For a month, nobody looked at a red build."
```

And where it put something of yours in other words and isn't sure the meaning held, you see both:

```text
To check: "Most teams never read a red build again." (you gave: "nobody looked")
```

So when a line sounds wrong, you can tell where it came from: your notes, your answers or the model. The other side of that: Atelier checks the piece against your notes, not the notes themselves. A claim or a turn of phrase you put there is treated as yours.

Don't like something? Say it in your own words: `atelier fix "open on the 2.3 re-runs"`. Only the sentences you mean change, and `atelier fix --undo` takes the last one back. Add `--always` and you never say it again: every later piece is written that way.

## Why this exists

Every team runs agents now, and out of the box they all sound the same. What's scarce is your own standard: how you open, what you cut, what you'd never say. Most of it was never written down. You know good when you see it.

The other problem is trust. Fluent drafts invent. They add a survey, a figure, a story that sounds like yours because it was built from yours. You're the one who signs it. When writing gets cheap, checking it becomes the hard part.

Atelier handles both. It learns the standard from finished work, so you don't have to describe it. And it reads every piece against your notes before the piece reaches you.

## How it works

1. **It reads your pieces.** It looks at what they all have in common: some of it countable (paragraph length, how pieces open, words you never use), some of it not (where you commit, where you hedge, how you close). It shows each habit beside a sentence of yours.
2. **It asks what only you know.** Your point, what the piece should do, your own story (a mistake, a number you measured, a moment you changed your mind), and who reads it. At most three questions, only the ones your notes leave open. A story too thin to write from gets one follow-up. Give none and it doesn't invent one.
3. **It writes from your own pieces.** It doesn't write from a description of your style. The writer sees your pieces of that kind whole, plus your notes, your answers and any rules you've stated. Then one review fixes only what you wouldn't write. What sits under every post but isn't your writing, like a note about the author or a subscribe box, stays out of the new piece.
4. **It reads the piece before you do.** Every name and figure is checked against your notes and answers. A passage lifted from one of your old pieces is caught. A sentence that says more than you told, in your story or your notes, is listed. A rule you stated and require is held, and the sentence that breaks it is rewritten.

A rule you state stays in your words. No model rewords it later. Everything is recorded: what each piece was written from, what was checked and what was found.

## Try it

```bash
git clone https://github.com/yannickYamo/atelier && cd atelier
npm install && npm run build && npm link

atelier new ./my-posts "blog posts like these" --name posts   # build from your pieces
atelier run "a post on why we moved off the queue" --with notes=notes.md   # write one
atelier fix "the opening is too abstract"   # change what you mean, nothing else
atelier verify --skill posts draft.md --with notes=notes.md   # check a draft you already have
```

You need Node 22 or later and an `ANTHROPIC_API_KEY`, or any OpenAI-compatible backend. `atelier check` tests the key before anything is spent. Already have a draft, yours, a teammate's or an agent's? `atelier verify` holds it to the same rules and reads its names and figures against your notes. Got a written method, like "open with the decision, give the cost in the second paragraph"? Add `--method method.md` and each step becomes a rule.

**In Claude Code.** The build installs it as a Claude Code skill. Ask for a piece the way you'd ask a colleague:

```text
> /posts a post on how we cut CI from 22 to 9 minutes, for other platform teams. Notes in ci-notes.md
```

Claude reads your notes, says in a line what it understood, and asks only what they leave open, such as "When did you first see the merge queue was the fix?" Answer in a sentence, or say "just write". It writes from your own posts, then runs `atelier verify` on the piece before handing it back. `atelier setup` lets Claude Code or Codex call Atelier on any draft.

No writing of your own to try it on? [examples/blog](examples/blog) has six sample posts.

## Questions you might have

**How is this different from pasting my posts into Claude or ChatGPT?**
In our latest tests, judges preferred Atelier's piece to pasting your posts with the brief and your notes, then a review: 11 to 3 on voice across four writers and 21 briefs, with 7 too close to call. On an earlier version, on one blog, it was level. Either way, here's what pasting doesn't give you: the questions before the draft, the check of every figure against your notes, your rules checked on every piece, fixes that change only the sentences you mean, and the same standard every time, for anyone on your team.

**Isn't this just a good system prompt?**
A prompt can only ask for what you can put into words, and the model may or may not follow it. Atelier reads your standard off your finished pieces, including the parts you never said out loud. It shows you each habit with your sentence, writes from the pieces themselves, and checks the parts that can be counted.

**How is it different from a prompt optimiser like DSPy or GEPA?**
An optimiser changes the prompt until a score goes up. It needs a score, and it can quietly break anything the score doesn't measure. Atelier works on the score itself: it learns your standard from your work and holds it fixed. A rule you state is never reworded by a model, and a check a model writes doesn't get to block anything until it has passed on your own examples.

**And from an LLM judge?**
A judge gives a draft a 7 out of 10 against its own idea of good, which is everyone's average. Atelier names the sentence and the rule it broke, or the figure that isn't in your notes.

**Does it take out the AI sound?**
A lot of it, by holding the piece to the voice it learned. The moves that mark text as machine-written (announcing an insight others miss, "that's the whole game", a verdict by contrast as the opening line) are checked on every piece. Habits like "isn't X, it's Y" or em dashes are held to the rate of the pieces you gave, and the writer is told that rate before it starts. It doesn't know every pattern, so one can still get through, a "no longer X but Y" for instance. Spot one and `atelier tells --skill posts --add "<phrase>"` has it looked for in every later piece.

**Does it make things up?**
It can. Every model can. Atelier doesn't claim to stop that. What it does is catch it: in testing, it caught 46 of 46 planted inventions. It also flagged about one clean draft in five, so a flagged line is something to look at, not a verdict. Its pieces also hold fewer details that aren't in your notes: about a third fewer than pasting with a review. A claim made stronger in true words, like "always" where you said "usually", is listed under the piece, whether it stretches your story or your notes. That reading is good, not complete: a forecast or an "if" sentence can slip by. A one-line request with no notes gives it nothing to compare with.

**What does it cost?**
A piece takes about 3 minutes and $0.40 to $0.50 on Claude, paid to your own model provider. Giving your story is the higher end: it adds the read that holds the piece to what you told. `atelier check` tests your key before anything is spent.

**Where does my writing go?**
To the model provider you set up, and nowhere else. No account, no telemetry. Everything Atelier keeps is in `~/.atelier`.

**What kinds of writing does it suit?**
- Creators: your newsletter or post in your rhythm, with every figure checked against your notes.
- PMs: memos and updates in your voice, with every figure checked against your notes.
- PMMs: the house voice on every piece, with every name and figure traced to your notes.
- Engineers who write: posts and explainers that sound like you, with anything not in your notes pointed out.

An agency can keep one skill per client, a content team one per voice. Decision documents (PRDs, strategy) are partly covered: Atelier keeps their voice and checks their facts, but it doesn't make the call better. See [EVALS](EVALS.md).

**Do I still need to read it?**
Yes. You still sign it. Atelier moves your judgement earlier, into the standard, and points you at the few lines that need you. The bar it is built to: a piece you can publish after light edits, at most two rounds of `atelier fix`. It does not make an editor's calls: a reference that is unclear, a line that falls flat or three sentences that open on the same word are yours to catch.

## How it compares

**Measured.** Every number below comes from a recorded run. [EVALS](EVALS.md) says how each was run and what it doesn't show.

| Against | Result | How it was measured |
|---|---|---|
| **Pasting your posts with the brief and notes, then one review** (Nov 2026) | Preferred on voice in 11 of 21 briefs, behind in 3, 7 split. Would publish: 10 to 4, 7 split | Four public voices (a company blog, a creator newsletter, an engineering blog, a PM newsletter), 21 briefs. Same writer model for every arm. A model judge in both orders; a pair counts only when both agree. Development runs, no human readers yet |
| **The bare model** (Nov 2026) | Won 10 of 11 briefs on voice and on "would publish", 1 split | The same four voices, the bare model given the full brief and notes |
| **The bare model** (Oct 2026, earlier version) | Atelier won 24 of 25 briefs and tied 1 | 25 briefs for one blog, same model and settings for every arm, blind model judges in both orders |
| **Pasting your posts** (Oct 2026, earlier version) | Level: 6 won, 12 tied, 7 lost | Same 25 briefs |
| **Pasting your posts, then one review** (Oct 2026, earlier version) | Behind: 4 won, 11 tied, 10 lost | Same 25 briefs |
| **GEPA and SkillOpt** (prompt and skill optimisers) | On 30 contract clauses, no Atelier answer broke a counted rule. GEPA broke one in 7% of answers, SkillOpt in 17%, the bare model in 23%. Across three kinds of writing, Atelier broke fewer rules in 5 of 6 comparisons | Development run, 5 Oct 2026, on an earlier version. The optimisers had small budgets and searched on Atelier's own rule score. A fair-budget run hasn't been made |
| **A hand-written skill** | 31% of answers broke a counted rule, against 76%. On code review, 10% against 95% | Development run, 5 Oct 2026, one author per kind of writing |
| **Invented facts** | 46 of 46 planted inventions caught. About 1 clean draft in 5 was also flagged | Drafts the check had never seen |

The honest summary: in our latest tests Atelier writes better than pasting your posts with a careful brief and a review, and far better than the bare model. These are model judges, not yet people. Its other edge is that every piece is checked against your notes and your rules.

[How Atelier compares](docs/COMPARISON.md) sets it beside the tools people reach for (skill-creator, DSPy, SkillOpt, GEPA, darwin-skill) and says why an optimiser alone isn't enough for writing. In one line: those tools need a score someone already wrote. Atelier does the step those tools assume is already done: it learns what good means for you, from your own work.

## Where it's going

Today it writes from your standard, and `atelier verify` already checks anyone's draft against it, a teammate's or an agent's. It reads whole claims, not only names and figures. Next that reaches any draft a team hands it, so they know what to fix. After that, the same standard can judge which model writes best for you.

Writing is the first craft it learned, not the last. An expert isn't defined by how their output looks. It's defined by why they decide what they decide: which number they question, what they cut, when they push back. That judgement rarely makes it into the written procedure. Atelier is learning that part. The point question is where it starts: it already draws out what you believe before anything is written.

## Why I built it

I was signing agent-written drafts I hadn't fully read. The responsibility didn't shrink when the typing did. It moved, from writing the sentence to signing for it. Atelier is there so that signature means something again.

## More

[USAGE](docs/USAGE.md) has every command. [AGENTS.md](AGENTS.md) is the short version for a coding agent. [EVALS](EVALS.md) is what was measured and what wasn't. [MEASUREMENTS](MEASUREMENTS.md) lists every figure a code comment states. [What a standard holds](docs/STANDARD.md).

## License

MIT. See [LICENSE](LICENSE). Reports of what it got right and wrong on your own writing are welcome: see [CONTRIBUTING](CONTRIBUTING.md).
