import { existsSync } from "node:fs";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { implementedCards } from "../src/cards/implemented";
import {
  concordance,
  gallery,
  idsFromIndex,
  listPages,
  readCard,
  reconcile,
} from "./catalog-source";
import type { RegistrationCard } from "../src/cards/reference";

const { values } = parseArgs({
  options: {
    from: { type: "string" },
    out: { type: "string" },
    update: { type: "boolean" },
    check: { type: "boolean" },
  },
});
if (values.update && values.check) throw new Error("Choose --check or --update");
const target = join(import.meta.dir, "../src/cards/prime-collective.json");
const previous: RegistrationCard[] = existsSync(target)
  ? JSON.parse(await readFile(target, "utf8"))
  : [];
async function fetchText(url: string, filename: string) {
  if (values.from) return readFile(join(values.from, filename), "utf8");
  const response = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: "error" });
  if (!response.ok) throw new Error(url + " returned " + response.status);
  return response.text();
}

const pages = listPages(await fetchText(gallery, "index.html"));
const ids = idsFromIndex(JSON.parse(await fetchText(concordance, "ids.json")));
if (ids.size !== pages.length)
  throw new Error(
    "Decksmith and Aidalon Online disagree on size. Check for new sets or missing cards.",
  );
const records: RegistrationCard[] = [];
for (const page of pages) {
  if (!values.from) await Bun.sleep(350);
  const html = await fetchText(page, page.split("/").at(-1) + ".html");
  records.push(readCard(html, page, ids));
}
const next = reconcile(records, ids, previous);
const byId = new Map(next.map((card) => [card.id, card]));
// Every implemented card needs its original identity, even after a retail change.
for (const starter of implementedCards()) {
  const row = byId.get(starter.id);
  if (
    !row ||
    starter.name.replaceAll("’", "'") !== row.name.replaceAll("’", "'") ||
    row.type !== starter.type
  )
    throw new Error("Review implemented printing " + starter.id);
}
const before = new Map(previous.map((card) => [card.id, card]));
const changed = next.filter((card) => JSON.stringify(before.get(card.id)) !== JSON.stringify(card));
const effectsChanged = changed.filter(
  (card) => before.has(card.id) && before.get(card.id)?.rulesSha256 !== card.rulesSha256,
);
console.log(
  JSON.stringify({
    cards: next.length,
    changed: changed.map((c) => c.id),
    reviewAbilities: effectsChanged.map((c) => c.id),
  }),
);
const output = JSON.stringify(next, null, 2) + "\n";
if (values.out) await writeFile(values.out, output, { flag: "wx" });
if (values.update) {
  const temporary = target + "." + process.pid + ".tmp";
  try {
    await writeFile(temporary, output, { flag: "wx" });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
} else if (!existsSync(target) || output !== (await readFile(target, "utf8"))) {
  throw new Error("Hubworld reference changed. Review the differences before --update.");
}
