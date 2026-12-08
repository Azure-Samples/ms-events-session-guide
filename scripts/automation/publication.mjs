// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { createHash } from "node:crypto";
import { validateContract, artifactHash } from "./contracts.mjs";
import { evaluateGuideProposal, prepareGuideTask } from "./generation.mjs";
import { snapshotSession, validateGuide } from "../../assets/js/guides.js";
import { LEGACY_AUDIENCES, validateEvent } from "../../assets/js/event-context.js";
import { validateProvenance } from "../../assets/js/session-facts.js";
import { prepareAudienceEventBundle } from "./audience-publication.mjs";

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Prepare virtual public data only. The caller must retain authorizedTask outside
 * model-controlled artifacts; the JSON attestation is not authenticated review.
 */
export function prepareEventBundle({ catalog, proposal, evaluation, approval, authorizedTask }) {
  if (catalog?.schemaVersion === 2) {
    return prepareAudienceEventBundle({ catalog, proposal, evaluation, approval, authorizedTask });
  }
  const report = evaluateGuideProposal(catalog, proposal, evaluation);
  requireCondition(report.status === "readyForHumanReview", "Guide evaluation requires revision before preparation.");
  requireCondition(authorizedTask !== null && typeof authorizedTask === "object" &&
    !Array.isArray(authorizedTask), "A retained trusted authorizedTask is required.");
  requireCondition(artifactHash(authorizedTask) === report.taskHash,
    "Retained authorized taskHash binding mismatch.");
  requireCondition(artifactHash(prepareGuideTask(catalog, authorizedTask.config)) === report.taskHash,
    "Current full catalog/config no longer matches the authorized taskHash; renewed review is required.");
  validateContract("approval", approval);
  const eventId = catalog.event.id;
  const bindings = Object.fromEntries(
    ["catalogHash", "evidenceHash", "proposalHash", "evaluationHash", "taskHash"].map((key) => [key, report[key]]),
  );
  for (const [key, expected] of Object.entries({ eventId, ...bindings })) {
    requireCondition(approval[key] === expected, `Approval ${key} binding mismatch.`);
  }

  const codes = new Map(catalog.instances.map((instance) => [instance.sessionId, instance.code]));
  const guides = {
    audiences: LEGACY_AUDIENCES.map((audience) => ({ ...audience })),
    paths: proposal.guides.map((guide) => ({
      id: guide.id, audience: guide.segment, name: guide.name,
      label: guide.name, headline: guide.name, description: guide.outcome,
      fit: guide.fit, outcome: guide.outcome,
      steps: guide.steps.map((step) => ({
        code: codes.get(step.sessionId), stage: step.stage, why: step.why, takeaway: step.takeaway,
      })),
    })),
  };
  return preparePublicFiles({ catalog, guides, bindings });
}

/** Pure rendering only; callers must enforce the exact reviewed-input gates.
 * Files remain virtual, and no approval or publication permission is conferred.
 */
export function preparePublicFiles({ catalog, guides, bindings, metadata = {} }) {
  validateContract("catalog", catalog);
  const eventId = catalog.event.id;
  const { registrationUrl, ...eventMetadata } = catalog.event;
  validateProvenance(catalog.provenance);
  validateEvent({
    ...eventMetadata, ...(registrationUrl === null ? {} : { registrationUrl }),
    url: `/events/${eventId}/`, catalogVersion: "preview",
  });
  for (const instance of catalog.instances) {
    snapshotSession({ ...instance, start: instance.start ?? "", end: instance.end ?? "" });
  }
  for (const path of guides.paths) {
    validateGuide({
      version: 2, eventId, title: path.name, summary: path.description,
      steps: path.steps.map((step) => {
        const instance = catalog.instances.find((row) => row.code === step.code &&
          (step.occurrenceId === undefined || row.id === step.occurrenceId));
        requireCondition(instance, "Prepared guide references an unknown occurrence.");
        return {
          session: { ...instance, start: instance.start ?? "", end: instance.end ?? "" },
          note: `${step.why}\n\nTake this home: ${step.takeaway}`,
        };
      }),
    });
  }
  const { id, name, ...eventFields } = eventMetadata;
  const frontmatter = {
    title: name,
    build: { publishResources: false },
    params: {
      eventId: id, ...eventFields, ...metadata,
      ...(registrationUrl === null ? {} : { registrationUrl }),
      keywords: [], catalogFormat: "automation-v1",
    },
  };
  const files = [
    { path: `content/events/${eventId}/index.md`, content: json(frontmatter) },
    { path: `content/events/${eventId}/catalog.json`, content: json(catalog) },
    { path: `content/events/${eventId}/guides.json`, content: json(guides) },
  ].map((file) => ({
    ...file, sha256: createHash("sha256").update(file.content, "utf8").digest("hex"),
  }));
  return {
    schemaVersion: 1, eventId, files, bindings,
    limitations: "The approval JSON is only a local human-review attestation, not proof of actual human or GitHub review, reviewer identity, permission to publish, model processing, model qualification, factual truth, or editorial quality. This function does not approve, create a PR, write files, or deploy. Current-head verification and independently authorized publication review remain required; stale full snapshots require renewed review.",
  };
}
