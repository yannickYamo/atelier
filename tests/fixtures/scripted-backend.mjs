// tests/fixtures/scripted-backend.mjs — an OpenAI-compatible backend the tests can script.
//
// A SEPARATE PROCESS, deliberately. The first version lived inside the vitest process, and the tests
// drive the CLI with execFileSync — which blocks the event loop the server needed to answer on. The
// child then waited its full inference timeout against a server that could never accept: a deadlock
// wearing a hang's clothes. Out of process, the server answers while the test process blocks.
//
//   POST /chat/completions  → the scripted payload, as a forced tool call
//                             (`when`: [{ contains, containsAll, answer }], first match wins, answers a request whose body contains
//                              the text first, so a candidate and its champion can answer differently)
//   POST /__set             → replace the scripted payload (JSON body); `failNext: k` answers the
//                             next k completions with HTTP 500, so a failed call can be scripted
//   GET  /__count           → how many /chat/completions requests have been served
//   GET  /__log             → the body of every /chat/completions request served, in order: what a test reads to
//                             show that something was, or was never, sent to the model
//
// Prints "PORT <n>" on stdout once listening.

import { createServer } from 'node:http';
import { standInChecks, standInPolarity } from './step-check-stand-in.mjs';

let payload = { rules: [], workType: 'writing' };
// Per-tool payloads, for commands that make more than one KIND of call (fix: a diagnosis, then a
// generation). /__set with { byTool: { emit_coverage: {...}, emit_piece: {...} } } routes on the
// forced tool name in the request; a flat body keeps the single-payload behaviour.
let byTool = null;
let when = [];
let count = 0;
const bodies = [];
let failNext = 0;
// `emptyNext: { <tool>: k }` answers the next k calls of that tool with an empty object: a model that returned no
// usable answer, where `failNext` is a server that returned an error.
let emptyNext = {};
// `refuseNext: { <tool>: k, __plain: k }` ends the next k calls of that tool (or of prose) with finish_reason
// content_filter and no answer: a model that declined, and answers when asked again.
let refuseNext = {};
// `cutNext: { __plain: k }` ends the next k prose calls at the token limit (finish_reason length) with half a piece:
// a writer that ran out of room, and finishes when given more.
let cutNext = {};
// how many prose calls the current script has answered (`byTool.__plain`)
let plainServed = 0;
// `slow: { <tool>: ms, __plain: ms, __plainSkip: n }` answers calls of that tool (or prose calls after the first n) only
// after ms: a model that is slow, so a test can stop a run while a call is in flight.
let slow = {};

const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    // NO KEPT-ALIVE CONNECTIONS. The server closed idle sockets just as a client reused one, and a test's
    // /__set failed with "other side closed" under full-suite load, leaving the next test on the previous
    // script. A fresh connection per request costs nothing here and removes the race for every test.
    res.setHeader('connection', 'close');
    if (req.url === '/__set') {
      const parsed = JSON.parse(body);
      when = Array.isArray(parsed.when) ? parsed.when : [];
      failNext = typeof parsed.failNext === 'number' ? parsed.failNext : 0;
      emptyNext = parsed.emptyNext && typeof parsed.emptyNext === 'object' ? { ...parsed.emptyNext } : {};
      refuseNext = parsed.refuseNext && typeof parsed.refuseNext === 'object' ? { ...parsed.refuseNext } : {};
      cutNext = parsed.cutNext && typeof parsed.cutNext === 'object' ? { ...parsed.cutNext } : {};
      slow = parsed.slow && typeof parsed.slow === 'object' ? { ...parsed.slow } : {};
      if (parsed.byTool) { byTool = parsed.byTool; } else { payload = parsed; byTool = null; }
      plainServed = 0;
      res.end('{"ok":true}'); return;
    }
    if (req.url === '/__count') { res.end(JSON.stringify({ count })); return; }
    if (req.url === '/__log') { res.end(JSON.stringify({ bodies })); return; }
    count += 1; bodies.push(body);
    if (failNext > 0) { failNext -= 1; res.statusCode = 500; res.end('{"error":"scripted failure"}'); return; }
    { const key = JSON.parse(body || '{}')?.tools?.[0]?.function?.name ?? '__plain';
      const wait = key === '__plain' ? (plainServed >= (slow.__plainSkip ?? 0) ? slow.__plain : 0) : slow[key];
      if (wait > 0) { const end = res.end.bind(res); res.end = (x) => { setTimeout(() => { try { end(x); } catch { /* the caller left */ } }, wait); return res; }; }
      if (refuseNext[key] > 0) { refuseNext[key] -= 1; res.end(JSON.stringify({ choices: [{ finish_reason: 'content_filter', message: {} }], usage: { prompt_tokens: 10, completion_tokens: 0 } })); return; }
      if (cutNext[key] > 0) { cutNext[key] -= 1; res.end(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: 'Half a piece, cut off where the' } }], usage: { prompt_tokens: 10, completion_tokens: 50 } })); return; } }
    // A CALL WITH NO TOOL IS A PIECE WRITTEN AS PROSE (the direct writer, `plain` requests): answered with text. Scripted
    // with `byTool: { __plain: [text, text, ...] }` (the first call gets the first text, and so on, the last repeating), or
    // a `when` whose answer is `{ text }`.
    if (!JSON.parse(body || '{}')?.tools?.length) {
      const hitPlain = when.find((w) => (w.contains === undefined || body.includes(w.contains)) && (w.containsAll ?? []).every((x) => body.includes(x)) && typeof w.answer?.text === 'string');
      // with no prose scripted, the piece the test scripted for the writer's tool call (`emit_piece`), so a test that scripts
      // the writer drives either path the same way
      const writer = (byTool?.emit_piece ?? payload)?.piece;
      const list = Array.isArray(byTool?.__plain) ? byTool.__plain : [typeof writer === 'string' ? writer : 'A piece.'];
      const content = hitPlain ? hitPlain.answer.text : list[Math.min(plainServed, list.length - 1)];
      if (!hitPlain) plainServed += 1;
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 10 } }));
      return;
    }
    let answer = payload;
    if (byTool) {
      const tool = JSON.parse(body || '{}')?.tools?.[0]?.function?.name;
      if (tool && byTool[tool] !== undefined) answer = byTool[tool];
    }
    // THE CLAIM READING (core/direct/strength.ts) finds nothing unless a test scripts it, so a backend scripted for other
    // calls reads a clean piece as read and clean, never as a check that could not run.
    { const tool = JSON.parse(body || '{}')?.tools?.[0]?.function?.name; if (tool === 'emit_stronger' && !(byTool && byTool[tool] !== undefined)) answer = { found: [], notGiven: [], unsure: [] }; }
    { const tool = JSON.parse(body || '{}')?.tools?.[0]?.function?.name; if (tool && emptyNext[tool] > 0) { emptyNext[tool] -= 1; answer = {}; } }
    // THE STEP-CHECK READING (core/method/step-check.ts), unless a test scripts it: answered the way the step readers once
    // read a step's wording, from the JSON block the reading puts in its prompt. The readers are a test double here.
    { const req = JSON.parse(body || '{}'); const tool = req?.tools?.[0]?.function?.name;
      if (tool === 'emit_step_checks' && !(byTool && byTool[tool] !== undefined) && !when.some((w) => (w.contains === undefined || body.includes(w.contains)) && (w.containsAll ?? []).every((x) => body.includes(x)))) {
        const user = (req.messages ?? []).map((m) => (typeof m.content === 'string' ? m.content : '')).join('\n');
        const block = /```json\n([\s\S]*?)\n```/.exec(user);
        if (block) { try { answer = standInChecks(JSON.parse(block[1])); } catch { answer = { checks: [] }; } }
      }
      // THE RULE-POLARITY READING (core/observers/rule-polarity.ts), unless scripted: answered as the word pattern once read it.
      if (tool === 'emit_rule_polarity' && !(byTool && byTool[tool] !== undefined) && !when.some((w) => (w.contains === undefined || body.includes(w.contains)) && (w.containsAll ?? []).every((x) => body.includes(x)))) {
        answer = standInPolarity((req.messages ?? []).map((m) => (typeof m.content === 'string' ? m.content : '')).join('\n'));
      } }
    const hit = when.find((w) => (w.contains === undefined || body.includes(w.contains)) && (w.containsAll ?? []).every((x) => body.includes(x)));
    // `{ contains, finish: 'content_filter' }` in `when`: that call ends with this finish_reason and no answer, as a
    // provider's filter does.
    if (hit && hit.finish) { res.end(JSON.stringify({ choices: [{ finish_reason: hit.finish, message: {} }], usage: { prompt_tokens: 10, completion_tokens: 0 } })); return; }
    if (hit) answer = hit.answer;
    // `{ contains, answer, reasoning, usage }` in `when`: that call also returns reasoning text beside the answer, and
    // the usage given (a backend that thought, and billed for it).
    const extra = hit && typeof hit.reasoning === 'string' ? { reasoning_content: hit.reasoning } : {};
    const usage = hit && hit.usage ? hit.usage : { prompt_tokens: 10, completion_tokens: 10 };
    // THE COMPOSITE'S CONTRADICTION READING (core/composite/contradictions.ts) answers "no pair" unless a test scripts it
    // (`byTool: { emit_contradictions: { pairs: [...] } }`, or a `when`), so a backend scripted for other calls reads none.
    // `{ pairsByText: [[textA, textB, reason]] }` names a pair by the words of its two instructions, answered with the
    // numbers the request gave them ("3. (bram) Let every sentence…"), so a test need not know the order of the list.
    // `{ quantitiesByText: [[text, measure, unit, min, max]] }` gives the quantity read in the instruction with those words.
    if (answer && (Array.isArray(answer.pairsByText) || Array.isArray(answer.quantitiesByText))) {
      const text = String(JSON.parse(body || '{}')?.messages?.map((m) => (typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map((b) => b?.text ?? '').join('\n') : '')).join('\n') ?? '');
      const numberOf = (words) => { const m = new RegExp(`(?:^|\\n|\\s)(\\d+)\\. \\([^)]*\\) [^\\n]*${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).exec(text); return m ? Number(m[1]) : null; };
      answer = { pairs: (answer.pairsByText ?? []).map(([a, b, reason]) => ({ a: numberOf(a), b: numberOf(b), reason })).filter((x) => x.a !== null && x.b !== null),
        quantities: (answer.quantitiesByText ?? []).map(([t, measure, unit, min, max]) => ({ n: numberOf(t), measure, unit, min, max })).filter((x) => x.n !== null) };
    }
    if (JSON.parse(body || '{}')?.tools?.[0]?.function?.name === 'emit_contradictions' && !(answer && Array.isArray(answer.pairs))) answer = { pairs: [] };
    // A STRUCTURE READING (core/structure/moves.ts) must label every numbered paragraph once: `{ labelAll: [moves] }`
    // answers with one label per "[n]" the request carries, cycling through the moves given.
    if (answer && Array.isArray(answer.labelAll)) {
      const n = Math.max(0, ...[...body.matchAll(/\[(\d+)\] /g)].map((m) => Number(m[1])));
      answer = { labels: Array.from({ length: n }, (_, i) => ({ n: i + 1, move: answer.labelAll[i % answer.labelAll.length] })) };
    }
    // A REWRITER THAT DOES WHAT IT IS ASKED (core/loop/repair.ts): `{ rewriteSpans: [[from, to], ...] }` answers every
    // "SPAN n" the request carries with that span's text, each `from` replaced by its `to` (a span with none is kept).
    if (answer && Array.isArray(answer.rewriteSpans)) {
      const text = (JSON.parse(body || '{}')?.messages ?? []).map((m) => (typeof m.content === 'string' ? m.content : '')).join('\n');
      const pairs = answer.rewriteSpans;
      answer = { replacements: [...text.matchAll(/SPAN (\d+)\n"""([\s\S]*?)"""/g)].map(([, id, t]) => ({ id: Number(id), text: pairs.reduce((s, [from, to]) => s.split(from).join(to), t) })) };
    }
    // A WRITER THAT USES WHAT IT IS SERVED: `{ servedPiece: true }` answers with a piece made of every line of the request's
    // <material> blocks and every planned point ("- Point n: …"), each a sentence of its own, inside a work field.
    if (answer && answer.servedPiece === true) {
      const text = (JSON.parse(body || '{}')?.messages ?? []).map((m) => (typeof m.content === 'string' ? m.content : '')).join('\n');
      const lines = [...text.matchAll(/<material name="[^"]*">\n([\s\S]*?)\n<\/material>/g)].flatMap((m) => m[1].split('\n'))
        .concat([...text.matchAll(/^- Point \d+: (.+)$/gm)].map((m) => m[1]))
        .map((l) => l.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean).map((l) => (/[.!?]$/.test(l) ? l : `${l}.`));
      answer = { piece: `<work>${lines.join(' ')}</work>` };
    }
    res.end(JSON.stringify({
      choices: [{ finish_reason: 'stop', message: { ...extra, tool_calls: [{ function: { arguments: JSON.stringify(answer) } }] } }],
      usage,
    }));
  });
});

server.listen(0, '127.0.0.1', () => {
  console.log(`PORT ${server.address().port}`);
});
