# AI execution feasibility and limits

Assessment date: 2026-12-04. This is a feasibility record, not model approval.
No inference requests, paid usage, policy changes, or permission escalation were
performed. A contributor-run skill and offline preparation/evaluation have since
been implemented on this branch; no scheduler or paid inference is enabled.
The maintainer clarified the intended service is GitHub Copilot, not the retired
GitHub Models product. Exact OpenAI/Anthropic model selection remains deferred.

## GitHub Models: unavailable

The maintainer preferred GitHub Models, with a high-quality OpenAI or Anthropic
model to be qualified later. Official GitHub documentation now states that
GitHub Models was fully retired on July 30, 2026, including playground, catalog,
inference API and BYOK, for all customers. Therefore there are no currently
usable GitHub Models models/quotas for this design. Historical free-tier tables
are not implementation inputs. GitHub Models was separate from GitHub Copilot.

## Organization access: not established

### Repository readiness inspection

Read-only inspection on 2026-12-04 of Azure-Samples/ms-events-session-guide:

| Prerequisite | Observed result |
| --- | --- |
| Repository availability | Public, not archived/disabled; default branch main |
| Current credential's repository role | Repository admin confirmed after user-arranged temporary elevation; previously maintain/write |
| Actions execution | Existing build/deploy and full browser workflows active, with successful push/PR runs |
| Existing default-branch schedules | None in the two checked-in workflows; only push/PR/manual triggers |
| Existing Copilot workflow permission | Neither checked-in workflow grants copilot-requests: write; no Copilot inference workflow exists yet |
| Actions enablement/allowed-actions policy details | After elevation: enabled=true, allowed_actions=all, sha_pinning_required=false. Continue SHA pinning our actions regardless |
| Default token permissions and permission to create/approve PRs | After elevation: default_workflow_permissions=read; can_approve_pull_request_reviews=false. GITHUB_TOKEN creation/approval of PRs is disabled by the combined repository setting |
| Effective main protection | Branch protected=false; repository ruleset list and effective rules for main both empty; protection endpoint 404 |
| Effective organization Copilot model policy | GET /orgs/Azure-Samples/copilot/model-policies returned 403; allowlist unknown |
| Organization-billed CLI policy, budget and available AI credits | Not established; requires authorized owner/billing confirmation |
| Live GITHUB_TOKEN Copilot smoke run | Not executed; no inference workflow or approved model/spend envelope yet |

This is not a ready-to-enable-scheduling verdict. To close the gates, an authorized
owner must confirm CLI organization-billing policy, permitted models and enforced
spend controls; approve a PR-creation path (enable the combined setting for the
scoped writer or use an approved separate App identity); configure
main to require reviewed PRs and current-head native checks with stale approval
handling; then approve a tightly bounded model smoke run through the supported
Actions identity. Do not equate adding workflow YAML with proven model access.
No settings, secrets, workflow runs, permissions or protections were changed.
Read-default workflow permissions are a good baseline: grant only the required
job-level permissions, rather than broadening repository defaults. The combined
create/approve setting would not authorize our bot to approve or merge its PRs.
Organization model-policy read still returned 403 after repository elevation;
repository admin is not organization policy admin.

The repository is Azure-Samples/ms-events-session-guide, not under the microsoft
organization. Enterprise ownership/policy inheritance must not be inferred from
the public organization name or Microsoft affiliation.

An authenticated read of the official Azure-Samples Copilot model-policy endpoint
returned HTTP 403 (organization-owner/admin permissions required). This does
not prove models are disabled or enabled. Do not request elevated permissions
automatically, inspect unrelated organizations, or use undocumented endpoints.
An authorized owner can supply a policy export or confirm the effective model
allowlist, including inherited enterprise restrictions.

The public Copilot catalog includes OpenAI and Anthropic options, for example
GPT-6.1 Sol and Claude Sonnet 5.5 on the assessment date. This is product support,
not evidence that any particular organization, contributor, plan, or CLI session
can use those models. Keep model selection configurable and qualify quality
against GUIDE-005; do not hardcode a model from this dated catalog.

## Limits that actually apply

| Execution surface | Limits and readiness evidence |
| --- | --- |
| GitHub Models inference | Retired; cannot use historical rate/context limits or models:read workflow permission to restore it |
| Contributor's approved Copilot client | Contributor/organization plan, effective model policy, AI-credit allowance/additional-usage policy, dynamic service throttling, client context/output and tool limits; not a shared repository inference allowance |
| Copilot CLI in Actions with GITHUB_TOKEN | Metered directly to the repository organization when its billing policy is enabled; no individual attribution or user-budget protection; requires copilot-requests: write |
| Alternative approved model API | Provider/model context, input/output/token rate, concurrency and spend ceilings; approve deployment/credentials/data handling separately |
| GitHub Actions | Standard public Linux compute currently free; storage, API/source limits, policy and any AI service costs remain separate (see architecture) |

Current public Copilot usage documentation does not supply a universal numeric
requests/minute or daily token quota for this repository. Do not invent one or
equate a Copilot seat with unlimited unattended inference. Before automation,
confirm effective access and billing with the authorized owner, record client
usage/remaining allowance where supported, and set project-level maximum
catalog size, token/request/revision/run budgets. A client AI-credit limit can be
soft; the runner must stop scheduling new work at its own bound and must not
silently enable paid additional usage or switch accounts/models.

## Billing attribution: authentication, not schedule actor

GitHub explicitly supports recent Copilot CLI versions in Actions using either
a PAT or the built-in GITHUB_TOKEN:

| How invoked/authenticated | AI usage attribution |
| --- | --- |
| Contributor's signed-in CLI, including an external scheduler using that identity | Contributor's effective Copilot entitlement and the organization/personal account funding it |
| Actions using a contributor PAT | PAT owner's Copilot seat entitlements, regardless of workflow trigger actor |
| Actions using GITHUB_TOKEN in this organization-owned repository | Directly to Azure-Samples as repository organization, subject to effective enterprise billing/cost-center setup; no individual user attribution |
| Actions using GITHUB_TOKEN in a personally owned fork | Fork owner's Copilot seat |

For organization-owned Actions, an owner must enable/confirm **Allow use of
Copilot CLI billed to the organization** and the workflow must grant
copilot-requests: write. GitHub says this policy is separate from licensing:
licensing can reside in a different organization. Its actual setting here is
unverified; do not test it by making unapproved inference calls.

User-level budgets do not apply to direct organization-billed CLI requests.
GitHub recommends cost centers covering the relevant organizations plus billing
usage monitoring. Do not promise a per-repository or per-workflow hard billing
limit from a contributor's allowance. Add local workload limits and an
administrator-approved enforced billing control before enabling schedules.

As documented on 2026-12-04, each Business license contributes 1,900 AI credits
and each Enterprise license 3,900 per month to the shared organization/enterprise
pool, not a fixed personal bucket. Copilot access without those plans has no
included pool. One credit is USD 0.01; model-specific input/output/cached tokens
determine consumption. Included pools reset at 00:00 UTC on the first of each
month. Effective user budgets may allow less or more than one license's pool
contribution; exact contributor budget, remaining pool, and paid-usage policy
here are not known. Dynamic rate limits remain in addition to budget limits.

This makes scheduled AI generation on Actions technically viable with Copilot,
not only a manual fallback. Prefer supported organization-billed authentication
over a long-lived contributor PAT, after owner policy/budget approval. Qualify
GitHub Agentic Workflows guardrails before choosing direct CLI invocation.
Actions compute/storage accounting remains separate from Copilot AI consumption.

## Contributor-run guide-generation skill

The repository skill is .github/skills/generate-event-guides/SKILL.md, with
offline preparation/evaluation commands documented in capabilities.md. It is an alternative execution
adapter for the existing Generate segment guides capability, not a new
discovery/crawler/publication module.

1. A contributor explicitly selects an approved client/model and a validated
   event snapshot. Discovery and ingestion remain separate deterministic commands.
2. The skill reads the functional spec, segment rubrics, bounded catalog chunks,
   and versioned generation/evaluation instructions.
3. AI proposes both guides, records full-pool coverage and evidence, and performs
   critique/revision within a configured limit.
4. Deterministic tooling validates structure, references, factual bindings and
   report completeness, emitting proposals and scorecards into a staging area.
5. A human reviews the guide proposals and the separate publication PR. The
   generating agent cannot approve its own output or merge.

The skill is instructions/resources, not a hosted API, scheduler, sandbox,
credential, or entitlement. Run generation without repository-write credentials
or unrelated secrets and with actual runtime/tool restrictions. Skill text and
allowed-tools frontmatter alone cannot enforce that boundary: existing client
permissions can grant broader access. The privileged writer must be a separate
step and reject executable paths/untrusted artifacts.

Manual use by any authorized contributor is the initial target. A later
Scout/Autopilot/general scheduler integration must first document and exercise
its supported invocation/authentication, permission isolation, usage accounting,
timeouts, retry/checkpoint behavior and audit output. Those external integrations
are unverified, not promised capabilities. Local schedules also depend on an
available authenticated runner/machine; Actions does not magically inherit the
contributor's interactive login or subscription permissions.
For Actions the supported organization-billed GITHUB_TOKEN path above is the
preferred scheduled extension; manual skill and scheduled execution share the
same proposal contracts and independent publication checks.

Actions can continue discovery/refresh and leave a durable generation-needed
proposal when AI execution is not available. No skill completion or provider
outage may bypass stale-approval invalidation or publish a partial event bundle.
Do not extract/reuse private client tokens or call undocumented Copilot inference
endpoints to turn a seat into a model API.

## Sources

- [GitHub Models retirement](https://docs.github.com/en/github-models)
- [Copilot supported models](https://docs.github.com/en/copilot/reference/ai-models/supported-models)
- [Organization model policy API](https://docs.github.com/en/enterprise-cloud@latest/rest/copilot/copilot-model-policy-management?apiVersion=2026-03-10)
- [Copilot usage limits](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/usage-limits)
- [Copilot CLI skills](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills)
- [Copilot CLI in Actions: attribution and controls](https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/copilot-cli-in-github-actions)
- [Actions setup and policy](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli-in-actions)
- [Organization/enterprise AI credits](https://docs.github.com/en/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing)
