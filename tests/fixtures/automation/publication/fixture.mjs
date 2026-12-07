// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readFileSync } from "node:fs";
import { artifactHash } from "../../../../scripts/automation/contracts.mjs";
import { prepareGuideTask } from "../../../../scripts/automation/generation.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

// Manually authored P1/P4 examples and self-reported scores are test data,
// never evidence of model quality or actual human approval.
export function publicationFixture(change = () => {}) {
  const bundle = {
    catalog: read("../catalog.v1.json"),
    proposal: read("../generation/proposal.json"),
    evaluation: read("../generation/evaluation.json"),
    approval: read("./approval.json"),
  };
  change(bundle);
  return rebindPublicationFixture(bundle);
}

export function rebindPublicationFixture(bundle) {
  const { catalog, proposal, evaluation, approval } = bundle;
  bundle.authorizedTask = prepareGuideTask(catalog, evaluation.config);
  const task = bundle.authorizedTask;
  Object.assign(proposal, {
    eventId: catalog.event.id, catalogHash: task.catalogHash, evidenceHash: task.evidenceHash,
    rubricVersion: task.rubricVersion, promptVersion: task.promptVersion,
    model: structuredClone(task.model), coveredSessionIds: [...task.coveredSessionIds],
  });
  Object.assign(evaluation, {
    eventId: catalog.event.id, catalogHash: task.catalogHash, evidenceHash: task.evidenceHash,
    proposalHash: artifactHash(proposal), taskHash: artifactHash(task),
    rubricVersion: task.rubricVersion, promptVersion: task.promptVersion,
    model: structuredClone(task.model),
  });
  for (const segment of evaluation.segments) {
    segment.revisions.at(-1).proposalHash = evaluation.proposalHash;
  }
  Object.assign(approval, {
    eventId: catalog.event.id, catalogHash: task.catalogHash, evidenceHash: task.evidenceHash,
    proposalHash: artifactHash(proposal), evaluationHash: artifactHash(evaluation),
    taskHash: artifactHash(task),
  });
  return bundle;
}
