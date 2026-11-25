# Verification and release runbook

## Reproduce the current baseline

From the repository root. Motion Studio needs a browser and no build step; Node 18+ is used for tests.

```sh
node motion-studio/test.js
node motion-studio/native-validation/check.js
# Separate historical experiment; Python 3.10+ and a C compiler named cc
python3 -B -m unittest discover -s pilot -v
```

| Evidence | Result at handoff | What it does not show |
|---|---|---|
| Bounded Motion Studio comparisons | 33,824 comparisons across input prefixes through three scans | Arbitrary graph coverage, physical timing, or native compilation |
| Reachability on fixed example | 6,272 one-scan transitions from 196 reachable states | Reachability of all possible custom graphs, or independent target behavior |
| Frozen import acceptance cases | 27 expected observations across 5 cases passed against the three local paths | Import acceptance, vendor compiler success or any actual vendor capture |
| Browser verification | Base example completed in 11 scans. Removing Belt in Feed part faults on scan 9; fault jump highlights that step. Undo restores completion; external pulse configuration persisted over reload. | Comprehensive browser/phone compatibility or safety acceptance |
| Counter research | 4,680 sequences and 18,056 observations matched handwritten Python and compiled C shadow; 5 policy mutations detected. | Execution of generated counter ST or benefit over prose |
| Vendor-native compile or capture | **Not run** | No claim of Rockwell or KEYENCE compatibility |

Counts describe different test sets; do not add them together as independent coverage. Persist the first mismatch and input needed to reproduce it.

## Browser smoke test

1. Open `motion-studio/index.html` in a modern browser or the existing private Site. If using a saved graph, export a backup before choosing **Load example**.
2. Confirm the normal result is 11 scans. In Feed part, turn Belt off. Verify fault at scan 9, with missing Belt/PartPresent reported. Click **Inspect fault** and check highlighted step, sampled inputs and outputs.
3. Undo. Under **Set up simulated feedback**, try a Part Present external pulse at scan 15; it is too late and survives reload. Load the example again. Try stuck low/high and the reset scenario using the intended target. Check that an edit regenerates both logic views.
4. Export and reimport a graph. Inspect the ST body and neutral rung file, and capture CSV. Confirm unsupported data is rejected. Use a disposable graph for QA; browser data is local and is not a shared project record.

## Release gates

1. **Offline logic:** test against frozen expectations, run browser QA, verify imports and migration, record the exact source revision and runtime checks. For authoring changes include happy path, failure path, undo and reload evidence.
2. **Vendor component:** obtain a blank native baseline from the exact CPU/IDE profile. Import and verify the native candidate, normalize its native re-export, check tag scopes/types and rung order. Follow the [blank-project procedure](../motion-studio/native-validation/README.md).
3. **Vendor emulator:** record an independent counted execution and capture per input snapshot. Compare the capture to the fixture, not to another export of the expected CSV. Include software and firmware profile, import and verification logs, candidate and fixture revisions, capture and result. Repeat for every advertised vendor profile. If access, version, entitlement, or scan instrumentation is missing, mark that gate **blocked**.
4. **Machine release:** separate work. Requires qualified controls review, approved I/O mapping and restart/retention semantics, machine acceptance and dedicated safety engineering. Passing the preceding gates does not authorize deployment or certify the machine.

## Private browser publication

GitHub is the source and documentation record. The existing private Site is published separately from the three static assets `index.html`, `ui.js`, `core.js`; capture the GitHub commit, Site source/build revision, and live publication evidence. Preserve the existing audience. A docs-only change needs no Site release. Verify the deployed version before claiming it is live. Don't include credentials, customer projects or real I/O maps in a release or fixture. For rollback, use a previously verified private release and keep a separate export of any graph data before migration or reset.

## Behavior-to-evidence map

| Behavior to preserve | Evidence location |
|---|---|
| Trip beats Reset; held Start does not restart; fresh Start does | [Local regression](../motion-studio/test.js) and `trip-reset-held-start` |
| Valid fresh feedback wins on the deadline; stale or missing feedback faults | [Frozen fixtures](../motion-studio/native-validation/fixtures.json): `deadline-edge`, `stale-high`, `missing-ack` |
| One transition per scan; outputs use the committed step; an unused coil stays off | `early-edge` and `deadline-edge`, including LampA repeated in two non-consecutive steps |
| Simulation never invents feedback from the active step | Delete Belt or Inspect Lamp in [scenario tests](../motion-studio/test.js); check missing command, response delay, and external pulse |
| Simulation changes do not alter code generation; legacy import stays explicit | [Regression](../motion-studio/test.js) compares compiled rungs with/without feedback and tests v1 migration |
| Capture is rejected if a row is missing or the routine runs more than once | [Comparator self-tests](../motion-studio/native-validation/check.js) inject wrong count, inputs, state and unused output; vendor procedure independently instruments every invocation |

## Troubleshooting

- **Normal replay faults immediately after opening an old custom graph:** v1 migration intentionally does not guess wiring. Configure a response or pulse under **Set up simulated feedback**.
- **A sensor is high but the step times out:** it must rise inside the waiting step. Inspect the previous scan and the start of the wait. Check for a sampled low before the new high.
- **The replay passes, but the PLC editor rejects the file:** neutral rung JSON is not a native editor file. Treat the requested vendor profile as unsupported unless a validated adapter exists.
- **A vendor capture fails at the first changed state:** check that its inputs match, that initialization happened before that case, and that the execution counter reflects actual routine runs. Do not adjust expected values to hide the mismatch.
