'use strict';
const assert = require('node:assert/strict');
const M = require('../core');

// Synthetic built-in graph only. All indexes below are one-based scans.
// Expected steps, ages, and outputs are specified independently of the compiler.
const shared = [
  [1, 0, true, false], [1, 1, true, false],
  [2, 0, false, false], [2, 1, false, false], [2, 2, false, false],
  [3, 0, false, true], [4, 0, true, false],
  [-1, 0, false, false], [0, 0, false, false], [0, 0, false, false], [0, 0, false, false],
  [1, 0, true, false], [1, 1, true, false], [1, 2, true, false],
  [2, 0, false, false], [2, 1, false, false], [2, 2, false, false],
  [3, 0, false, true], [3, 1, false, true], [3, 2, false, true],
];
const completed = [...shared,
  [4, 0, true, false], [4, 1, true, false], [4, 2, true, false], [0, 0, false, false],
];
const timedOut = [...shared,
  [3, 3, false, true], [3, 4, false, true], [3, 5, false, true], [3, 6, false, true],
  [-1, 0, false, false],
];
const inputs = (scan, stale) => ({
  Start: [1, 8, 9, 10, 12].includes(scan),
  Trip: scan === 8,
  Reset: scan === 8 || scan === 9,
  PartPresent: scan === 3 || (scan >= 8 && scan <= 13) || scan === 15,
  InspectDone: (scan >= 7 && scan <= (stale ? 25 : 19)) || (!stale && scan === 21),
});
const p = M.validate(M.demo);
const ladder = M.compile(p);
const emitted = M.emitST(ladder);
const program = M.readST(emitted);
const capture = state => [state.Step, state.Age, state.Belt, state.InspectLamp];
let comparisons = 0;
for (const [stale, expected] of [[false, completed], [true, timedOut]]) {
  let graph = M.initial(p), rungs = M.initialLadder(p), st = M.initialLadder(p);
  expected.forEach((want, i) => {
    const scan = i + 1;
    const sample = inputs(scan, stale);
    graph = M.stepGraph(p, graph, sample);
    rungs = M.stepLadder(p, ladder, rungs, sample);
    st = M.stepST(p, program, st, sample);
    const observed = M.observe(p, graph.step, graph.age);
    const name = stale ? 'held feedback' : 'fresh feedback';
    assert.deepEqual([graph.step, graph.age, observed.Belt, observed.InspectLamp], want, `${name}, graph scan ${scan}`);
    assert.deepEqual(capture(rungs), want, `${name}, ladder scan ${scan}`);
    assert.deepEqual(capture(st), want, `${name}, ST scan ${scan}`);
    comparisons += 3;
  });
}
assert.equal(comparisons, 147);

// Negative control: turn the Inspect wait into a level check in the emitted text.
const mutation = emitted.replace(' AND InspectDone AND NOT PrevInspectDone)', ' AND InspectDone)');
assert.notEqual(mutation, emitted, 'the mutation must change the wait guard');
const mutatedProgram = M.readST(mutation);
let changed = M.initialLadder(p);
let firstMismatch = null;
for (let scan = 1; scan <= completed.length; scan++) {
  changed = M.stepST(p, mutatedProgram, changed, inputs(scan, false));
  const got = capture(changed);
  if (JSON.stringify(got) !== JSON.stringify(completed[scan - 1])) {
    firstMismatch = [scan, got];
    break;
  }
}
assert.deepEqual(firstMismatch, [19, [4, 0, true, false]]);
console.log('PASS: 49 offline recovery observations, 147 backend comparisons; stale InspectDone mutation caught on scan 19.');
