import { execFileSync } from "node:child_process";
import { serialize } from "node:v8";
import { allCards } from "../../../cards/src/index.ts";

const catalog = serialize(allCards);

// Keep the watchdog outside the engine. A synchronous resolution loop must be
// interruptible even if the child never yields to a timer.
export function runRuleFixture(fixture: string, ...args: string[]): string {
  return execFileSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "--disable-warning=ExperimentalWarning",
      "--import",
      new URL("./fixture-loader.ts", import.meta.url).href,
      fixture,
      ...args,
    ],
    {
      timeout: 30_000,
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
      input: catalog,
      env: { ...process.env, OP_FIXTURE_CARD_COUNT: String(allCards.length) },
    },
  );
}
