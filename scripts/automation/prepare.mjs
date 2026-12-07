// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { prepareEventBundle } from "./publication.mjs";
import { readJsonFile } from "./io.mjs";

try {
  const paths = process.argv.slice(2);
  if (paths.length !== 5) {
    throw new Error("Usage: node scripts/automation/prepare.mjs CATALOG PROPOSAL EVALUATION APPROVAL AUTHORIZED_TASK");
  }
  const [catalog, proposal, evaluation, approval, authorizedTask] = await Promise.all(paths.map(readJsonFile));
  process.stdout.write(`${JSON.stringify(prepareEventBundle({ catalog, proposal, evaluation, approval, authorizedTask }))}\n`);
} catch (error) {
  process.stderr.write(`Event preparation failed: ${String(error.message).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 1000)}\n`);
  process.exitCode = 1;
}
