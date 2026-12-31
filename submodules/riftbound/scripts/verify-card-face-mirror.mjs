import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  riftboundCardFaceAsset,
  riftboundCardFaceUrl,
} from "../packages/cards/src/card-face-url.ts";
import { tokenArtwork, tokenFaceFiles } from "../../agnostic-simulator/packages/riftbound/riftbound-tabletop/src/token-art.ts";

const [, , command, directory] = process.argv;
if (
  !["--list", "--check-files", "--check-cdn"].includes(command) ||
  (command === "--check-files" && !directory)
) {
  console.error(
    "Usage: node scripts/verify-card-face-mirror.mjs --list | --check-files <directory> | --check-cdn",
  );
  process.exit(2);
}
const catalogUrl = new URL(
  "../packages/cards/src/generated/riftbound-catalog.json",
  import.meta.url,
);
const catalog = JSON.parse(await readFile(catalogUrl, "utf8"));
const assets = new Map();
const printings = catalog.cards.flatMap((card) => card.printings);
for (const printing of printings) {
  const filename = riftboundCardFaceAsset(printing.imageUrl ?? "");
  if (!filename) throw new Error(`No mirror key for ${printing.id}`);
  assets.set(filename, riftboundCardFaceUrl(printing.imageUrl));
}
for (const [name, filename] of tokenFaceFiles) {
  assets.set(filename, tokenArtwork(name));
}

if (command === "--list") {
  for (const filename of assets.keys()) console.log(filename);
} else {
  const entries = [...assets.entries()];
  const missing = [];
  for (let start = 0; start < entries.length; start += 8) {
    await Promise.all(
      entries.slice(start, start + 8).map(async ([filename, url]) => {
        try {
          if (command === "--check-files") {
            const file = await stat(join(directory, filename));
            if (file.isFile() && file.size > 0) return;
          } else {
            const response = await fetch(url + "?artwork-cors=1", {
              method: "HEAD",
              headers: { Origin: "https://tcg.online" },
              redirect: "error",
              signal: AbortSignal.timeout(10_000),
            });
            const cors = response.headers.get("access-control-allow-origin");
            const type = response.headers.get("content-type")?.split(";")[0];
            if (
              response.ok &&
              ["image/png", "image/webp", "image/jpeg"].includes(type) &&
              (cors === "*" || cors === "https://tcg.online")
            )
              return;
          }
        } catch {
          // Report missing files and failed HTTP checks together.
        }
        missing.push(filename);
      }),
    );
  }
  for (const filename of missing.sort()) console.error(filename);
  console.error(`${assets.size - missing.length}/${assets.size} card faces verified`);
  process.exitCode = missing.length ? 1 : 0;
}
