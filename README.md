# Atelier

**Atelier writes in your voice, at scale.** Start with your own work, pieces by writers you admire, or a mix of both. You can tell Atelier what you’d like to borrow from each writer, such as the way one opens a story or another explains a technical decision.

Atelier learns those voice patterns and captures them in a writing skill you and your team can reuse. For each new piece, you decide what you want to say and who you’re writing for. The skill keeps the voice consistent across posts, launch announcements and customer updates, even when different people write the briefs and you steer the goals and the meaning.

Our promise is a draft you can publish with light edits and **no more than two rounds of `atelier fix`**.

[![CI](https://github.com/yannickYamo/atelier/actions/workflows/ci.yml/badge.svg)](https://github.com/yannickYamo/atelier/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](package.json)

<p align="center"><img src="docs/how-it-works.svg" alt="Atelier learns from writing you admire, drafts in your voice and flags unsupported details and copied passages for review." width="100%"></p>

## What it's like

Suppose you have six engineering posts you’d happily publish again. Put them in a folder called `posts` and use `atelier new` to turn them into a writing skill. This example uses the [six sample posts](examples/blog) included with Atelier.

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

Atelier shows you the sentence behind each observation but also how writting taste was extracted. You can accept its description of what the posts are for or write your own.

You can also use your company’s best articles or essays by a writer you admire. Atelier uses them as examples of how to write and checks new drafts for passages copied from them.

For your next post, suppose you’ve collected notes on why your team stopped letting flaky tests block merges. Save them in `notes.md`. Here’s an excerpt from the session.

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

The first question changes the story. A post about flaky tests could walk readers through the team’s quarantine policy. Here, the author chose to explain the cost of rerunning tests until they passed. Engineers stopped reading failures, and a real outage went unnoticed for a day.

Atelier offers a few angles to choose from, but it leaves **Your story** for you to answer. When the author mentioned the outage, Atelier asked for a detail that would help readers understand the scale of the problem. That’s how the figure of 2.3 reruns per merged pull request made it into the post. If you skip the question, you can add a personal example later.

```text
No story of yours in this one. Add one: atelier fix "add the time I…"
```

After the draft, Atelier highlights specific sentences for review. Here’s what you might see if a number appears in the draft but nowhere in your notes or answers.

```text
Check: "I am not going to claim the 7 are fine." (not in your notes)
```

A sentence can also overstate what happened. In the example above, the author described a single day. This sentence extends it to a month.

```text
Said more than you told me: "For a month, nobody looked at a red build."
```

When a paraphrase may have changed your meaning, Atelier shows the two versions together.

```text
To check: "Most teams never read a red build again." (you gave: "nobody looked")
```

You can see what to question without rereading every line of your notes. You still need to check the notes themselves. If the dashboard figure was wrong, Atelier has no independent way to know.

Try `atelier fix "open on the 2.3 re-runs"` to change the opening. Atelier shows the edits and tells you if the request required a full rewrite. Use `atelier fix --undo` to go back. Add `--always` to a correction you want the skill to apply to future drafts.

## Why this exists

A team’s writing standards are often easier to spot in finished work than to describe in a prompt. They show up in how you open a piece, what you cut and what you’d never say.

The other problem is trust. A draft can sound like you and still include a survey, a figure or a story that never appeared in your notes. Finding that one sentence can take longer than writing the first draft.

You can review both in Atelier. It shows you which passages in your earlier work shaped the writing skill and which claims in the new draft need your attention.

## How it works

1. **Learn from finished work.** Atelier measures patterns like paragraph length and looks for editorial choices, such as when you make a firm recommendation and when you qualify it. It shows you an example of each habit it finds.
2. **Clarify the brief.** Atelier asks up to three questions about your point, your goal, your experience or your reader. It skips what your notes already cover. If a personal example needs more detail, it can ask one follow-up.
3. **Draft from relevant examples.** If you ask for a postmortem, Atelier looks for other postmortems in your collection. The model reads the selected pieces in full alongside your brief, notes and rules. It then reviews the draft for wording you wouldn’t use and details your sources don’t support.
4. **Check the draft.** Atelier looks for copied passages, unsupported names and figures, and claims that change the meaning of your notes. If a sentence turns “usually” into “always,” it can try a correction and check it again. It leaves unresolved questions for you to review.

Atelier keeps your explicit rules in your own words. Each run records which examples it used, which checks ran and what they found.

**You also decide what it learns from your edits.** Once you’ve edited the latest draft, run `atelier keep --skill posts published.md`. Atelier gives the published version priority as an example and uses your edits when reviewing future drafts.

## Try it

```bash
git clone https://github.com/yannickYamo/atelier && cd atelier
npm install && npm run build && npm link

atelier new ./my-posts "blog posts like these" --name posts   # build from your pieces
atelier run "a post on why we moved off the queue" --with notes=notes.md   # write one
atelier fix "the opening is too abstract"   # revise the latest piece
atelier verify --skill posts draft.md --with notes=notes.md   # check a draft you already have
```

You need Node 22 or later and an `ANTHROPIC_API_KEY` or an OpenAI-compatible backend. Run `atelier check` to test the connection. If you have a written method, such as “open with the decision and give the cost in the second paragraph,” pass `--method method.md` to `atelier new`.

**Already have a draft?** Use `atelier run "Tighten this post for engineering leads" --with draft=draft.md` to revise it. Atelier asks the writer to preserve your argument and its order unless you request a change. The run record shows how many original sentences survived unchanged and whether they kept their order. Use `atelier verify` if you only want a review.

**In Claude Code.** Once you’ve built the skill, you can ask for a post directly in Claude Code.

```text
> /posts a post on how we cut CI from 22 to 9 minutes, for other platform teams. Notes in ci-notes.md
```

Claude reads your notes, says in a line what it understood, and asks only what they leave open, such as "When did you first see the merge queue was the fix?" Answer in a sentence, or say "just write". It writes from your own posts, then runs `atelier verify` on the piece before handing it back. `atelier setup` lets Claude Code or Codex call Atelier on any draft.

No writing of your own to try it on? [examples/blog](examples/blog) has six sample posts.

## Questions you might have

**How is this different from pasting my posts into Claude or ChatGPT?**
The difference is on how Atelier detect writing taste and what it does with it. It can reuse your published edits, ask about gaps in the new brief and check the draft against rules you’ve already set. In our [November tests](#how-it-compares), a model judge preferred Atelier’s draft for voice on 11 briefs and the version written by pasting examples and reviewing once on 3. 

**Isn't this just a good system prompt?**
A prompt works well when you can describe exactly what you want. For example are you able to describe clearly why you like a piece of writing?  There is also objective and context. You might never think to specify that you open incident reports with the cost of the failure. Atelier can pick up that habit from your previous reports and show you the sentences it learned from.

**How is it different from a prompt optimiser like DSPy or GEPA?**
DSPy and GEPA can optimise a prompt against a score you define. Atelier helps you decide what to measure in the first place. It proposes rules from your examples, keeps your explicit rules in your words and tests generated checks against your work before they can block a draft.

**And from an LLM judge?**
An LLM judge can score the draft against a rubric. Atelier also points you to the specific sentence and the source behind a concern. If a draft says “all customers” and your notes say “pilot customers,” the review can show you both versions.

**Does it take out the AI sound?**
Atelier checks for common patterns in AI writing, including stock phrases like “that’s the whole game.” or :"it's not X but Y" it has an anti-Ai-slop rule to ensure the baseline is as human sounding as possible. It also looks at how often you use devices such as em dashes in your own work. If there’s a phrase you keep editing out, add it with `atelier tells --skill posts --add "<phrase>"` so Atelier checks for it in future drafts.

**Does it make things up?**
It can of course as it is still deterministic but entropy is massively reduced. In a blind test, Atelier caught all 46 invented details we planted. It also flagged 9 of 48 clean drafts. In a separate test across 11 briefs, we found **35% fewer details unsupported by the notes** in Atelier’s drafts than in drafts written by pasting the examples and reviewing once (52 versus 80, using the same checker). Forecasts and hypothetical claims can still slip through.

**What does it cost?**
On Claude, a typical piece takes about three minutes and costs $0.40 to $0.50. You pay your model provider directly. Checking a personal story against your account adds a review step. Use `--cap` to set a budget.

**Where does my writing go?**
Atelier sends your writing to the model provider you configure. It stores run records in `~/.atelier` by default and installs the skill in your project. There’s no Atelier account or telemetry.

**What kinds of writing does it suit?**
- **Newsletter writers** can turn a week of notes into an issue that reads like the rest of the series.
- **Product managers** can turn research notes into an update that distinguishes what customers said from what the team inferred.
- **Product marketers** can use past launches as examples and check a new announcement against the release notes.
- **Engineers** can turn an incident timeline into a postmortem and check the figures against their notes.

An agency can keep one skill per client, a content team one per voice. For strategy documents and PRDs, use Atelier to explain a decision you’ve made. The [evaluations](EVALS.md) cover where it helps and where it falls short.

**Do I still need to read it?**
Yes and you should! Atelier can flag a number that’s missing from your notes. You’re still the best judge of whether the argument is convincing and most importantly; the voice. 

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
| **A hand-written skill** | 31% of Atelier’s answers broke a counted rule, compared with 76% for the hand-written skill. On code review, the rates were 10% and 95% respectively. | Development run, 5 Oct 2026, one author per kind of writing |
| **Invented facts** | 46 of 46 planted inventions caught. About 1 clean draft in 5 was also flagged | Drafts the check had never seen |

The most useful design feedback came from testing the questions themselves. On 10 briefs, the model judge preferred the drafts with the author’s answers for publication, 6 to 3, with one split decision. For voice, it preferred the drafts without answers, 5 to 3, with two splits. We used that finding to change the instructions we give the model. The author’s answers guide the argument, while their published work guides the structure and rhythm.

[How Atelier compares](docs/COMPARISON.md) explains where skill-creator, DSPy, SkillOpt, GEPA and darwin-skill fit into a writing workflow.

## Where it's going

Today, `atelier verify` checks drafts from teammates and agents against your rules and flags names and figures it can’t trace to your notes. Next, I want to extend the review of whole claims to those drafts. If a launch email says a feature is available and the roadmap says it’s planned, the reviewer should see both sentences together.

I also want teams to compare models on their own work. Give each model the same incident notes and ask for a postmortem. Which one preserved the uncertainty around the cause? Which one needed the fewest edits before the team would publish it?

Writing is where I’m starting. The longer-term question is how much of an expert’s judgment software can learn from the decisions they make every day, including which numbers they challenge and when they ask for more evidence.

## Why I built it

I built Atelier because I wanted to move faster writing, blog, articles, white paper, marketing campaigns my own voice. I wanted an editor that would ask what I meant before writing, show me where the draft took liberties and remember the corrections I made before publishing. Atelier will also help you get clarity in your writing and can be your best assistant. 

## More

[USAGE](docs/USAGE.md) has every command. [AGENTS.md](AGENTS.md) is the short version for a coding agent. [EVALS](EVALS.md) is what was measured and what wasn't. [MEASUREMENTS](MEASUREMENTS.md) lists every figure a code comment states. [What a standard holds](docs/STANDARD.md).

## License

MIT. See [LICENSE](LICENSE). Reports of what it got right and wrong on your own writing are welcome: see [CONTRIBUTING](CONTRIBUTING.md).
