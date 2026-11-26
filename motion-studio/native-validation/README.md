# Native import acceptance kit

**Status: 27 offline observations verified, zero vendor captures.** The fixture is fictional and deliberately independent of the browser's simulated sensor feedback. A match checks imported logic only if the recording is independently captured in a version-pinned vendor emulator. It does not authorize machine use.

## Prepare on any computer

Requires Node 18 or newer. From this directory:

```sh
node check.js
node check.js reference > expected.csv
node check.js compare captured.csv
```

`fixtures.json` defines the test graph and expected results. The self-test verifies the expected values against the graph, neutral ladder, and the local interpreter of emitted ST, and checks that the comparator rejects wrong inputs, outputs, execution counts and missing/extra records. Copy the inner `graph` object as a JSON file to inspect the generated logic in Motion Studio. No native component file is included in this kit.

## First run: Studio 5000 and Logix Echo

Use the [Rockwell baseline export checklist](ROCKWELL-BASELINE.md) to collect the instruction and branch forms in one offline workstation session.

1. Use two blank, version-pinned projects for one compatible CPU profile. No physical I/O mapping, safety routines, or live controller. In one, create and export a known-good ladder routine using offline IDE tools. Record the CPU profile and IDE build. Re-import that exact export first as a baseline. Rockwell documents [L5X rung and routine import/export](https://www.rockwellautomation.com/en-us/docs/studio-5000-logix-designer/38-01/contents-ditamap/studio-5000-logix-designer/import-and-export.html).
2. In the second, import the candidate ladder component and verify/compile in Studio 5000. Save import warnings, tag mappings, and a fresh native re-export. Compare rung order, branch structure, instructions and operands, and tag types/scopes; do not use byte-for-byte XML equality to judge semantics.
3. Run in a compatible [Logix Echo emulator](https://literature.rockwellautomation.com/idc/groups/literature/documents/gr/9310-gr001_-en-p.pdf). Stage all four input tags together before execution. Use an independently observed counter that increments on **every** invocation of the routine under test, not the request number. Verify one execution per vector with a dry run before collecting evidence; an extra or missing execution can hide a timer or edge defect. Each case must start with `Step`, `Age`, all remembered bits, and the execution counter at zero. Sample inputs and outputs after each execution. The 100 ms field is a nominal setting; this acceptance contract is scan-based.
4. Capture in the exact header and row order produced by `reference`. Keep the filename `expected.csv` separate from `captured.csv`. Plain text CSV, one row per numbered scan, 0/1 bits, integer counters. Include the vendor/build identifiers, SHA of the graph and candidate, IDE verification log, re-export, capture and comparator result in the evidence record. A browser-generated CSV or comparison to itself is not evidence of vendor behavior.

## KEYENCE gate (separate)

Start with a tiny, known-good ladder sample in the exact KV STUDIO build and CPU profile. KEYENCE documents list-editor paste **between projects** and [warns about mixed device notation](https://www.keyence.com/support/user/controls/faq/answer.jsp?faq_id=91083). Do not assume arbitrary external text import, Rockwell interchange, or matching execution semantics. Confirm a supported editable handoff, then adapt only the tag mapping/capture harness and run the same frozen cases. Record unsupported operations explicitly rather than turning them into implicit passes.
