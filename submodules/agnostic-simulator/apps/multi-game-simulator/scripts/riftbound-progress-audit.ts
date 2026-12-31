// Diagnostic companion to native replay validation; does not certify legality.
import { readFileSync } from "node:fs";
import { auditMatchProgress } from "../src/games/riftbound/progress-audit";
import type { AuditableBotTrace } from "../src/games/riftbound/trace-audit";
const files = process.argv.slice(2);
if (!files.length) throw new Error("Provide trace JSON files.");
for (const file of files) {
  const trace: AuditableBotTrace = JSON.parse(readFileSync(file, "utf8"));
  if (trace.schemaVersion !== 2 || trace.game !== "riftbound") throw new Error("Unsupported trace");
  console.log(
    JSON.stringify({ file, ...auditMatchProgress(trace.frames.map((frame) => frame.state)) }),
  );
}
