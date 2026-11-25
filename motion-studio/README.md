# Motion Studio

A browser-based authoring and review tool for **digital, sequential motion charts**. No JSON editing, build step, account integration, or controller connection is required for the offline edition. Open `index.html` in a modern desktop browser, or host the three static assets privately. The provided station is fictional.

## Operator workflow

1. **Draw the motion graph.** Columns are consecutive steps; rows are symbolic outputs. Click cells to indicate what is on. Add, reorder or remove steps, and open **Configure signals** for additional symbolic output and feedback names.
2. **Tell the app what a chart cannot imply.** Each step advances after a timed hold or a fresh input rise with a timeout. The UI calculates the nominal milliseconds from the abstract scan interval. It does not silently infer feedback or real I/O addresses.
3. **Replay, then review.** Play a normal cycle, hold a selected feedback input low or high, inject a simulated trip, or test reset followed by a fresh start. Scrub to the exact scan, see the active step and high inputs, and export the trace.
4. **Export.** The chart is the source of truth. Export a revisionable graph, IEC-style Structured Text routine body, or vendor-neutral ladder rung file. The editor automatically regenerates both logic views after changes. Use graph export for backups or another device. Autosave, where supported, stays in this browser; no sharing or cloud project storage is implemented.

No code editing is needed for the graph-first flow. **This is not an arbitrary ST-to-ladder translator.** Both forms are compiled from the same explicit sequence and scan rules. This avoids trying to infer a state machine or physical intent from general-purpose ST. Existing ST porting is a different workflow; it would need an allow-listed dialect parser, a source runtime profile, and equivalence tests before a ladder backend.

## Semantics verified for this release

- Graph: linear steps, 1–8 steps, 1–8 outputs and up to 8 feedback signals. The chart columns are not a scaled timeline. Slots are not physical axes or interpolated motion profiles.
- Scan: snapshot Boolean inputs, choose at most one transition using the old step, commit the next step once, then update outputs and record input history. Delays are measured in fixed abstract scans, not vendor timer elapsed values. Inputs do not change within a scan in this model.
- Decisions: simulated trip beats reset; reset goes to idle and will not restart from a held Start; feedback must rise in the waiting step and wins at the timeout boundary; Idle and Fault have no outputs on in this **synthetic model**. This is not a machine safety claim.
- The graph evaluator runs outside the compiler. The rung evaluator runs ordered ladder series/parallel branches and actions. A third interpreter reads the actual emitted ST subset. Replays stop on disagreement. This is independent evidence about the supported model, not a certified compiler or a substitute for vendor testing.
- Internal state expected by the generated body: `Step` and `Age` initially zero, `PrevStart` and `Prev<Feedback>` initially false. `NextStep` and `NextAge` are signed integer working state; `Advanced` and symbolic inputs/outputs are Boolean. Declare and map separately if using a vendor review project. Do not map physical I/O in the initial emulator check.

Run `node test.js` from this directory with Node 18 or newer. The sample model passed **33,824 bounded scan comparisons**, covering every input combination for every prefix of up to three scans. Five longer named scenarios plus targeted tests cover timing, a stuck input, simultaneous trip/reset, reset latch behavior, new start, custom symbols, and invalid graph imports. A mutation of the emitted ST trip condition demonstrated that the ST reader runs the emitted text rather than the original rung model.

## Deployment and emulation gates

| Stage | What to add | Evidence required before advancing |
|---|---|---|
| Richer virtual plant | Per-sensor delay windows, noisy/bouncing and contradictory inputs, late/missing acknowledgements, jams, scan jitter and restart from each step. Model commanded and actual device state separately. | Controlled seeded faults, an expected result from a separate controls reviewer, and first differing scan when a test fails. |
| Larger sequence language | Explicit branch conditions, exclusive outputs, retries, manual/auto transitions, and parallel station synchronization. Put these in graph properties rather than guessing from the drawing. | Static checks for impossible or ambiguous transitions, conflicting outputs, missing restart policy, unreachable steps and indefinite waits; test each property with a failing example. |
| Rockwell native ladder | Generate an L5X rung/routine component against a real blank, version-pinned export. Rockwell [documents L5X ladder rung import](https://www.rockwellautomation.com/en-mde/docs/studio-5000-logix-designer/38-01/contents-ditamap/studio-5000-logix-designer/import-and-export/importing-exporting-logic.html) and [CompactLogix 5380 emulator support](https://www.rockwellautomation.com/en-pl/docs/studio-5000-logix-designer/38-01/contents-ditamap/studio-5000-logix-designer/emulated-controller.html). | Import and re-export in Studio 5000, compare tags and rungs, compile, then replay identical input/output fixtures in a confirmed Logix Echo profile. |
| KEYENCE native ladder | Build a separate adapter against an actual supported CPU and KV STUDIO version. Start with a known-good blank test project and the official [KV-X manuals](https://www.keyence.com/support/user/controls/kv-x/manual/) or [KV-8000 manuals](https://www.keyence.com/support/user/controls/plc/manual/building/). Do not assume the Rockwell interchange procedure exists in KV STUDIO. | Demonstrate a supported routine workflow, compilation and trace parity in KV STUDIO simulation. |
| Machine readiness | Separately reviewed I/O binding, device models, firmware, task scheduling, retained state, faults, recovery and site acceptance. Dedicated safety engineering outside this generator. | Controls-engineer signoff, supervised hardware-in-the-loop/FAT as appropriate, controlled commissioning and no automatic download. |

**Release boundary:** delivery covers motion-graph authoring, local emulation, and review exports for single sequential digital flows. It does not supply a production Rockwell or KEYENCE import package, generate safety logic, or verify physical actuator timing. Neither vendor IDE has been used to verify this release. The existing VEEMAP Excel template has not been imported or analyzed for this tool.
