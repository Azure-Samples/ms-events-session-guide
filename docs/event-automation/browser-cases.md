# Enriched publication browser cases

These extend tests/e2e/e2e-tests.md without changing its existing fixture contracts.
They use synthetic attested bundles compiled through actual Hugo templates;
the test server builds them once per run under /automation-original/ and, for
the full tier, /automation-updated/, with no external requests. Fixture
attestations are not real human approval or model qualification.

### E2E-091 [P0] Reviewed enriched event evidence and calendar download

Given a prepared synthetic bundle with both segment guides, explicit positive/
negative attendance evidence, repeats, a canceled session and an unscheduled
session, when opened in a browser, then provenance and exact facts render safely,
source links remain HTTPS, and a real downloaded .ics retains exact UTC times,
direct session URL and a 15-minute DISPLAY alarm. Canceled attendance actions are
disabled and do not produce active calendar entries.

### E2E-092 [P1] Immutable enriched share after source changes

Given a shared enriched guide and a separately generated current catalog with
changed session URLs and livestream evidence, when an independent recipient
opens the old share, then its stored links/evidence remain unchanged and its real
calendar download uses the frozen facts, not the current catalog replacements.
