# ADR 0004: Bounded Actions discovery and refresh schedules

Status: proposed, 2026-12-04; do not enable until cadence and permissions approved.

Context: events are announced much less frequently than session facts change.
This public repository uses standard hosted Linux runners, but API/model costs,
storage, organizational policy, CI fan-out, and scheduling reliability remain.
Existing regression workflows are deliberately not scheduled.

Decision: weekly discovery, independent daily due-event refresh dispatcher,
weekly far-future/unreleased-catalog probes, daily refresh within 30 days through
event end, one post-event reconciliation. Manual catch-up always available.
AI regeneration is separately gated on semantic changes/opt-in and budget.
See architecture for exact proposed UTC cron times, timeouts, retention, and
runner-minute estimates including their exclusions.

Alternatives: every-five-minute polling wastes source/API capacity; weekly-only
session refresh is too stale near events; hosted cron violates the hosting
constraint. Running the full browser matrix on every poll adds needless fan-out.

Consequences: best-effort updates, not live synchronization. Fair bounded queues,
durable due-state, manual recovery, schedule-disable documentation, and measured
cost reports are required. Do not add keepalive commits or alter existing test
cadence. Native PR checks still run for real content proposals.
