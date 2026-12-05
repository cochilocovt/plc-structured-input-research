# Rockwell baseline export checklist

The first native input is **one small, known-good routine exported by Studio 5000 from a blank standard offline project**. An empty routine gives the envelope but not the branch or instruction encodings. Use new synthetic internal tags only; no physical I/O, machine project, safety task or controller connection. Record the exact Studio 5000 build, controller catalog and firmware, tag scope, routine export type and Echo build (if installed). Keep the original vendor export unchanged alongside its provenance and retain a separate re-export after offline import and verification.

## Include these forms in the same sample

| Need in the neutral compiler | Native form to include and verify |
|---|---|
| Boolean conditions | XIC/XIO in series, then two parallel paths feeding a single OTE |
| Numeric comparisons and assignments | EQ and GE guards; ordered MOVE and ADD, with internal signed DINTs (include a signed literal) |
| Unused output | A deliberate false rung feeding an OTE; verify the coil stays false even if the preceding fixture setup made its bit true |
| One transition per scan | A scratch BOOL cleared at entry, then guarded OTL for a taken transition; include OTL/OTU examples using only that scratch bit |
| Explicit edge history | A final rung sampling an input BOOL with a contact and OTE, after the output logic |
| Portable instruction spelling | Record the mnemonics and branch form **the editor actually exports** for that version; do not derive L5X syntax from the instruction names |

Keep numeric writes separate from Boolean ones: v38 [MOVE operand documentation](https://www.rockwellautomation.com/en-us/docs/studio-5000-logix-designer/38-01/contents-ditamap/instruction-set/move-logical-instructions/move--move-.html) does not list BOOL. Preserve explicit end-of-routine history; [ONS prescan](https://www.rockwellautomation.com/en-us/docs/studio-5000-logix-designer/38-01/contents-ditamap/instruction-set/bit-instructions1/one-shot--ons-1.html) sets its storage bit true, so substituting ONS can change the first sampled Start-high behavior. Distinguish controller prescan and initialization from the first counted fixture execution. Treat restart behavior as a separate test.

If using the Echo Download pane for an ACD, the [Echo guide](https://literature.rockwellautomation.com/idc/groups/literature/documents/gr/9310-gr001_-en-p.pdf#page=16) specifies Logix Designer on the same computer as Echo. Confirm licenses, matching versions, and a selected **emulated** controller before scheduling a run.

## Check the complimentary onCourse lab before paying for hosted IDE access

If a compatible seat or supplier export is unavailable, [Rockwell India lists the Studio 5000 Logix Designer Basic Lab](https://www.rockwellautomation.com/en-in/products/software/factorytalk/designsuite/studio-5000/studio-5000-logix-designer.html) under its complimentary virtual onCourse training. Ask the regional sales office or an existing authorized distributor whether the lab is available locally and can support this specific offline task. The lab listing does not establish which builds are offered or that custom work and file downloads are allowed.

Before scheduling, confirm (1) the exact IDE build and an agreed standard CompactLogix catalog and firmware revision, (2) permission to create a blank offline project, author the synthetic routine above and verify its import into a fresh same-profile project, and (3) permission and a supported way to download the untouched export and separate verified re-export for engineering retention. Confirm redistribution separately before committing any native file here. If the lab permits only its canned exercise or no file export, a single synthetic baseline from a compatible distributor seat is more useful than a generic demo. Keep Echo execution separate. No session, native export or test has been completed through onCourse.

## Hosted IDE fallback: FactoryTalk Twin Studio

If an existing compatible seat or supplier baseline is unavailable, check whether an entitled FactoryTalk Hub organization can launch **Studio 5000 Logix Designer Quick Access**. Rockwell documents a licensed hosted IDE in its [application list](https://www.rockwellautomation.com/en-in/docs/factorytalk-twin-studio/current/factorytalk-twin-studio-ditamap/applications.html), and the [Quick Access toolbar](https://www.rockwellautomation.com/en-us/docs/factorytalk-twin-studio/current/factorytalk-twin-studio-ditamap/getting-started/menus.html) documents downloading session files via My Files. The [published tier](https://www.rockwellautomation.com/en-in/docs/factorytalk-twin-studio/current/factorytalk-twin-studio-ditamap/tiers.html) lists three credits per hour, not a monetary quote.

Before launching, confirm current India provisioning, the exact IDE build and controller/project revision, entitlement or trial terms (including minimum credits and when metering stops), and permission to download and retain the synthetic L5X files. If available, perform the same offline export, import into a fresh same-profile project, verify and reopen editable ladder, and retain the untouched export and separate re-export with SHA-256 checksums. Download and check both files before ending the session. Use synthetic data only; confirm redistribution permission before putting native files in this public repository.

Treat **hosted Echo capture as a separate gate**. The application list describes 5580 emulation, and the [Twin Studio release notes](https://www.rockwellautomation.com/en-in/docs/factorytalk-twin-studio/current/factorytalk-twin-studio-ditamap/factorytalk-twin-studio-release-notes.html) list Echo 3.0; neither establishes the selected hosted 5380 catalog/firmware or access to a per-invocation capture method. If those are unavailable, stop at the offline IDE round-trip and leave runtime acceptance blocked. No hosted session or native test has been performed for this route.

## Structural reference while native access is pending

Rockwell's [pinned version-control fixtures](https://github.com/RockwellAutomation/ra-logix-designer-vcs-custom-tools/tree/923a9675a53637515c8a5088ff7eed41a9b3eb82/e2e_tests/fixtures) include a [minimal controller project](https://github.com/RockwellAutomation/ra-logix-designer-vcs-custom-tools/blob/923a9675a53637515c8a5088ff7eed41a9b3eb82/e2e_tests/fixtures/minimal.L5X) identified as Logix Designer 38.00 and ControlLogix 1756-L85E firmware revision 38.11. Use them as read-only references for the controller-level XML envelope, task/program associations and routine text. They are not a CompactLogix routine export, a target profile decision, or evidence that Motion Studio output imports.

The small paired dependency fixtures have identical content once the Dependencies token is removed. The [vendor's separate SDK-dependent round-trip test](https://github.com/RockwellAutomation/ra-logix-designer-vcs-custom-tools/blob/923a9675a53637515c8a5088ff7eed41a9b3eb82/e2e_tests/l5xgit/CommitRestore.roundtrip.Tests.ps1) checks actual retained content and notes that SDK re-export can add that token. Keep checksums for artifact identity, but judge preservation using the reviewed rung/instruction text and order, tags, task/program associations and referenced dependencies, not the token or raw byte equality. No vendor SDK test, native import, or Echo run was performed here.

## Evidence boundary

These are provisional mappings and a collection checklist, not an adapter, an L5X export, or evidence of native compatibility. After the baseline round-trip, use a separate blank project for the candidate and record import/verify, re-export, and exact fixture outcomes per the [native acceptance procedure](README.md). Reject unsupported operators and operand types instead of coercing them. Keep source graph, emitted candidate, official sample and captured trace separate.
