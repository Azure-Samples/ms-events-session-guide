# Implemented offline capabilities and preview

These are branch-local P2/P3/P4/P5/P6 capabilities. Qualified Microsoft source
adapters, live model qualification, authorized calendar-client imports, and
P7/P8 rollout are not complete. Nothing here authorizes a live fetch, paid
model call, automatic PR, merge, or deployment.

Canonical v2 mapping, audience assessment/generation and audience views are locally
implemented; final acceptance is pending. This page documents interfaces, not a
claim that the new integration tests, genuine model run or human review passed.
The application remains static: there is no application backend.

For the local interface, run `make help` or `bash helpers.sh help`.
[The runbook](../runbook.md#automation-stages) maps named Make inputs to the
independent commands below; JSON output and approval boundaries are unchanged.

## P2: independent discovery

`make sources` lists the offline qualification catalog and its blockers. Initial
domain eligibility is microsoft.com plus individually reviewed subdomains, not
proof of Microsoft event organization, access permission or a usable session
catalog. The product requires recommendations within one coherent multi-session
event, not a public feed of all upcoming webinars. Single-session events are
excluded by default; per-event screening still needs actual adapter/catalog work.
See [source feasibility](source-feasibility.md) for the eleven assessed sources.
Validate the input catalog with `make validate` and
`KIND=source-qualification FILE=automation/source-qualification.json`; the report from `make sources` adds
derived fields and is not itself that input contract.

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

### Canonical v2 offline mapping

```sh
npm run map:catalog -- RAW EVENT PROVENANCE [PREVIOUS]
# Equivalent positional wrapper:
bash helpers.sh map-catalog RAW EVENT PROVENANCE [PREVIOUS]
```

Uppercase names are input JSON paths; brackets denote optional arguments, not
literal shell syntax. `make map-catalog RAW=... EVENT=... PROVENANCE=...`
accepts optional `PREVIOUS=...`. `EVENT` is either a plain canonical event or an
exact `{event, eventGroup}` descriptor. The relationship must match
`event.eventGroupId`; group metadata does not manufacture local-stop facts.

This maps only the bounded offline `session-feed-v1` format, not arbitrary provider
JSON or a qualified live adapter. Its envelope is
`{format:"session-feed-v1", total, items}`; every row requires `sessionKey`,
`occurrenceKey`, `title`, `startsAt`, `endsAt`, `status` and `attendance`.
See `scripts/automation/canonical.mjs` for supported optional source-field names.
Unknown fields, inconsistent repeated-session metadata, malformed records and
incomplete totals fail rather than being dropped or truncated.

The result is `{schemaVersion:2, catalog, catalogHash, evidenceHash,
reconciliation}`. Extract the bare `catalog` for downstream commands. It separates
canonical `sessions` and `occurrences` and validates references, identities,
schedules and attendance. Optional `PREVIOUS` is a bare v1 or v2 catalog; v1 is
explicitly migrated for reconciliation. Missing old occurrences fail; absence is
not cancellation. There are no network/model calls or filesystem writes.

`make validate KIND=catalog FILE=...` dispatches by schema version and returns
catalog/evidence hashes. `make validate KIND=audiences FILE=data/audiences.json`
validates the extensible global audience registry. Exact schemas are in
`schemas/automation/v2/`, including `catalog.schema.json` and
`audiences.schema.json`. Unknown optional location/country/language metadata stays
unknown; absent or non-US/non-English metadata is not an admission gate. Unsupported
fields/formats are rejected, not silently coerced.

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

### V2 assessment, guide task and evaluation

```sh
npm run assess:audiences -- prepare CATALOG AUDIENCES CONFIG
npm run assess:audiences -- validate CATALOG AUDIENCES ASSESSMENT
npm run generate:guides -- prepare CATALOG CONFIG AUDIENCES ASSESSMENT
npm run generate:guides -- evaluate CATALOG PROPOSAL EVALUATION
```

These are offline JSON-file interfaces, not model invocation. The corresponding
Make targets are `assess-task`, `assess-validate`, `guide-task` and
`guide-evaluate`, with inputs named as above. V2 guide preparation requires both
`AUDIENCES` and `ASSESSMENT`; v1 retains its two-input preparation and old
two-segment proposal/evaluation contracts. There is no implicit field rename or
approval migration.

The new [assessment skill](../../.github/skills/assess-audience-fit/SKILL.md) and
extended [guide skill](../../.github/skills/generate-event-guides/SKILL.md) describe
bounded manual reasoning in an explicitly approved Copilot client/model with actual
tools disabled by the host. Source/model text is untrusted data. No shell, fetch,
network, publication or credentials are allowed during reasoning. Context/output/
usage/time/spend limits remain separately authorized; no fallback to sampling,
truncation or keyword-only assessment. Distinct assessment/generation/critique
responsibilities do not require extra model calls.

Preparation includes full session/occurrence evidence in lossless bounded chunks.
Every configured audience assesses every session as `strong`, `none` or
`insufficient-evidence`, with reasons and real session/source/catalog URLs.
Any strong fit yields `matched`; otherwise any insufficient evidence yields
`insufficient-evidence`; otherwise `no-fit`. Source audience labels are not matches.
Assessment validation checks structure, references, coverage and exact hash/config
bindings, not fit quality, factual truth, actual model coverage or approval.
Retain the exact authorized assessment and guide tasks and their host-computed
hashes separately from model output; self-consistent replacement inputs do not
prove authorization.

V2 proposals use `audienceId`, allow zero guides and multiple distinct guides per
event/audience, and select only strongly matched sessions. Steps carry `sessionId`,
nullable `occurrenceId`, `stage`, `why` and `takeaway`. `learning-sequence` is
provisional when schedules are unknown; `itinerary` requires exact scheduled,
noncanceled occurrences. Code checks references, cancellation, overlaps, attendance
windows and transition intervals; `live-online-only` requires an exact scheduled
occurrence with evidence-backed livestream availability.

V2 config extends existing model/prompt/rubric/chunk/revision limits with optional
`attendanceConstraints`, containing exactly `transitionMinutes` (integer 0–120),
`windowStart` and `windowEnd` (null or offset-bearing timestamps). Omission means
zero transition minutes and no time window, not known walking time, availability
or seats. Never invent constraints.

The three-file evaluation CLI is unchanged. Its v2 envelope embeds
`audienceRegistry`, `assessment` and `config`, with exact catalog/evidence/audience/
assessment/task/proposal bindings. Every guide has full-pool coverage and separate
critique/revision records, at most three revisions, and six scores: `grounding`,
`audienceFit`, `technicalSpecificity`, `coverage`, `redundancy`, `usefulness`.
All must be 2 with no unresolved findings for `readyForHumanReview`; otherwise
the status is `needsRevision`, or `noAudienceMatch` for zero guides. Zero guides
remain unpublished. These statuses are not editorial approval.

Use `make validate KIND=guides FILE=... CATALOG=... V2_TASK=...` for contextual
v2 proposal validation against the retained authorized guide task. V1 uses the
same command without `V2_TASK`; it rejects a v2 task argument. Assessment and
evaluation need their dedicated contextual commands, not generic validation.
Exact artifact schemas are `schemas/automation/v2/assessment.schema.json`,
`guides.schema.json`, `evaluation.schema.json` and `approval.schema.json`.

## P5: reviewed bundle preparation and synthetic preview

```sh
npm run prepare:event -- CATALOG PROPOSAL EVALUATION APPROVAL AUTHORIZED_TASK
npm run preview:automation
```

Preparation reads five JSON artifacts and emits a virtual bundle, not files,
commits or approvals. Keep the retained authorized task outside model-controlled
outputs. Preparation recomputes catalog/evidence/task/proposal/evaluation hashes,
requires both segment guides for v1 and matching local human-attestation bindings,
and rejects stale inputs or browser-incompatible fields. Even a time-only change
currently needs fresh bindings; automatic carry-forward is not implemented.
An attestation is not authenticated reviewer identity or permission to publish.

The three output files are the event's index.md front matter, catalog.json
snapshot and guides.json. New bundles explicitly use catalogFormat=automation-v1;
legacy Ignite/normalized catalogs and shared-link shapes retain their contracts.
Enriched bundles carry source retrieval/update metadata, official links,
cancellation and evidence-backed attendance facts into the page, browser model,
immutable shared snapshots and static API.

V2 retains the same five-input preparation CLI and trusted `AUTHORIZED_TASK`.
It requires a coherent multi-session event and at least one strongly matched
guide with passing evaluation and exact v2 local-attestation bindings, including
audience and assessment hashes. No-match proposals cannot prepare a public bundle.
Public files reuse the compatible automation-v1 browser catalog projection;
canonical v2 facts and approval bindings are not silently renamed or recycled.
A manually authored attestation is not authenticated human-review evidence.

The global registry is `data/audiences.json`. Local homepage event/audience
navigation, `/startups/`, `/digital-natives/` and `/<audience-slug>/<eventId>/`
views coexist with `/events/<eventId>/`. Recommended scheduled noncanceled
occurrences drive active-list aging at build time and in an open/resumed browser;
ended guides remain addressable and unknown schedules do not invent active
listings. These local v2 views/lifecycle changes await final acceptance evidence.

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
Calendar ICS is deterministic application output from selected canonical
occurrences, never model-written files. Import remains end-user controlled; no
registration, invitations or calendar-client writes are performed.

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
