import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  officialList,
  cardListForSeries,
  readPrintings,
  readSeries,
  regionalSeries,
} from "../src/scrapers/official.ts";
import {
  rulePages,
  blockCorrection,
  readMissingBlock,
  regulations,
} from "../src/scrapers/regulations.ts";
import { RateLimiter } from "../src/utils/rate-limiter.ts";
import type { RawOPCard } from "../src/types/scraper.ts";

const directory = process.env.OP_API_SNAPSHOT_DIR;
if (!directory) throw new Error("Set OP_API_SNAPSHOT_DIR to a fresh directory");
const limiter = new RateLimiter(1);
const source = process.env.OP_HTML_DIR;

async function page(key: string, href: string) {
  if (source) return readFile(join(source, `${key}.html`), "utf8");
  const url = new URL(href);
  await limiter.throttle(url.host);
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok || new URL(response.url).origin !== url.origin)
    throw new Error(`${url}: HTTP ${response.status} or redirected source`);
  return response.text();
}

const english = readSeries(await page("index", officialList));
const englishIds = new Set<string>();
const all: RawOPCard[] = [];
const series = [];
await mkdir(directory, { recursive: true });
for (const set of [...english, ...regionalSeries]) {
  const base = cardListForSeries(set.id);
  const html = await page(set.id, base + "?search=true&series=" + set.id);
  // English Asia supplies existing regional promos. Never merge its
  // illustration numbering into a product from the primary English list.
  const cards = readPrintings(html, set).filter(
    (card) => base === officialList || !englishIds.has(card.card_set_id),
  );
  if (!cards.length) continue;
  for (const card of cards) {
    if (!card.block_icon)
      card.block_icon = readMissingBlock(await page(card.card_set_id, blockCorrection), card);
    if (base === officialList) englishIds.add(card.card_set_id);
  }
  all.push(...cards);
  series.push(set);
  await writeFile(join(directory, `${set.id}.json`), JSON.stringify(cards) + "\n");
  console.log(`${set.id} ${set.name}: ${cards.length} printings`);
}

const rules = regulations(
  all,
  {
    restrictions: await page("restrictions", rulePages.restrictions),
    blocks: await page("blocks", rulePages.blocks),
    policy: await page("policy", rulePages.policy),
  },
  new Date().toISOString().slice(0, 10),
);
await writeFile(join(directory, "regulations.json"), JSON.stringify(rules, null, 2) + "\n");
await writeFile(join(directory, "series.json"), JSON.stringify(series) + "\n");
