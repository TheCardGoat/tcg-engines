import { readFileSync } from "node:fs";
import type { AuditableBotTrace } from "../src/games/riftbound/trace-audit";
import { auditImmediateLoss } from "../src/games/riftbound/immediate-loss-audit";
const files = process.argv.slice(2);
if (!files.length) throw new Error("Provide native trace files");
for (const file of files) {
  const trace = JSON.parse(readFileSync(file, "utf8")) as AuditableBotTrace;
  const findings = [];
  let checked = 0,
    incomplete = 0,
    threats = 0;
  for (const [revision, entry] of trace.actions.entries()) {
    const report = auditImmediateLoss(trace.frames[revision].state, entry.action);
    checked += report.checked;
    if (!report.searchComplete) incomplete++;
    if (report.immediateThreat) threats++;
    if (report.invalid || report.candidateAvoidance)
      findings.push({ revision, selected: entry.action, ...report });
  }
  console.log(
    JSON.stringify(
      {
        file,
        coverage: "suggested-actions-only",
        findingsRequireReview: true,
        horizon: "one selected command; alternatives may cast and pass; one opponent reply",
        checked,
        incomplete,
        threats,
        findings,
      },
      null,
      2,
    ),
  );
  if (findings.length) process.exitCode = 1;
  else if (incomplete && process.exitCode !== 1) process.exitCode = 2;
}
