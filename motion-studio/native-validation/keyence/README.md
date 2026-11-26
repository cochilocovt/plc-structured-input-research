# KEYENCE editable ladder

The frozen Motion Studio fixture passed offline conversion and simulator comparison in **KV STUDIO 12.41** (Windows executable version **12.41.0.0**) with a **KV-8000** project. The simulator ran the default single-CPU configuration in the saved synthetic project. Treat each new graph and each other version or model as a new verification case.

## Export from the graph

1. Draw the sequence, set each completion rule and replay the relevant faults in Motion Studio.
2. Under **Review generated logic**, click **Export KV list**. Open **KV-8000 device map** to review or export the symbol assignments. The list contains the editable instructions. The map documents which synthetic internal device each symbol uses.
3. Create a fresh offline **KV-8000** project in KV STUDIO 12.41. Place the cursor in the first empty cell of the every-scan Main module. Open **Edit → Edit list** (`Ctrl+Shift+D` on the tested shortcut layout), paste the list as plain text, and click **Insert**. KV STUDIO supplies the module terminators.
4. Inspect the editable rungs and run **Convert** (`Ctrl+F9`). Save the project and reopen it to confirm the rungs persisted. Test your simulated sequence with explicit initialization, using the device map to stage and read values. Export and paste into a fresh module when the graph changes so devices and their assignments stay in sync.

For the frozen fixture, the native [MotionStudioFixture.kpr](MotionStudioFixture/MotionStudioFixture.kpr) already contains the converted and reopened Main. Keep its folder together when moving it. The [IDE evidence](../../../docs/evidence/keyence-ide.md) records the observed results and the fixture list hash.

The adapter consumes a validated `neutral-rungs/v1` export. It preserves rung and action order, uses signed 16-bit data words for the four state registers, and allocates Boolean signals in address order using the internal relay groups starting at `MR100`. Assignments are deterministic for a given graph. Changing the order or membership of signals can change device assignments. Use a fresh synthetic project to avoid collisions with existing device uses. The exported list has no project configuration, physical I/O bindings or restart logic.

## Reproduce the frozen check

From the repository root:

```powershell
node motion-studio/native-validation/keyence/test.js
node motion-studio/native-validation/keyence/plan.js
node motion-studio/native-validation/keyence/plan.js motion-neutral-rungs.json
node motion-studio/native-validation/keyence/capture.js list
```

The first command tests the emitted list and capture decoder locally. The second prints the frozen fixture's List Editor body. The third prints the body for your exported neutral rung JSON. The fourth prints the synthetic capture-only program containing the frozen fixture. Paste it into a separate blank Main, convert, and save it. The recorded [MotionStudioCapture.kpr](MotionStudioCapture/MotionStudioCapture.kpr) is the project used for simulator evidence.

Start **Simulator** (`Ctrl+F2`) and check the title shows **Simulator: KV-8000**. Verify `DM200` through `DM202` are zero at the stopped starting state. In the simulator, use **Debug → RUN/cont. scan** and pause when `DM200` reaches 27. A conditional jump in the capture program bypasses the entire measured block after the last vector. Read `DM200 = 27` and `DM202 = 27` at the end. `DM201` is the per-case invocation count, which finishes at 6.

Each measured block first resets state when a new case begins, stages all four input bits, reads the current per-case invocation count, increments the independent counters at the entry to the inline candidate, executes the candidate once in order, and records the post-scan values before advancing the schedule. The candidate contains no jumps or alternate entries. The wrapper takes the vector bits from the fixture and preserves the measured observations. Capture data does not enter list generation.

In **Monitor/Simulator → Batch monitor window**, read the ranges below. Select the top **Device** cell, type the starting address and press Enter. Scroll as necessary and wait for values to refresh. The DEC 16BIT view displays `65535` for the bit pattern of `-1`.

| Range | Field in the observed JSON | Contents |
|---|---|---|
| `DM200`, `DM202` | `cursor`, `calls` | Final scheduler cursor and independent entry counter |
| `DM300–DM326` | `step` | Post-scan Step |
| `DM330–DM356` | `age` | Post-scan Age |
| `DM360–DM386` | `io` | Packed `MR100–MR115`, including staged input relays and post-scan outputs |
| `DM390–DM416` | `after` | Post-invocation per-case count |
| `DM420–DM446` | `before` | Pre-invocation per-case count |
| `DM450–DM464` | `initial` | Five consecutive triples of pre-case Step, Age and packed relays for edge history |

Keep screenshots or another raw readback source. Transcribe the words into a JSON record shaped like [observed-words.json](simulator-evidence/observed-words.json), then decode and compare. The decoder enforces measured count continuity and initial state. The independent comparator checks both sampled inputs and results.

```powershell
node motion-studio/native-validation/keyence/capture.js decode observed-words.json | Set-Content -Encoding ascii captured.csv
node motion-studio/native-validation/check.js compare captured.csv
```

See the [simulator report](../../../docs/evidence/keyence-simulator.md) for the observed result and retained evidence.
