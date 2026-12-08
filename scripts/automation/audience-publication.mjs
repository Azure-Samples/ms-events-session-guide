// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { artifactHash } from "./contracts.mjs";
import { toPublicCatalog } from "./canonical.mjs";
import {
  evaluateAudienceGuides, prepareAudienceGuideTask, validateAudienceArtifact,
} from "./audience-generation.mjs";
import { preparePublicFiles } from "./publication.mjs";

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

export function prepareAudienceEventBundle({ catalog, proposal, evaluation, approval, authorizedTask }) {
  const report = evaluateAudienceGuides(catalog, proposal, evaluation);
  requireCondition(report.status === "readyForHumanReview",
    "At least one strong audience guide with passing evaluation is required.");
  requireCondition(catalog.sessions.length >= 2, "Publication requires a coherent multi-session event.");
  requireCondition(authorizedTask && artifactHash(authorizedTask) === report.taskHash,
    "Retained authorized taskHash binding mismatch.");
  const current = prepareAudienceGuideTask(catalog, evaluation.audienceRegistry, evaluation.assessment, authorizedTask.config);
  requireCondition(artifactHash(current) === report.taskHash,
    "Current catalog/audiences/assessment/config no longer matches the authorized taskHash.");
  validateAudienceArtifact("approval", approval);
  const bindings = Object.fromEntries([
    "catalogHash", "evidenceHash", "audienceHash", "assessmentHash", "proposalHash", "evaluationHash", "taskHash",
  ].map((key) => [key, report[key]]));
  for (const [key, expected] of Object.entries({ eventId: catalog.event.id, ...bindings })) {
    requireCondition(approval[key] === expected, `Approval ${key} binding mismatch.`);
  }
  const publicCatalog = toPublicCatalog(catalog);
  const codes = new Map(publicCatalog.instances.map((row) => [row.sessionId, row.code]));
  const matched = new Set(proposal.guides.map((guide) => guide.audienceId));
  const guides = {
    audienceRegistry: structuredClone(evaluation.audienceRegistry),
    audiences: evaluation.audienceRegistry.audiences.filter((row) => matched.has(row.id))
      .map(({ id, label }) => ({ id, label })),
    paths: proposal.guides.map((guide) => ({
      id: guide.id, audience: guide.audienceId, name: guide.name,
      label: guide.name, headline: guide.name, description: guide.outcome,
      fit: guide.fit, outcome: guide.outcome,
      steps: guide.steps.map((step) => ({
        code: codes.get(step.sessionId), stage: step.stage, why: step.why, takeaway: step.takeaway,
        ...(step.occurrenceId === null ? {} : { occurrenceId: step.occurrenceId }),
      })),
    })),
  };
  const metadata = Object.fromEntries(
    ["countryCode", "city", "venue", "languages", "eventGroupId"]
      .filter((key) => catalog.event[key] !== undefined && catalog.event[key] !== null)
      .map((key) => [key, catalog.event[key]]),
  );
  if (catalog.eventGroup) metadata.eventGroupName = catalog.eventGroup.name;
  const result = preparePublicFiles({ catalog: publicCatalog, guides, bindings, metadata });
  return { ...result, schemaVersion: 2 };
}
