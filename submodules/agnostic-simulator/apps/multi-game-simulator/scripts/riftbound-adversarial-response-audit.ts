import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { auditBotTrace, type AuditableBotTrace } from "../src/games/riftbound/trace-audit";
import { auditAdversarialResponses } from "../src/games/riftbound/adversarial-response-audit";
const [file, selection] = process.argv.slice(2);
if (!file || !selection)
  throw Error("Provide a completed trace and comma-separated zero-based revisions");
const bytes = readFileSync(file);
const trace: AuditableBotTrace = JSON.parse(bytes.toString());
const validation = auditBotTrace(trace);
if (validation.problems.length) throw Error(validation.problems.join("; "));
const revisions = selection.split(",").map((value) => {
  if (!/^\d+$/.test(value)) throw Error("Invalid revision");
  return Number(value);
});
if (
  new Set(revisions).size !== revisions.length ||
  revisions.some((i) => !Number.isSafeInteger(i) || i >= trace.actions.length)
)
  throw Error("Duplicate or out-of-range revision");
const reports = revisions.map((revision) => ({
  revision,
  ...auditAdversarialResponses(trace.frames[revision].state, trace.actions[revision].action, {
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
      interpretation:
        "Adversarial quantification of suggested responses only; not exhaustive legal-action proof",
      reports,
    },
    null,
    2,
  ),
);
process.exitCode = reports.some((r) => r.requiresReview)
  ? 1
  : reports.some((r) => r.assessment === "unknown")
    ? 2
    : 0;
