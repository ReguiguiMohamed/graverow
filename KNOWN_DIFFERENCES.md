# Known differences

These are the cells where the app and Jackcess 4.0.8 disagree on the test files, and why the app's value is kept.

## KD1: Windows-1252 control characters

Windows maps these bytes to control characters while Jackcess replaces them with U+FFFD.

Evidence: `differences/charset-evidence.json`
Count: 20
Scope: ["jackcess-009","Table1","data"]
Scope: ["jackcess-009","Table14","data"]
Scope: ["jackcess-009","Table14_desc","data"]
Scope: ["jackcess-009","Table1_desc","data"]

## KD2: Windows code-page mappings in generated fixtures

The generated values match Windows code-page mappings while Jackcess replaces some characters with U+FFFD.

Evidence: `differences/charset-evidence.json`
Count: 24
Scope: ["matrix-1250","Text","Sample"]
Scope: ["matrix-1250","TextProbe","Sample"]
Scope: ["matrix-1251","Text","Sample"]
Scope: ["matrix-1251","TextProbe","Sample"]
Scope: ["matrix-1252","Text","Sample"]
Scope: ["matrix-1252","TextProbe","Sample"]
Scope: ["matrix-1253","Text","Sample"]
Scope: ["matrix-1253","TextProbe","Sample"]
Scope: ["matrix-1254","Text","Sample"]
Scope: ["matrix-1254","TextProbe","Sample"]
Scope: ["matrix-1255","Text","Sample"]
Scope: ["matrix-1255","TextProbe","Sample"]
Scope: ["matrix-1257","Text","Sample"]
Scope: ["matrix-1257","TextProbe","Sample"]
Scope: ["matrix-1258","Text","Sample"]
Scope: ["matrix-1258","TextProbe","Sample"]
Scope: ["matrix-874","Text","Sample"]
Scope: ["matrix-874","TextProbe","Sample"]
Scope: ["matrix-932","Text","Sample"]
Scope: ["matrix-932","TextProbe","Sample"]
Scope: ["matrix-949","Text","Sample"]
Scope: ["matrix-949","TextProbe","Sample"]
Scope: ["matrix-950","Text","Sample"]
Scope: ["matrix-950","TextProbe","Sample"]
