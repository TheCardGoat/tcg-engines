import { validationDirectory, policyHash } from "./bot-evidence.ts";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { RIFTBOUND_EXPERT } from "../src/bot.ts";
import { tournamentDecks } from "./tournament-decks.ts";

if (process.env.BOT_VALIDATION_SEEDS && !process.env.BOT_VALIDATION_DIR)
  throw new Error(
    "Set BOT_VALIDATION_DIR with fresh BOT_VALIDATION_SEEDS to preserve recorded evidence",
  );

// Fixed before each run. Mirror and cross-deck matches use both strategy seats.
// Two seeds cover all ten unordered pairs; the final sample uses two new seeds.
const seeds = (process.env.BOT_VALIDATION_SEEDS ?? "2621479,2883587").split(",").map(Number);
if (
  !seeds.length ||
  seeds.some((seed) => !Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff) ||
  new Set(seeds).size !== seeds.length
)
  throw new Error("BOT_VALIDATION_SEEDS must contain distinct positive 32-bit integers");
const decks = Object.keys(tournamentDecks);
const directory = resolve(validationDirectory);
if (existsSync(resolve(directory, "manifest.json")))
  throw new Error("Validation evidence already exists; choose a new BOT_VALIDATION_DIR");
mkdirSync(directory, { recursive: true });
const jobs = seeds.flatMap((seed, index) =>
  decks.flatMap((first, i) =>
    [first, decks[(i + (index === 1 ? 2 : 1)) % decks.length]].flatMap((second) =>
      ["integrated", "v4"].map((version) => ({
        seed,
        first,
        second,
        version,
        file: `${version}-${seed}-${first}-${second}.json`,
      })),
    ),
  ),
);
const sourceHash = policyHash();
const manifest = {
  candidateVersion: "integrated",
  candidatePolicyId: RIFTBOUND_EXPERT.id,
  controlPolicyId: "expert-oracle-v4",
  controlVersion: "v4",
  seeds,
  decks,
  nodes: 2048,
  baselineNodes: 48,
  sourceHash,
  controlSourceHash: createHash("sha256")
    .update(readFileSync(new URL("./reference/bot-v4.ts", import.meta.url)))
    .digest("hex"),
  baselineSourceHash: createHash("sha256")
    .update(readFileSync(new URL("./reference/bot-v1.ts", import.meta.url)))
    .digest("hex"),
  expectedGames: jobs.length * 2,
  jobs,
};
writeFileSync(resolve(directory, "manifest.json"), JSON.stringify(manifest, null, 2));
let index = 0;
const results: { file: string; code: number | null }[] = [];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (index < jobs.length) {
      const job = jobs[index++];
      const code = await new Promise<number | null>((done) => {
        const child = spawn(process.execPath, [...process.execArgv, "tools/bot-tournament.ts"], {
          env: {
            ...process.env,
            BOT_SEEDS: String(job.seed),
            BOT_FIRST_DECK: job.first,
            BOT_SECOND_DECK: job.second,
            BOT_BASELINE_NODES: "48",
            BOT_NODES: "2048",
            BOT_REPORT: resolve(directory, job.file),
            BOT_REFERENCE: job.version,
          },
          stdio: ["ignore", "inherit", "inherit"],
        });
        child.on("exit", done);
        child.on("error", () => done(-1));
      });
      results.push({ file: job.file, code });
      writeFileSync(
        resolve(directory, "status.json"),
        JSON.stringify({ completed: results.length, total: jobs.length, results }, null, 2),
      );
    }
  }),
);
const unchanged = sourceHash === policyHash();
writeFileSync(
  resolve(directory, "status.json"),
  JSON.stringify({ completed: results.length, total: jobs.length, unchanged, results }, null, 2),
);
if (!unchanged || results.some((result) => result.code !== 0)) process.exitCode = 1;
