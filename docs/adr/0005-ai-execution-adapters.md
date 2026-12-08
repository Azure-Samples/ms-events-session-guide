# ADR 0005: AI execution adapters and contributor-run fallback

Status: proposed, 2026-12-04; GitHub Models unavailability verified.

Context: the maintainer clarified GitHub Copilot is intended, with a strong
OpenAI/Anthropic model selected later. GitHub Models is retired and separate.
Effective organization model policy was not readable with current permissions.
Current docs support organization-billed Actions Copilot via GITHUB_TOKEN and
copilot-requests: write, requiring owner policy/budget approval; user-level
budgets do not constrain that path. See the [assessment](../event-automation/ai-execution.md).

Decision proposed: keep guide input/output, quality criteria, evidence bindings,
and publication gates independent of the AI execution surface. First support a
contributor-run repository skill through an approved Copilot client; add a
supported organization-billed Actions execution adapter after policy/budget
qualification, without reimplementing guide semantics. Prefer GitHub Agentic
Workflows guardrails when qualifying the scheduled adapter.
Do not configure the retired service or assume Copilot credits are a repo quota.

Alternatives: a separate approved model API can also enable unattended generation
but needs approved funding/credentials. A contributor skill needs less hosted
integration but depends on contributor access and runner availability. Undocumented
token reuse/private inference APIs are not acceptable alternatives.

Consequences: Actions discovery and catalog refresh remain independently
automatable; AI generation can be a separately queued/manual capability. Quality
qualification, budget/usage guards, real tool isolation, exact input bindings and
human publication review remain mandatory for all adapters. Scheduler integration
requires explicit verification; no unattended-availability guarantee.
