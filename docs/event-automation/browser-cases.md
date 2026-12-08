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

### E2E-093 [P0] Audience navigation and event-local agendas

Given the ordinary multi-event fixture site and a fixed upcoming reference clock,
when a visitor navigates from the homepage through Startups to an event, then only
that audience's curated paths appear. An explicit real-fixture repeat choice is
preserved in the saved agenda and actual path-calendar download, parsed against
independent oracle facts. Opening the neutral event preserves that same agenda;
legacy event-local audiences remain available there. This is a smoke journey, not
a new source/model run.

Homepage audience cards show the matching event count or "No upcoming events"
before navigation. The landing introduction uses visitor-facing copy without
build timestamps or JavaScript/review-process explanations.

### E2E-094 [P1] Open-page aging and archive access

Given a repository-prefix audience listing with a recommended occurrence about
to end, when its exact end passes, then the active card disappears and the empty
state appears without a deploy. A resumed page re-evaluates its clock. Ended
audience/event URLs remain accessible with an ended notice and existing guide
functionality. Build/browser boundary permutations belong in Node/Hugo cases.
The same boundary/resume checks apply to homepage audience-card availability.
