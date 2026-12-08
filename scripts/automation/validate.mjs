// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { validateContract, catalogContentHash, catalogEvidenceHash } from "./contracts.mjs";
import { readJsonFile } from "./io.mjs";
import {
  validateCanonicalCatalog, validateAudiences, canonicalContentHash, canonicalEvidenceHash,
} from "./canonical.mjs";
import { validateAudienceArtifact, validateAudienceGuides, prepareAudienceGuideTask } from "./audience-generation.mjs";
import { artifactHash } from "./contracts.mjs";

try {
  const [kind, filename, catalogFile, taskFile, ...extra] = process.argv.slice(2);
  if (!kind || !filename || extra.length || (kind === "guides") !== Boolean(catalogFile) ||
      (taskFile && kind !== "guides")) {
    throw new Error("Usage: node scripts/automation/validate.mjs KIND FILE [CATALOG_FOR_GUIDES [AUTHORIZED_V2_TASK]]");
  }
  const value = await readJsonFile(filename);
  const catalog = catalogFile ? await readJsonFile(catalogFile) : undefined;
  if (value.schemaVersion === 2) {
    if (kind === "catalog") validateCanonicalCatalog(value);
    else if (kind === "audiences") validateAudiences(value);
    else if (kind === "approval") validateAudienceArtifact(kind, value);
    else if (kind === "guides") {
      if (!taskFile) throw new Error("V2 guide validation requires the retained authorized task.");
      const task = await readJsonFile(taskFile);
      const current = prepareAudienceGuideTask(catalog, task.audienceRegistry, task.assessment, task.config);
      if (artifactHash(current) !== artifactHash(task)) throw new Error("Current authorized task binding mismatch.");
      validateAudienceGuides(catalog, value, task);
    } else throw new Error(`Unsupported v2 contract: ${kind}; use the assessment/generation evaluation command for contextual validation.`);
  } else {
    if (taskFile) throw new Error("V1 guide validation does not accept a v2 task.");
    validateContract(kind, value, { catalog });
  }
  const hashes = kind === "catalog" ? {
    catalogHash: value.schemaVersion === 2 ? canonicalContentHash(value) : catalogContentHash(value),
    evidenceHash: value.schemaVersion === 2 ? canonicalEvidenceHash(value) : catalogEvidenceHash(value),
  } : {};
  console.log(JSON.stringify({ kind, valid: true, ...hashes }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
