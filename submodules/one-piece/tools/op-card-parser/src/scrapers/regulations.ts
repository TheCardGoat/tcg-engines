import { load } from "cheerio";
import { officialList, asiaList } from "./official.ts";
import type { RawOPCard } from "../types/scraper.ts";

export const rulePages = {
  restrictions: "https://en.onepiece-cardgame.com/news/restriction.html",
  blocks: "https://en.onepiece-cardgame.com/news/blockicon-card.html",
  policy: "https://en.onepiece-cardgame.com/topics/013.php",
};
export const blockCorrection = asiaList + "?search=true&freewords=OP15-096";
const normalize = (s: string) => s.replace(/\s+/g, " ").trim();

function date(value: string) {
  const clean = normalize(value);
  const parsed = new Date(clean + " 00:00:00 GMT");
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric",
    }) !== clean
  )
    throw new Error(`Unexpected Bandai date: ${clean}`);
  return parsed.toISOString().slice(0, 10);
}

// Parse only the complete active list, never the heading that describes changes
// or the links to prior notices. Each banned pair has its own two-item list.
function sections(html: string, headings: string[]) {
  const $ = load(html);
  const lists = headings.map((): string[][] => []);
  const content = headings.map(() => "");
  let group = -1;
  $(".text-area")
    .find("h3,h4,p,ul")
    .each((_, node) => {
      const row = $(node);
      const text = normalize(row.text());
      if (row.is("h3,h4")) {
        if (group < 0 && text !== headings[0]) return;
        if (text !== headings[++group]) throw new Error(`Unexpected Bandai section: ${text}`);
      } else if (group >= 0 && row.is("p")) {
        content[group] += text + " ";
      } else if (group >= 0 && row.is("ul")) {
        const ids = row
          .children("li")
          .toArray()
          .map((entry) => {
            const label = normalize($(entry).text()).replace(/^・\s*/, "");
            const number = /^([A-Z]+\d*-\d{3})\b/.exec(label)?.[1];
            const link = $(entry).find("a").first().attr("href");
            if (
              !number ||
              !link ||
              new URL(link, officialList).searchParams.get("freewords") !== number
            )
              throw new Error(`Ambiguous Bandai card number: ${label}`);
            return number;
          });
        if (!ids.length || new Set(ids).size !== ids.length)
          throw new Error("Empty or duplicate card list");
        lists[group]!.push(ids);
      }
    });
  if (group !== headings.length - 1) throw new Error("Missing Bandai regulation section");
  return { lists, content, updated: date($(".pageTitDate").text()) };
}

export function readRestrictions(html: string, today: string) {
  const { lists, content, updated } = sections(html, [
    "Cards with Active Restrictions",
    "Banned Cards",
    "Restricted Cards",
    "Banned Pair Cards",
  ]);
  const $ = load(html);
  const heading = $("h3")
    .toArray()
    .map((h) => normalize($(h).text()))
    .find((h) => h.startsWith("Banned/Restricted Cards effective from "));
  const effective = date(heading?.slice("Banned/Restricted Cards effective from ".length) ?? "");
  if (effective !== updated || effective > today)
    throw new Error("Confirm effective restriction date");
  if (
    lists[0]!.length ||
    lists[1]!.length !== 1 ||
    lists[2]!.length ||
    !content[2]!.includes("There are currently no cards in this category.") ||
    !lists[3]!.length ||
    lists[3]!.some((pair) => pair.length !== 2)
  )
    throw new Error("Review new limits or unexpected Bandai restriction lists");
  return { effective, banned: lists[1]![0]!.sort(), bannedPairs: lists[3]! };
}

export function readBlocks(html: string, today: string) {
  const { lists, content, updated } = sections(html, [
    "Cards Generally Permitted in Standard Regulation",
    "Cards Eligible for Use Under Block Number ④",
    "Updated Block Number and cards that have been reprinted",
  ]);
  if (
    updated > today ||
    lists.some((list) => list.length !== 1) ||
    !content[1]!.includes("from April 1, 2026, to March 31, 2029.") ||
    today >= "2029-04-01"
  )
    throw new Error("Review block number overrides");
  return { updated, permanent: lists[0]![0]!, block4: lists[1]![0]!, reprinted: lists[2]![0]! };
}

export function readSeason(html: string, today: string) {
  const text = normalize(load(html).root().text());
  const pattern =
    /tournaments from April (\d{4}) to March (\d{4}), cards ([①-⑨]) to ([①-⑨]) will be allowed/gi;
  const number = (mark: string) => mark.charCodeAt(0) - "①".charCodeAt(0) + 1;
  const periods = Array.from(text.matchAll(pattern), ([, year, end, lower, upper]) => ({
    from: year + "-04-01",
    through: end + "-03-31",
    first: number(lower!),
    last: number(upper!),
  })).filter((window) => window.from <= today && today <= window.through);
  if (
    periods.length !== 1 ||
    periods[0]!.last < periods[0]!.first ||
    !text.includes("EXTRA REGULATION")
  )
    throw new Error("Review the current Bandai block season");
  return periods[0]!;
}

export function readMissingBlock(html: string, card: RawOPCard) {
  const $ = load(html);
  const row = $("dl.modalCol#OP15-096");
  const block = row.find(".backCol .block").clone();
  block.find("h3").remove();
  if (
    card.card_set_id !== "OP15-096" ||
    row.length !== 1 ||
    row.find(".infoCol span").first().text().trim() !== card.card_set_id ||
    row.find(".cardName").text().trim() !== card.card_name ||
    block.text().trim() !== "4"
  )
    throw new Error("Conflicting OP15-096 block correction");
  return "4";
}

export function regulations(
  cards: RawOPCard[],
  pages: Record<keyof typeof rulePages, string>,
  today: string,
) {
  const restrictions = readRestrictions(pages.restrictions, today);
  const blocks = readBlocks(pages.blocks, today);
  const season = readSeason(pages.policy, today);
  const icons = new Map<string, Set<string>>();
  for (const { card_set_id: id, block_icon: icon } of cards) {
    if (!icon || !/^(?:X|[1-9]\d*)$/.test(icon)) throw new Error(`Missing block for ${id}`);
    const group = icons.get(id) ?? new Set<string>();
    group.add(icon);
    icons.set(id, group);
  }
  for (const id of [
    ...blocks.permanent,
    ...blocks.block4,
    ...blocks.reprinted,
    ...restrictions.banned,
    ...restrictions.bannedPairs.flat(),
  ]) {
    if (!icons.has(id)) throw new Error(`Missing regulated card ${id}`);
  }
  // An updated block is valid for every illustration of the same number.
  for (const id of blocks.reprinted)
    if (icons.get(id)!.size < 2) throw new Error(`Missing updated block for ${id}`);
  for (const id of blocks.permanent) icons.get(id)!.add("X");
  for (const id of blocks.block4) icons.get(id)!.add("4");
  const outsideStandard = [...icons]
    .filter(
      ([, values]) =>
        ![...values].some(
          (v) => v === "X" || (Number(v) >= season.first && Number(v) <= season.last),
        ),
    )
    .map(([id]) => id)
    .sort();
  return {
    sources: rulePages,
    ...restrictions,
    blockUpdates: blocks.updated,
    season,
    cardCount: icons.size,
    outsideStandard,
  };
}
