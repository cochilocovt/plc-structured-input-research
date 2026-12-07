# Verification and release runbook

## Reproduce the current baseline

From the repository root. Motion Studio needs a browser and no build step; Node 18+ is used for tests.

```sh
node motion-studio/test.js
node motion-studio/native-validation/check.js
node motion-studio/native-validation/recovery.test.js
node motion-studio/native-validation/rockwell/test.js
node motion-studio/native-validation/keyence/test.js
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
| KEYENCE native conversion and simulator | **Passed for the synthetic fixture** in KV STUDIO 12.41 / KV-8000. The editable ladder reopened and reconverted; 27 measured scans matched across five cases. See [KEYENCE evidence](#keyence-evidence). | Physical PLC behavior, other versions or CPUs, or custom graphs |
| Rockwell native verification | **Blocked** for Studio 5000 import and verification, and for Logix Echo capture. See [Rockwell evidence](#rockwell-evidence). | Native import, compilation, or simulator parity on Rockwell |

Counts describe different test sets; do not add them together as independent coverage. Persist the first mismatch and input needed to reproduce it.

## Rockwell evidence

Recorded on 2026-11-26.

| Gate | Result | Evidence |
|---|---|---|
| Offline plan and capture interface | **Passed.** Both baseline checks, 27 offline plan observations, and rejection tests for altered exports, profile drift and invalid capture readbacks. | [Commands, file hashes and results](evidence/rockwell-offline.md) |
| Studio 5000 import, verify and normalized re-export | **Blocked.** No accessible version-pinned IDE or authorized blank L5X was found. | [Workstation and workspace inventory](evidence/rockwell-ide.md) |
| FactoryTalk Logix Echo comparison | **Blocked.** No confirmed compatible Echo setup or independently measured capture. | [Echo prerequisite and capture status](evidence/rockwell-echo.md) |

Continue with the [licensed workstation handoff](../motion-studio/native-validation/rockwell/README.md). Keep the blank and candidate reports scoped to the exact pinned profile, and keep the raw invocation counts and capture separate from the reference.

## KEYENCE evidence

Recorded on 2026-11-26 for KV STUDIO 12.41 and KV-8000.

| Gate | Result | Evidence |
|---|---|---|
| Offline checks and browser workflow | **Passed.** Download matched the IDE candidate. Invalid graph import, missing adapter and replay fault inspection were exercised. | [Offline and browser report](evidence/keyence-offline.md) |
| Editable transfer and IDE conversion | **Passed on the synthetic probe and fixture.** Plain-text list insertion created editable native rungs and the saved fixture reopened and reconverted. | [IDE report](evidence/keyence-ide.md) |
| Simulator fixture | **Passed.** All 27 measured scans over five cases matched. The measured per-case count advanced by one per vector, with 27 total candidate entries. | [Simulator report](evidence/keyence-simulator.md) |

See the [KEYENCE procedure](../motion-studio/native-validation/keyence/README.md) for engineer export and reproduction. Apply the same evidence gates to each additional CPU, IDE build and application graph.

## Browser smoke test

1. Open `motion-studio/index.html` in a modern browser or the existing private Site. If using a saved graph, export a backup before choosing **Load example**.
2. Confirm the normal result is 11 scans. In Feed part, turn Belt off. Verify fault at scan 9, with missing Belt/PartPresent reported. Click **Inspect fault** and check highlighted step, sampled inputs and outputs.
3. Undo. Under **Set up simulated feedback**, try a Part Present external pulse at scan 15; it is too late and survives reload. Load the example again. Try stuck low/high and the reset scenario using the intended target. Check that an edit regenerates both logic views.
4. Export and reimport a graph. Inspect the ST body and neutral rung file, and capture CSV. Confirm unsupported data is rejected. Use a disposable graph for QA; browser data is local and is not a shared project record.
5. Import the frozen fixture graph and export the KV list and device map. Check the list hash against the [IDE evidence](evidence/keyence-ide.md) and verify that an invalid graph import leaves the previous export available. The [browser report](evidence/keyence-offline.md#browser-verification) includes a reproducible workflow.

## Pending step edits: known editor issue and acceptance check

In a disposable graph, change **Feed part** to **Feed from queue** and change its timeout from 8 to 12 scans without pressing **Apply**. Toggle Belt, or select **Settle** and return. The current handlers can restore the old form values without warning. The Belt toggle commits only the output change; Undo cannot recover the uncommitted fields. Until a fix is verified, apply step edits before changing the chart, switching steps, or exporting. This reproduction was observed with a DOM substitute, not on the hosted Site.

The combined branch now keeps raw step drafts by stable ID and marks them as unapplied. Apply commits the selected draft; Discard step edits drops only that draft. Graph download is explicitly labeled as applied while a draft exists. Replay and other exports also use applied data. Before release, verify in a real browser that pending values stay with the correct step across toggles, selection and reordering. Distinguish pending values from what replay and export actually use; prevent an export from silently using stale values. Apply, reload, then check the saved JSON and generated timeout. Invalid values must remain visible and must not change the applied graph. Test undo, delete and step-ID reuse, plus import and Load example, so drafts cannot leak to another logical step or project. After a keyboard toggle, focus should stay on the corresponding chart control. Keep the graph schema and generated control logic unchanged apart from the edits the user actually applies.

## Reproduce an external pulse missed after restart

This is a local replay check, not a native PLC or physical restart test. Use a 100 ms graph with an output named `Lamp`, a feedback sensor `PartSeen`, and these two steps:

1. `S01` (Settle): wait two scans with no output.
2. `S02` (Wait for PartSeen): command `Lamp` on, wait for a fresh `PartSeen` edge, and time out after four scans.

Set `PartSeen` to an external pulse (no linked output). Pulse positions below are absolute, one-based replay scans. The sampled step is the **pre-scan** state, not the step displayed after execution.

| Replay | Pulse scan | Expected result |
|---|---:|---|
| Normal | 4 | Sampled in `S02`; completes on scan 4. |
| Fault, reset, new Start | 4 | Trip at 2, Reset at 3, Start accepted at 4. The pulse was sampled in Idle on that Start scan; the scan ends in `S01`. `S02` is entered at the end of scan 6 and times out on scan 10. |
| Normal and fault, reset, new Start | 7 | Both sample the pulse in `S02` and complete on scan 7. |
| Fault, reset, new Start | 10 | A fresh edge on the deadline wins; completes on scan 10. |

The five cases ran through the local graph, neutral ladder, and emitted ST subset reader with no disagreement. Changing only the pulse scan left generated ST identical. No browser or vendor simulator ran for these cases. The missed pulse is a replay-timing outcome after a successful restart, not a failed restart. An improvement should show accepted Start and the pulse's sampled state together. Any future per-cycle scheduling must be explicit, keep old graphs' absolute pulses unchanged, and leave generated logic unaffected. The separate [late-step case](#late-step-interruption-after-feedback-was-consumed) tests restart after feedback was consumed.

## Late-step interruption after feedback was consumed

Run `node motion-studio/native-validation/recovery.test.js`. The [explicit scan vectors](../motion-studio/native-validation/recovery.test.js) use the built-in 100 ms example, not the UI's first-active-step Trip preset. Both feedbacks have been consumed when the trace enters Release on scan 7. Trip beats Reset and Start on scan 8; Reset returns to Idle on scan 9. Held Start does not restart on scan 10, but the new edge on scan 12 does.

| Replay after restart | Expected result |
|---|---|
| Fresh `InspectDone` after a sampled low | Advances on scan 21 and completes on scan 24. |
| `InspectDone` stays high | Remains in Inspect, faults on scan 25, both outputs off. |

49 independently specified observations (step, age and outputs) matched the graph evaluator, neutral rung interpreter and local emitted-ST reader in 147 comparisons. Removing the fresh-edge check from emitted ST makes the counterexample fail on scan 19. The logic baseline was `21794d38049c29c7d8acbe4fac920d1c65fdf307`; the case was reproduced in an offline JavaScript runtime. This adds no browser scenario and makes no claim about native PLC import, startup behavior or physical restart.

## Autosave conflict and recovery

Combined release-candidate branch only; not deployed. Run `node motion-studio/test-autosave.js` for deterministic UI-handler coverage with simulated DOM, storage and lock ordering. It covers two edits before storage notification, reopening, export, undo/redo, valid/invalid import, Load example, blocked writes, absent locks and unreadable storage.

Before release, serve the same four assets over localhost or HTTPS in a disposable browser profile. Open two tabs before either edits. In A, rename Feed part to Feed from queue and Apply. In B, change its timeout to 12 scans and Apply. B must show the conflict and export Feed part / 12 via **Download this tab’s graph**; a third tab must reopen Feed from queue / 8 without writing. Repeat with near-simultaneous Apply. Check single-tab undo/redo and import/reload, induce a write failure, and read back the downloaded JSON. Verify the supported direct-file workflow separately; if it lacks protected storage, it must explicitly switch to export-only. Close old-build tabs before switching versions. Do not claim cross-tab protection for tabs running older code. The separate pending-step regression above covers draft handling using the same simulated DOM, not a real browser.

Also test delayed save and early exit: hold the `motion-studio/graph/v1` Web Lock in A without writing, then Apply two changes in B. Verify **Saving to this browser…** remains visible and the graph download contains both changes before persistence. Try reload or close after user interaction while A still holds the lock; an exit prompt is best effort, not a recovery guarantee. Cancel once, release A and check the latest graph in a third tab; repeat and confirm exit before releasing A to verify a queued write cannot be counted as saved. After a successful write, B must no longer warn on exit for that revision. Repeat direct-file verification with the extracted offline ZIP in the intended Windows browser. Node checks exercise a held lock and listener registration, not a native browser dialog.

Exercise the combined candidate with a graph whose outputs are `tick`, `ms`, `before`, `inputs`, `explanation`, and `outputs`. When a stale tab attempts an edit, its graph must remain downloadable, a third tab must reopen the winning graph, and the winner’s CSV must retain scan times 100 and 200 ms and the output bits for both rows. Run this in a real browser even if the simulated regression passes.

### Delayed imports

The combined candidate keeps the latest file choice and does not replace a graph that changed after the read began. After a skipped import, the file can be selected again. A no-op Apply does not count as a graph change. The simulated UI test holds the file read while applying an edit, overlaps two reads in reverse completion order, checks a superseded read error, and introduces an unapplied draft during the read. Verify those outcomes on a disposable graph with controlled file reads in the browser, plus a normal import and retry using its actual file chooser. Reload and verify the applied winner. These checks do not change the graph format or generated logic.

### Mixed-version and offline ZIP cutover

- **Same-origin upgrade rehearsal:** use a disposable browser profile and the exact previous and candidate assets on one localhost URL. Load old tab A, switch served assets without reloading A, then open candidate tab B. Apply **Feed from queue / 8** in B and verify a fresh reader sees it. Apply **Feed part / 12** in A. The older build can replace the browser snapshot; the candidate should warn and keep its own applied graph exportable. Read both downloaded graphs before closing either tab. This step demonstrates a limitation, not a protection claim. Repeat with older tabs closed first; the new build must retain its version through reload and reject a stale writer running the new build.
- **Windows double-click rehearsal:** use the previous and candidate ZIPs extracted into two different folders. In the previous editor, apply a synthetic edit, export valid graph JSON, and preserve any destination graph separately before importing. Open the candidate `motion-studio/index.html`, import the intended graph, and verify the applied graph by re-export. Compare ST, neutral rung JSON and Normal cycle CSV using the same replay settings. Reload and verify if autosave is supported; otherwise check the visible export-only warning and reopen the JSON manually. Record Windows browser/version, source and target commits, package hashes, and pass/fail for each route. Browser storage is not an upgrade or backup mechanism.
- **Evidence currently available:** a simulated mixed-version run and a separate mock-storage recovery using the actual import/export handlers. ST, neutral rungs and Normal CSV matched byte for byte in that simulation. No real browser, Windows ZIP, or hosted update was verified in that run.

For the release announcement, give the [graph migration steps](../motion-studio/README.md#move-a-graph-to-an-updated-copy) before instructing users to refresh or switch to the new package.

## Release gates

1. **Offline logic:** test against frozen expectations, run browser QA, verify imports and migration, record the exact source revision and runtime checks. For authoring changes include happy path, failure path, undo and reload evidence.
2. **Vendor component:** start with a clean offline project on the exact CPU/IDE profile and verify that the transferred ladder is editable, with the expected tag or device types and rung order. For [KEYENCE](../motion-studio/native-validation/keyence/README.md), insert the list, convert, save, reopen and reconvert. For [Rockwell](../motion-studio/native-validation/rockwell/README.md), first round-trip a blank native baseline, then import and verify the candidate and normalize its native re-export.
3. **Vendor emulator:** record an independent counted execution and capture per input snapshot. Compare the capture to the fixture, not to another export of the expected CSV. Include software and firmware profile, import and verification logs, candidate and fixture revisions, capture and result. Repeat for every advertised vendor profile. If access, version, entitlement, or scan instrumentation is missing, mark that gate **blocked**.
4. **Machine release:** separate work. Requires qualified controls review, approved I/O mapping and restart/retention semantics, machine acceptance and dedicated safety engineering. Passing the preceding gates does not authorize deployment or certify the machine.

## Private browser publication

GitHub is the source and documentation record. The private browser package consists of `index.html`, `ui.js`, `core.js` and `keyence.js`. Capture the GitHub commit, Site source/build revision, and live publication evidence if publishing. Preserve the existing audience. A docs-only change needs no Site release. Verify the deployed version before claiming it is live. Keep credentials, customer projects and real I/O maps outside browser publication and fixtures. For rollback, use a previously verified private release and keep a separate export of graph data before migration or reset.

## Behavior-to-evidence map

| Behavior to preserve | Evidence location |
|---|---|
| Trip beats Reset; held Start does not restart; fresh Start does | [Local regression](../motion-studio/test.js) and `trip-reset-held-start` |
| Valid fresh feedback wins on the deadline; stale or missing feedback faults | [Frozen fixtures](../motion-studio/native-validation/fixtures.json): `deadline-edge`, `stale-high`, `missing-ack` |
| One transition per scan; outputs use the committed step; an unused coil stays off | `early-edge` and `deadline-edge`, including LampA repeated in two non-consecutive steps |
| Late restart requires fresh feedback after both acknowledgements were consumed | [Late-step recovery fixture](../motion-studio/native-validation/recovery.test.js), offline only |
| Replay interrupts an active step even for the shortest valid cycle | [Replay regression](../motion-studio/test.js) covers a one-scan hold, early linked feedback, and separate Trip, Reset and fresh Start scans. |
| Simulation never invents feedback from the active step | Delete Belt or Inspect Lamp in [scenario tests](../motion-studio/test.js); check missing command, response delay, and external pulse |
| Simulation changes do not alter code generation; legacy import stays explicit | [Regression](../motion-studio/test.js) compares compiled rungs with/without feedback and tests v1 migration |
| Capture is rejected if a row is missing or the routine runs more than once | [Comparator self-tests](../motion-studio/native-validation/check.js) inject wrong count, inputs, state and unused output; vendor procedure independently instruments every invocation |

## Troubleshooting

- **Normal replay faults immediately after opening an old custom graph:** v1 migration intentionally does not guess wiring. Configure a response or pulse under **Set up simulated feedback**.
- **A sensor is high but the step times out:** it must rise inside the waiting step. Inspect the previous scan and the start of the wait. Check for a sampled low before the new high.
- **The replay passes, but the PLC editor rejects the file:** neutral rung JSON is not a native editor file. Treat the requested vendor profile as unsupported unless a validated adapter exists.
- **A vendor capture fails at the first changed state:** check that its inputs match, that initialization happened before that case, and that the execution counter reflects actual routine runs. Do not adjust expected values to hide the mismatch.
