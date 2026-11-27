# Logix Echo capture evidence

**Blocked on 2026-11-26 IST.** The [Windows host inventory](rockwell-ide.md#reproduce-the-inventory) found zero matching Echo entries in the locations searched. Echo build, entitlement, and compatibility with an exact Logix controller profile remain unverified. Capture also requires an IDE-verified native routine and independently observed invocation counts.

The run produced zero measured rows. No Echo routine invocations were observed, and no capture CSV or vendor comparison result was produced. The offline harness tests used a test driver.

The first mismatch is unavailable because no measured rows could be compared. No native candidate revision exists. Source fingerprints for the fixture, harness and comparator are in the [offline report](rockwell-offline.md#source-fingerprint).

## Optional Echo evaluation route

Rockwell India advertises a [30-day FactoryTalk Logix Echo trial](https://www.rockwellautomation.com/en-in/products/software/factorytalk/designsuite/logix-echo.html). It is for Echo; Rockwell [requires a feature-compatible Studio 5000 Logix Designer version](https://www.rockwellautomation.com/en-in/company/news/blogs/factorytalk-logix-echo-30.html). Do not assume that applying for Echo also gives access to Logix Designer.

First confirm a licensed Windows engineering seat and the exact standalone Motion Studio controller profile. Use the [synthetic baseline checklist](../../motion-studio/native-validation/ROCKWELL-BASELINE.md) to obtain the blank routine export and verify the native candidate in the IDE. Check the Echo build and firmware-kit compatibility for that profile before starting the trial window. The public offer lists the CompactLogix 5380 family, not a selected or verified project profile. No trial was requested, no entitlement was verified, and the native gate remains blocked.

## Commands pending a measured capture

After collecting and retaining a raw, independently instrumented capture with the [licensed-workstation handoff](../../motion-studio/native-validation/rockwell/README.md), run these commands from the repository root. `expected.csv` is a reference for the CSV shape and expected observations. Supply the independently captured rows in `captured.csv`.

```powershell
node motion-studio/native-validation/check.js reference | Set-Content -Encoding ascii expected.csv
node motion-studio/native-validation/check.js compare captured.csv
```

Record the exact IDE, Echo and controller profile, hashes of the native candidate and fixture, initialization and invocation-count observations, and the comparator output. The acceptance target is 27 matching scan rows across five cases.
