// Copyright (c) Microsoft Corporation. Licensed under the MIT license.

import { prepareGuideTask, evaluateGuideProposal } from "./generation.mjs";
import { readJsonFile } from "./io.mjs";
import { prepareAudienceGuideTask, evaluateAudienceGuides } from "./audience-generation.mjs";

try {
  const [command, ...paths] = process.argv.slice(2);
  if (!((command === "prepare" && [2, 4].includes(paths.length)) || (command === "evaluate" && paths.length === 3))) {
    throw new Error("Usage: node scripts/automation/generate.mjs prepare CATALOG CONFIG [AUDIENCES ASSESSMENT] | evaluate CATALOG PROPOSAL EVALUATION");
  }
  const inputs = await Promise.all(paths.map(readJsonFile));
  let result;
  if (inputs[0].schemaVersion === 2) {
    if (command === "prepare") {
      if (paths.length !== 4) throw new Error("V2 preparation requires AUDIENCES and ASSESSMENT.");
      result = prepareAudienceGuideTask(inputs[0], inputs[2], inputs[3], inputs[1]);
    } else result = evaluateAudienceGuides(...inputs);
  } else {
    if (command === "prepare" && paths.length !== 2) throw new Error("V1 preparation accepts only CATALOG CONFIG.");
    result = command === "prepare" ? prepareGuideTask(...inputs) : evaluateGuideProposal(...inputs);
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
} catch (error) {
  // Diagnostics may include untrusted identifiers; bound and remove controls.
  process.stderr.write(`Guide generation failed: ${String(error.message).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 1000)}\n`);
  process.exitCode = 1;
}
