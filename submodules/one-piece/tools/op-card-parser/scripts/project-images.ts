import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as cards from "../../../packages/cards/src/cards/index.ts";
import { projectImages } from "../src/project-images.ts";

const [root, mode, output, ...extra] = process.argv.slice(2);
if (
  !root ||
  !["--write", "--check"].includes(mode ?? "") ||
  (output !== undefined && output !== "--queue-json") ||
  extra.length
)
  throw new Error(
    "Usage: project-images.ts <assets>/public/one-piece/cards --write|--check [--queue-json]",
  );
const path = fileURLToPath(
  new URL("../../../packages/cards/src/project-images.generated.json", import.meta.url),
);
const printings = Object.values(cards).flatMap((card) => card.printings);
const { paths, available, review } = projectImages(resolve(root), printings);
const content = JSON.stringify(paths, null, 2) + "\n";
const changed = !existsSync(path) || readFileSync(path, "utf8") !== content;
if (output === "--queue-json") {
  console.log(JSON.stringify({ total: printings.length, available, review }));
} else {
  console.log(
    "One Piece project images",
    available,
    "of",
    printings.length,
    "plus",
    paths.length - available,
    "identical aliases",
    changed ? "changed" : "unchanged",
  );
  for (const issue of review) console.log(issue);
}
if (changed) {
  if (mode === "--check")
    throw new Error("One Piece image inventory differs from the assets checkout");
  writeFileSync(path, content);
}
