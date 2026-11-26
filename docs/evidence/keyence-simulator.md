# KEYENCE simulator evidence

**Passed on 2026-11-26 IST.** KV STUDIO 12.41 (12.41.0.0) in **Simulator: KV-8000**, using the native [MotionStudioCapture.kpr](../../motion-studio/native-validation/keyence/MotionStudioCapture/MotionStudioCapture.kpr). See the [IDE report](keyence-ide.md) for the project and module fingerprints.

1. In the synthetic two-rung probe, start Simulator (`Ctrl+F2`) and allow it to reach a stopped scan boundary. `DM100` was zero. Two **Debug → Execute 1 scan** commands produced successive readings of 1 and 2. The counter was incremented by an unconditional rung.
2. Start the saved capture project in the simulator. In **Batch monitor window**, `DM200`, `DM201` and `DM202` each read zero before execution. Use **Debug → RUN/cont. scan** and then **Pause** after the scheduler reached 27. The conditional jump ahead of the candidate prevents subsequent calls after the limit. Batch Monitor showed [`DM200 = 27`, `DM201 = 6`, `DM202 = 27`](../../motion-studio/native-validation/keyence/simulator-evidence/DM200-final.jpg).
3. Read the scheduler, invocation counts, initialized state, and state and relay words from the paused simulator. The two invocation counters are native increments at the start of the candidate's single inline block. The vector cursor is a separate increment after the post-scan samples. The block has no internal jumps. Each case's first before-count was zero, and every observed before/after pair increased by one. The observed case sizes were 5, 7, 5, 4 and 6.
4. Transcribe the displayed words into [observed-words.json](../../motion-studio/native-validation/keyence/simulator-evidence/observed-words.json). The Batch Monitor screenshots for all ranges are kept beside the JSON and are indexed by starting address. The relay snapshots were read from the native packed MR word after the same invocation. The comparator independently checked all four staged inputs and all three outputs.

From the repository root:

```powershell
$evidence = 'motion-studio/native-validation/keyence/simulator-evidence'
node motion-studio/native-validation/keyence/capture.js decode "$evidence/observed-words.json" |
  Set-Content -Encoding ascii "$evidence/captured.csv"
node motion-studio/native-validation/check.js compare "$evidence/captured.csv"
```

Observed `MATCH: 27 captured scans across 5 cases. This command does not authenticate the capture or verify native import.` Exit 0. First mismatch was none. The [captured CSV](../../motion-studio/native-validation/keyence/simulator-evidence/captured.csv) comes from the saved simulator readbacks.

| Revision evidence | SHA-256 |
|---|---|
| `capture.js` | `a95568b5ece189b981d98690a1cbde785497b884132e41efa5ecb44baf0e8117` |
| `fixtures.json` | `9d3b3f9935c739d3ee57d001295fc678fc7d3b9e9dd76aa3ceed12e294e424c6` |
| `check.js` | `2c02d413a086e4dac0007feadfb13f27ee9d6bebe0c4983dd1f2899abc2fe285` |
| `observed-words.json` | `a1004952face6dd2db5190fcfd81f55e622b6e4382504412f6791f4defb7ccd7` |
| `captured.csv` | `f808e89ba29bb5ae9ea4d5c2cbf8c20ee5068ef59d198957f333f0edef896234` |

This evidence covers the frozen synthetic cases and the named simulator profile. Hardware timing, actual device state, and machine restart policy remain outside this run.
