import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

export const validationDirectory =
  process.env.BOT_VALIDATION_DIR ?? "../../reports/expert-oracle/v6/fresh-validation";

export function policyHash() {
  const hash = createHash("sha256");
  const src = new URL("../src/", import.meta.url);
  for (const file of readdirSync(src).sort()) {
    if (/^bot(?:-[\w-]+)?\.ts$/.test(file))
      hash.update(file).update(readFileSync(new URL(file, src)));
  }
  return hash.digest("hex");
}
