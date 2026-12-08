# MS Events Session Guide

Find Microsoft events, explore curated session paths, and build a personal guide with calendar downloads and shareable links.

[Open the MS Events Session Guide](https://azure-samples.github.io/ms-events-session-guide/).

Predefined guides are curated and published by internal Microsoft teams.

## Features

- Search events and session catalogs.
- Browse by event or audience, initially Startups and Digital natives.
- Open each event's official registration site when a registration link is configured.
- Follow audience-specific paths or build your own guide.
- Save event-specific agendas, spot conflicts, and download calendar events.
- Share a snapshot of your guide, including session order and notes.

Paths are learning sequences, not conflict-free itineraries; saving a session does not reserve a seat. Share links are not encrypted, so do not include private information.

Audience pages show upcoming/current reviewed recommendations and age out expired
listings automatically in the browser. Past event guides and existing links stay
available. If no qualifying upcoming recommendations exist, the audience page
shows an empty state rather than expired suggestions.

## Run locally

Requires **Hugo 0.159.1 or later** and **Node.js 22+**.

```sh
npm ci
make dev
```

Open **http://localhost:1313/**. Use `make help` for the local interface,
`make build` to generate the site and `make test` for code regressions.
Requires Make and Bash; `bash helpers.sh COMMAND` is the equivalent direct interface.
Use `make preview-serve` to build and serve the synthetic enriched
event on port 1315; it prints the event URL and does not change production content.

## Testing

Use the fast PR gate for routine changes:

```sh
npx playwright install chromium
make check
```

See the [canonical command catalog](docs/runbook.md#command-catalog) for exact
commands, working directories, prerequisites, coverage and historical evidence.
The fast gate combines code/Hugo regressions with 15 critical Chromium journeys;
the full tier covers desktop/mobile Chromium, Firefox and WebKit.
`make verify` runs the fast gate, full browser matrix and static build sequentially,
stopping at the first failure.

For the full matrix, first run `npx playwright install chromium firefox webkit`.
GitHub Actions runs code regressions plus smoke on PRs and main pushes. The full
workflow runs automatically on PRs and remains manually dispatchable before release.
PRs show a named code/smoke/build check and five `Browser E2E` checks; results come
directly from the PR workflows, not manually posted statuses. There is no recurring schedule.
The full workflow isolates the five browser projects on separate runners with
two workers each, retaining a separate report artifact for each project.
Functional journeys use reduced motion to avoid scrolling-animation races;
responsive presentation checks retain normal motion.

The runner builds isolated, telemetry-free fixtures and owns `127.0.0.1:1414`;
leave that port free and run browser tiers sequentially. Smoke builds the
two-event baseline and one enriched publication site; the full tier also builds
repository-prefix, extended, real-content, long-prefix and updated-publication
sites. Neither changes your running preview or browser profile.
`npm run test:e2e:smoke:report` opens smoke results; `npm run test:e2e:report` opens
full results. Smoke uses `test-results/e2e-smoke*`, so it does not overwrite the
full run's reports, downloads, traces, or build/coverage evidence.
See [the coverage specification](tests/e2e/e2e-tests.md) for implemented scope and
calendar-client prerequisites; browser download checks are not calendar imports.

## Event discovery and preparation

Discovery supports session recommendations within one event; this is not a new
upcoming-events directory. Single-session events are excluded by default, and a
series/list of unrelated events is not a session catalog.
`make sources` shows researched Microsoft sources, publisher context and blockers.
Domain eligibility alone is not organizer endorsement or live adapter readiness.

`make discover` runs the independent discovery command. The source registry is
currently empty, so this is a no-op, not live research. `make ingest`,
`make map-catalog`, `make assess-task`, `make assess-validate`, `make guide-task`,
`make guide-evaluate` and `make prepare` expose separate stages with explicit
inputs. Mapping supports a documented offline raw fixture format, not a universal
live scraper; task preparation does not invoke AI. Canonical v2 validates required,
nullable and optional fields and supports one or more reviewed audience guides;
location and language metadata are nice to have, not publication gates.
See the [local examples and pipeline boundaries](docs/runbook.md#automation-stages).
Scheduled source/agent/PR orchestration is still P7 work; no target creates,
approves or merges a PR.

The hosted app collects usage telemetry automatically; [run locally](#run-locally) without telemetry. See [PRIVACY](PRIVACY).

## Maintainer reference

See [Project design and event authoring](docs/design.md) for the expected project structure, adding events, and deployment configuration.
Start development from the [documentation index](docs/README.md) and
[engineering contract](docs/engineering-principles.md); the existing specs/ADRs
remain authoritative.

UI changes must follow the [UI component contract](docs/design.md#ui-component-contract):
reuse shared primitives before adding component-specific styling.
