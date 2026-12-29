# Bug Tracker

Format: `BUG-###` | Title | Severity (`P0`/`P1`/`P2`/`P3`) | Status | Fix / Regression test

| ID | Title | Severity | Status | Notes |
|---|---|---|---|---|
| BUG-001 | Local host missing JDK 11+ prevents local Firestore emulator run | P2 | Open (env) | Rules tests are written in `rules/tests/rules.test.ts` and run in CI with `actions/setup-java@v4` (Temurin 21). |
