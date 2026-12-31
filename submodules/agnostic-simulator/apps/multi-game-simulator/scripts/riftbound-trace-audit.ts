// From this package: bun scripts/riftbound-trace-audit.ts TRACE.json [...TRACE.json]
import { readFileSync } from "node:fs";
import { auditBotTrace, type AuditableBotTrace } from "../src/games/riftbound/trace-audit";
const files = process.argv.slice(2);
if (!files.length) throw new Error("Provide at least one completed browser trace JSON file.");
for (const file of files) {
  try {
    const report = auditBotTrace(JSON.parse(readFileSync(file, "utf8")) as AuditableBotTrace);
    console.log(JSON.stringify({ file, ...report }, null, 2));
    if (report.problems.length) process.exitCode = 1;
  } catch (error) {
    console.error(`${file}: invalid trace or audit failure`, error);
    process.exitCode = 1;
  }
}
