// Bounded one-action screen of native trace frames; does not certify full bot quality.
import { readFileSync } from "node:fs";
import type { AuditableBotTrace } from "../src/games/riftbound/trace-audit";
import { auditImmediateWin } from "../src/games/riftbound/immediate-win-audit";
const files = process.argv.slice(2);
if (!files.length) throw new Error("Provide native trace files");
for (const file of files) {
  const trace = JSON.parse(readFileSync(file, "utf8")) as AuditableBotTrace;
  const findings = [];
  let checked = 0,
    incomplete = 0;
  for (const [i, entry] of trace.actions.entries()) {
    const report = auditImmediateWin(trace.frames[i].state, entry.action);
    checked += report.checked;
    if (!report.searchComplete) incomplete++;
    if (report.invalid || report.missedWin)
      findings.push({ revision: i, selected: entry.action, ...report });
  }
  console.log(
    JSON.stringify(
      { file, coverage: "suggested-actions-only", checked, incomplete, findings },
      null,
      2,
    ),
  );
  if (findings.length) process.exitCode = 1;
  else if (incomplete && process.exitCode !== 1) process.exitCode = 2;
}
