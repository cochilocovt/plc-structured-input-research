# Codex handoff · GPT-6.2 Sol

Open the public repository `cochilocovt/plc-structured-input-research` at current `main`. Use the [verification runbook](VERIFICATION.md) for the current gate results and keep synthetic or approved-for-publication evidence in this repository. Keep customer data and proprietary machine files out of GitHub.

## Copy into Codex

> In this repo, continue Motion Studio as a graph-first product for VEEMAP. Read `AGENTS.md` and `docs/CODEX-HANDOFF.md`. Take the first unverified release gate as the next task, run the documented checks, and update the evidence and decision record. Keep ST and ladder editable and do not connect to live equipment or touch AC12/AS12.

## Browser demo and source

- Use the [owner-private Motion Studio sequence editor](https://veemap-sequence-logic-studio.veemap-8215.chatgpt.site) to show graph authoring, replay and export. Verified deployed **Site v2**, Site source revision `bc8bdd4d35367eeeead796bfab9b5c8dc26deff9`. Do not substitute the similarly named motion-diagram editor; it is a separate Site.
- For development and current verification, use this repository at `main` and record the checked-out GitHub revision. The hosted demo is a snapshot, not a build of current `main`. Run repo-local tests before claiming a newer feature is available in the browser. An owner-private link is not a team share; use an authorized local checkout for an engineer who does not have Site access.

## Current state

- **KEYENCE:** KV STUDIO 12.41 / KV-8000 converted and reopened the synthetic fixture. All 27 simulator observations matched. The graph editor can export the KV list and device map. [KEYENCE workflow](../motion-studio/native-validation/keyence/README.md)
- **Rockwell:** Offline planning and interface checks passed. Native work resumes on a licensed Windows workstation with the authorized blank project export and instruction sample. [Baseline checklist](../motion-studio/native-validation/ROCKWELL-BASELINE.md) · [Workstation handoff](../motion-studio/native-validation/rockwell/README.md)

## Original product brief

> Take over Motion Studio as a product for VEEMAP controls engineers, not a one-off demo. The target workflow is **draw a motion graph → define explicit transitions → replay faults → get readable ST and editable native ladder → verify on the exact vendor profile**. Keep the UI graph-first. Work only in this repository, not AC12/AS12.
>
> Read `AGENTS.md`, `docs/README.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/VERIFICATION.md` and `motion-studio/native-validation/README.md`. Inspect the source and run the Node checks listed in the verification runbook before editing. Treat the frozen expectations as independent acceptance criteria; do not regenerate them to match code.
>
> First tackle the Rockwell native ladder gate. Identify whether a version-pinned Studio 5000 / compatible Echo setup and a blank native routine export are actually available. Do not assume any CPU, firmware, license or vendor support. With an authorized blank native export, implement a minimal adapter from the existing ordered neutral rungs and prove offline import, Studio 5000 verification, and a normalized native re-export. Then capture the five fixture cases in Echo, exactly one measured routine execution per vector, and run the independent comparator. Keep the adapter separate from the generator and label any output unverified until the corresponding gates really pass.
>
> If the IDE, emulator or trustworthy blank export is unavailable, record the missing prerequisite and continue independently: prepare the adapter contract, tag/profile mapping and rejection tests, and the capture harness interface. Use a documented handoff to a licensed Windows workstation. Do not present a manufactured L5X shape as natively tested or connect to a real controller.
>
> Keep separate reports for offline checks, IDE import/verify, and emulator capture. For each claim provide commands, revision, observed outputs and first mismatch if any. Add regression tests and update the decision record and verification runbook. Work through reversible blockers autonomously. Escalate only for a required external asset, ambiguous machine behavior, or actions that require approval.

## Priorities after the first native gate

| Priority | Done when |
|---|---|
| **Rockwell editable export** | Blank known-good component round-trips, generated candidate imports and verifies, normalized re-export preserves instructions/tags, all 27 observations match from an emulator capture. |
| **KEYENCE independently** | Exact KV STUDIO build and CPU are named; editable transfer is proven on a small native example; all frozen vectors captured and compared. Don't assume Rockwell L5X or general external text paste. |
| **VEEMAP usability and graph fit** | An authorized sanitized workbook/sequence is available. Preserve meaningful step and row IDs, identify behavior the spreadsheet omits, and compare authoring/review time plus needed clarifications. No workbook has been inspected for Motion Studio yet. |
| **Emulation maturity** | Add deterministic test cases for delays and jitter, conflicting/bouncing feedback, and restart policy. Separate commanded and actual virtual device state. Add independent tests and present counterexamples by step/scan. |
| **Expanded sequences** | Add reviewed semantics and schema changes for branches, station coordination and modes; ship only after unsupported cases are rejected and existing projects migrate. |


## Workbook fit check when an approved sample is available

Use one sanitized cycle before designing an importer. Keep the sheet, row and column identifiers. With a controls engineer, classify rows as command, feedback, desired state, measured state or annotation. Classify columns as event boundaries, elapsed time or sequence order. Record unresolved timing and transition rules instead of filling them in. A synthetic check is a device that stays extended after a command pulse ends: the held position must not become a continuously energized output in the graph.

Deliver one reviewed graph for the same cycle and a short list of workbook meanings it cannot represent. Compare authoring and review time and count the clarifications the same engineer needed. No VEEMAP workbook has been inspected for Motion Studio; do not claim compatibility before this check.

## Replay check: feedback on the entry scan

In the synthetic two-step regression, S01 holds one scan and S02 waits three scans for a fresh ClampOK edge. With ClampOK high only on scan 2, the CSV shows S01 → S02 and the input high; the old step was still in charge of transitions on that scan. Replay faults on scan 5 and explains that S02 first checked the input on scan 3. With only the pulse moved to scan 3 it completes on scan 3, with identical generated ST. Verify both in the actual browser and check the downloaded CSV's before/after fields before release.

During workbook mapping, have mechanical and controls reviewers distinguish “still in position” from “new acknowledgement.” A held level is not the current fresh-edge predicate; record the mismatch rather than silently choosing. In a later native Rockwell check, keep ClampOK high across entry from an earlier active step, then sample low and a fresh rise. Require the rise on the raw input, not a rising combined step-and-input contact. This supplements the frozen native baseline; no new vendor run is implied.

## Acceptance case for a future target-specific ST export

The current ST download is a review body, not a buildable vendor project. For an identifier check, make a one-step graph with a 100 ms scan, no sensors, a two-scan time wait, and all three outputs `To`, `Do`, and `Exit` on. From idle, pulse Start on the first scan. The graph, neutral ladder and local ST reader agree (all three outputs on for the first two scans, off on the third), and the body emits those assignment targets verbatim. CODESYS documents [identifier rules](https://content.helpme-codesys.com/en/CODESYS%20Development%20System/_cds_rules.html), [`TO` and `DO` in FOR](https://content.helpme-codesys.com/en/CODESYS%20Development%20System/_cds_st_instruction_for.html) and [`EXIT`](https://content.helpme-codesys.com/en/CODESYS%20Development%20System/_cds_st_instruction_exit.html). No CODESYS build was run.

If adding this target, pin the IDE and device profile, use a complete offline program with explicit declarations and startup, and run this case plus the five frozen cases with counted invocations. Handle reserved identifiers at the target boundary. Preserve existing saved graphs and emit a readable mapping for any renamed symbols; check case-insensitive collisions with each other and with internal names. Keep native compilation, simulator capture and local equivalence results separate. This does not change the Rockwell priority or the KEYENCE ladder evidence.

The current app uses synthetic Boolean signals and checked scan semantics. Neither private hosting nor local equivalence is evidence of real-machine readiness. Keep unknowns visible and never import proprietary production logic into the test suite.
