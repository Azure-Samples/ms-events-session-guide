// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { readJsonFile } from "./io.mjs";
import { artifactHash } from "./contracts.mjs";
import { prepareAudienceAssessmentTask, validateAudienceAssessment } from "./audience-generation.mjs";

try {
  const [command, ...paths] = process.argv.slice(2);
  if (!["prepare", "validate"].includes(command) || paths.length !== 3) {
    throw new Error("Usage: node scripts/automation/assess.mjs prepare CATALOG AUDIENCES CONFIG | validate CATALOG AUDIENCES ASSESSMENT");
  }
  const [catalog, audiences, input] = await Promise.all(paths.map(readJsonFile));
  const result = command === "prepare" ? prepareAudienceAssessmentTask(catalog, audiences, input) :
    { valid: true, assessmentHash: artifactHash(validateAudienceAssessment(catalog, audiences, input)) };
  process.stdout.write(`${JSON.stringify(result)}\n`);
} catch (error) {
  process.stderr.write(`Audience assessment failed: ${String(error.message).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 1000)}\n`);
  process.exitCode = 1;
}
