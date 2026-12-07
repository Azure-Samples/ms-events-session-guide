# Implemented offline capabilities and preview

These are branch-local P2/P3/P4/P5/P6 capabilities. Qualified Microsoft source
adapters, live model qualification, authorized calendar-client imports, and
P7/P8 rollout are not complete. Nothing here authorizes a live fetch, paid
model call, automatic PR, merge, or deployment.

## P2: independent discovery

```sh
npm run discover:events -- automation/discovery-sources.json automation/candidates.json
```

The checked-in registry is intentionally empty: no live source has been
qualified/approved. That command is a successful no-op, not proof of discovery
coverage. Add reviewed entries shaped as `{adapter:"jsonld-events", source:...}`
only after source qualification. Source uses the P1 schema and discovery
capability. An optional third positional file is an offline URL-to-response map;
`--at TIMESTAMP` at the end fixes the reference clock for reproducibility.

The JSON-LD adapter reads supported Event/BusinessEvent/EducationEvent/
ConferenceEvent nodes from document arrays or @graph. It does not interpret
arbitrary application configuration, enumerate catalogs, execute page scripts,
or claim support for Microsoft's general search catalog.
Source event identity must be a stable edition-specific @id or URL. Reused
identities spanning different years are blocked for manual edition mapping.

All proposals need review; keyword relevance is triage, not AI-recommended
session selection. Unknown event dates/zones stay null. Timestamp dates are
converted to the declared event zone; unknown zones use a conservative past-date
cutoff. Proven past events and irrelevant triage records are counted separately.
Source status is explicit (unknown/scheduled/canceled/postponed/rescheduled);
it is never a human review decision.

Previous input may be a candidate array or a version-1 discovery result with an
explicit candidates array. Malformed state fails, never defaults to empty.
Unchanged review decisions persist without retrieval-only churn; changed
accepted facts need renewed review, and rejected candidates stay rejected.
Conflicting sources fail as batches and retain prior candidate state instead of
last-source-wins. Source failures are reported with complete=false; stdout still
contains the retained candidate state, and CLI exit is 2. Invalid invocation/
state exits 1. Do not redirect output over an input state file.

## Shared public HTTP boundary

Live operations require approved source accessReview. The client uses fixed
HTTPS host/port allowlists, validates all DNS answers as public, pins those
answers into the TLS connection, revalidates redirects, checks robots rules,
and bounds request count/time/bytes. It serializes requests, defaults to a
one-second interval, rejects larger crawl-delay requirements rather than
ignoring them, and never retries access/rate denials automatically.

Encoded bodies are rejected rather than decompressed without a bound. No
cookies or authorization headers are sent. DNS/transport mocks exercise failures;
an actual source/TLS integration remains a live qualification gate. A reviewed
registry flag and robots permission are not blanket content-reuse permission.

## P3: independent ingestion

```sh
npm run ingest:catalog -- tests/fixtures/automation/ingestion/source.json \
  tests/fixtures/automation/ingestion/event.json \
  --offline tests/fixtures/automation/ingestion/responses.json
```

This runnable example uses synthetic fixtures, makes no requests, and marks its
result mode=offline. To compare updates, insert PREVIOUS_CATALOG before --offline.
The prior file must be a P1 catalog snapshot, not an ingestion result envelope.

The initial adapter is a strict normalized-v1 interchange, not an advertised
Ignite/Build scraping adapter. Each page has exactly:

```text
{schemaVersion:1, eventId, instances:[P1 enriched occurrences],
 total:integer, next:null|absolute HTTPS URL, sourceUpdatedAt:null|timestamp}
```

Require consistent explicit totals/update metadata, terminating next=null,
matching page hashes, valid provenance and full occurrence data. Reject cycles,
duplicate bodies/IDs, inconsistent mappings, truncation, invalid fields,
exhausted page budgets, empty first catalogs and missing old occurrences.
Absence is not cancellation; canceled rows must remain explicit.

Success returns `{schemaVersion, mode, catalog, snapshotHash, evidenceHash,
reconciliation, diff}`. Keep the report and its counts as evidence; extract
catalog if a downstream command expects the bare snapshot. Failure exits 1
with no replacement/success artifact. Neither library nor CLI writes files.

## P4: contributor Copilot skill and deterministic gates

```sh
npm run generate:guides -- prepare tests/fixtures/automation/catalog.v1.json \
  tests/fixtures/automation/generation/config.json
npm run generate:guides -- evaluate tests/fixtures/automation/catalog.v1.json \
  tests/fixtures/automation/generation/proposal.json \
  tests/fixtures/automation/generation/evaluation.json
```

These fixtures are manually authored tests, not actual model recommendations.
Preparation groups every occurrence/abstract under its session, produces bounded
lossless chunks, records complete coverage and exact configuration/content
bindings, and fails rather than truncate. Character bounds are not token limits.
Evaluation validates both segment ledgers, references, evidence URLs, exact
hash/config bindings, six score explanations, findings and bounded revision
records. Canceled-only and unverified live-online-only choices are rejected.

The [repository skill](../../.github/skills/generate-event-guides/SKILL.md) defines
the contributor procedure. Authorized host preparation/validation is separate
from no-tools model reasoning; instructions alone are not a sandbox.
Keep the authorized task hash outside model-controlled artifacts. A
readyForHumanReview result is not approval, source truth, proof of model
processing, model qualification, or permission to publish. No paid inference
client or unattended model command is implemented.

## P5: reviewed bundle preparation and synthetic preview

```sh
npm run prepare:event -- CATALOG PROPOSAL EVALUATION APPROVAL AUTHORIZED_TASK
npm run preview:automation
```

Preparation reads five JSON artifacts and emits a virtual bundle, not files,
commits or approvals. Keep the retained authorized task outside model-controlled
outputs. Preparation recomputes catalog/evidence/task/proposal/evaluation hashes,
requires both segment guides and matching local human-attestation bindings,
and rejects stale inputs or browser-incompatible fields. Even a time-only change
currently needs fresh bindings; automatic carry-forward is not implemented.
An attestation is not authenticated reviewer identity or permission to publish.

The three output files are the event's index.md front matter, catalog.json
snapshot and guides.json. New bundles explicitly use catalogFormat=automation-v1;
legacy Ignite/normalized catalogs and shared-link shapes retain their contracts.
Enriched bundles carry source retrieval/update metadata, official links,
cancellation and evidence-backed attendance facts into the page, browser model,
immutable shared snapshots and static API.

The preview command builds an isolated, telemetry-disabled synthetic site under
test-results/automation-preview-* without changing production content or starting
a server. Its JSON output contains publicDir, eventPath, exact synthetic bindings,
and a Hugo serve command on port 1315; the existing port-1313 preview is untouched.
Follow that printed command to browse before merging. Fixtures are authored test
data, not real AI recommendations or human approval.

The manual-only event-automation-preview.yml workflow builds and retains this
static preview for seven days, with read-only permissions and no inference or
deployment. Its dispatch entry must first exist on the default branch; remote
workflow execution has not been demonstrated from this unmerged branch.

Calendar downloads now include a direct official session URL, or a labeled
official-catalog fallback, and a 15-minute DISPLAY reminder. Canceled and
unscheduled occurrences are excluded; guide defaults prefer a noncanceled repeat.
Downloads/shared links remain immutable snapshots, not subscriptions; importing
again is not guaranteed to update existing appointments. Client settings may
override reminders. Actual Outlook/second-client imports remain unexecuted.

## P6: static HTTP preview of validated public catalogs

Build locally with the existing npm run build or use npm run dev; no merge or
GitHub Pages deployment is needed. The generated entry is /agents.md relative to
the app base. It links /api/v1/events.json, per-event guides, 100-session index
pages and SHA256-addressed session details. Agent consumers follow next until
null, filter locally and fetch detailUrl; no JavaScript or MCP server required.
Session codes and IDs remain case-sensitive and event-scoped.

Each compact index has a hard 1 MiB UTF-8 limit and fails the build if exceeded;
no truncation. Source data is text, never agent instructions. Root and
repository-prefix deployments use the same validated UI catalog facts.
Legacy verified attendance, cancellation state and direct official session URLs
remain unknown. Original delivery/viewing labels and the official catalog URL
are separate; build time never substitutes for source retrieval verification.
Enriched automation-v1 data supplies explicit attendance/status/link/evidence
and freshness values; generated-bundle integration covers root/prefix parity.

## Regression commands

Use the existing Node runner for focused per-capability suites and npm run
test:pr for the broad code/Hugo + critical browser gate. The API tests run real
local HTTP traversal at ephemeral ports, not browser JavaScript or port 1414.
See execution.md for observed outcomes and validation.md for unexecuted release
requirements. Keep new regression cases when fixing review findings.
