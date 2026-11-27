# Logix Echo capture evidence

**Blocked on 2026-11-26 IST.** The [Windows host inventory](rockwell-ide.md#reproduce-the-inventory) found zero matching Echo entries in the locations searched. Echo build, entitlement, and compatibility with an exact Logix controller profile remain unverified. Capture also requires an IDE-verified native routine and independently observed invocation counts.

The run produced zero measured rows. No Echo routine invocations were observed, and no capture CSV or vendor comparison result was produced. The offline harness tests used a test driver.

The first mismatch is unavailable because no measured rows could be compared. No native candidate revision exists. Source fingerprints for the fixture, harness and comparator are in the [offline report](rockwell-offline.md#source-fingerprint).

## Optional Echo evaluation route

Rockwell India advertises a [30-day FactoryTalk Logix Echo trial](https://www.rockwellautomation.com/en-in/products/software/factorytalk/designsuite/logix-echo.html). It is for Echo; Rockwell [requires a feature-compatible Studio 5000 Logix Designer version](https://www.rockwellautomation.com/en-in/company/news/blogs/factorytalk-logix-echo-30.html). Do not assume that applying for Echo also gives access to Logix Designer.

First confirm a licensed Windows engineering seat and the exact standalone Motion Studio controller profile. Use the [synthetic baseline checklist](../../motion-studio/native-validation/ROCKWELL-BASELINE.md) to obtain the blank routine export and verify the native candidate in the IDE. Check the Echo build and firmware-kit compatibility for that profile before starting the trial window. The public offer lists the CompactLogix 5380 family, not a selected or verified project profile. No trial was requested, no entitlement was verified, and the native gate remains blocked.

## Fallback if no licensed seat is available

Ask the existing Rockwell supplier or applications contact for the synthetic baseline first. If they cannot help, Rockwell India lists a [Digital Transformation Experience Center in Gurugram](https://www.rockwellautomation.com/en-in/capabilities/digital-transformation/digital-transformation-experience-center.html) and separately describes a [Gurugram demonstration facility for customer validation](https://www.rockwellautomation.com/en-in/company/news/press-releases/cisco-software.html). These are leads, not evidence that the center has the exact tools, licenses, or controller profile.

With approval to contact them, ask first whether a controls applications engineer can provide **one synthetic offline L5X routine remotely**, using the [baseline checklist](../../motion-studio/native-validation/ROCKWELL-BASELINE.md), and confirm the IDE build, controller catalog, firmware, tag scope, and permission to retain the original export. Rockwell's [Import/Export Reference Manual](https://literature.rockwellautomation.com/idc/groups/literature/documents/rm/1756-rm014_-en-p.pdf) illustrates routine structure but does not replace a real export for the selected profile. The baseline can inform the serializer; it does not prove that a generated candidate imports or runs.

Only after a candidate exists, consider a supervised native import, verify, re-export, and Echo capture. Confirm the matching software and emulated controller, capture access, permission to retain evidence, and any charges before booking. Neither step requires a machine project, customer data, or physical I/O. No vendor contact, lab session, or file transfer has occurred.

## Commands pending a measured capture

After collecting and retaining a raw, independently instrumented capture with the [licensed-workstation handoff](../../motion-studio/native-validation/rockwell/README.md), run these commands from the repository root. `expected.csv` is a reference for the CSV shape and expected observations. Supply the independently captured rows in `captured.csv`.

```powershell
node motion-studio/native-validation/check.js reference | Set-Content -Encoding ascii expected.csv
node motion-studio/native-validation/check.js compare captured.csv
```

Record the exact IDE, Echo and controller profile, hashes of the native candidate and fixture, initialization and invocation-count observations, and the comparator output. The acceptance target is 27 matching scan rows across five cases.
