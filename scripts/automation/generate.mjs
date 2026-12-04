// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { prepareGuideTask, evaluateGuideProposal } from "./generation.mjs";
import { readJsonFile } from "./io.mjs";

try {
  const [command, ...paths] = process.argv.slice(2);
  if (!((command === "prepare" && paths.length === 2) || (command === "evaluate" && paths.length === 3))) {
    throw new Error("Usage: node scripts/automation/generate.mjs prepare CATALOG CONFIG | evaluate CATALOG PROPOSAL EVALUATION");
  }
  const inputs = await Promise.all(paths.map(readJsonFile));
  const result = command === "prepare" ? prepareGuideTask(...inputs) : evaluateGuideProposal(...inputs);
  process.stdout.write(`${JSON.stringify(result)}\n`);
} catch (error) {
  // Diagnostics may include untrusted identifiers; bound and remove controls.
  process.stderr.write(`Guide generation failed: ${String(error.message).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 1000)}\n`);
  process.exitCode = 1;
}
