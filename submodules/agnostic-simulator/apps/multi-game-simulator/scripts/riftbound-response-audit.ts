import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { auditBotTrace, type AuditableBotTrace } from "../src/games/riftbound/trace-audit";
import { auditResponsePaths } from "../src/games/riftbound/response-audit";

const [file, selection] = process.argv.slice(2);
if (!file)
  throw new Error("Provide a completed trace and optional comma-separated zero-based revisions");
const bytes = readFileSync(file);
const trace: AuditableBotTrace = JSON.parse(bytes.toString());
const validation = auditBotTrace(trace);
if (validation.problems.length)
  throw new Error(`Trace validation failed: ${validation.problems.join("; ")}`);
const revisions =
  selection === undefined
    ? trace.actions.map((_, index) => index)
    : selection.split(",").map((value) => {
        if (!/^\d+$/.test(value)) throw new Error("Revisions must be nonnegative integers");
        return Number(value);
      });
if (
  new Set(revisions).size !== revisions.length ||
  revisions.some((revision) => !Number.isSafeInteger(revision) || revision >= trace.actions.length)
)
  throw new Error("Duplicate or out-of-range revision");
const reports = revisions.map((revision) => ({
  revision,
  selected: trace.actions[revision],
  ...auditResponsePaths(trace.frames[revision].state, trace.actions[revision].action, {
    selectedPlayer: trace.actions[revision].player,
  }),
}));
console.log(
  JSON.stringify(
    {
      file,
      traceSha256: createHash("sha256").update(bytes).digest("hex"),
      nativeAndPresentationReplay: "passed",
      coverage: "suggested-actions-only",
      interpretation: "possible winning paths, not forced losses or confirmed bot defects",
      commandsAfterSelected: 4,
      probesPerPositionIncludingSelected: 1024,
      checked: reports.reduce((sum, report) => sum + report.checked, 0),
      witnesses: reports.filter((report) => report.stop === "witness-found").length,
      incomplete: reports.filter((report) => !report.searchComplete).length,
      reports,
    },
    null,
    2,
  ),
);
process.exitCode = reports.some((report) => report.stop === "witness-found")
  ? 1
  : reports.some((report) => !report.searchComplete)
    ? 2
    : 0;
