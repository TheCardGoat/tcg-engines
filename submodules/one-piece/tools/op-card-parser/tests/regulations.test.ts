import { expect, test } from "vite-plus/test";
import {
  readRestrictions,
  readSeason,
  readBlocks,
  readMissingBlock,
  regulations,
} from "../src/scrapers/regulations.ts";
import type { RawOPCard } from "../src/types/scraper.ts";

const today = "2026-12-01";
const header = '<span class="pageTitDate">November 27, 2026</span>';
function list(...numbers: string[]) {
  return (
    "<ul>" +
    numbers
      .map((id) => `<li>・<a href="?search=true&amp;freewords=${id}">${id} Example</a></li>`)
      .join("") +
    "</ul>"
  );
}
const restrictions =
  header +
  `<article class="text-area">
  <h3>Banned/Restricted Cards effective from November 27, 2026</h3>
  <h4>Banned Pair Cards</h4>${list("ST01-021", "ST01-022")}
  <h3>Cards with Active Restrictions</h3>
  <h4>Banned Cards</h4>${list("ST01-001")}
  <h4>Restricted Cards</h4><p>There are currently no cards in this category.</p>
  <h4>Banned Pair Cards</h4>${list("ST01-002", "ST01-003")}${list("ST01-002", "ST01-004")}
</article>`;
const blocks =
  header +
  `<div class="text-area">
<h3>Cards Generally Permitted in Standard Regulation</h3>${list("ST01-002")}
<h3>Cards Eligible for Use Under Block Number ④</h3>
<p>from April 1, 2026, to March 31, 2029.</p>${list("ST01-003")}
<h3>Updated Block Number and cards that have been reprinted</h3>${list("ST01-004")}</div>`;
const policy = `<p>Tournaments from April 2026 to March 2027, cards ② to ⑤ will be allowed.</p>
<p>Tournaments from April 2027 to March 2028, cards ③ to ⑥ will be allowed.</p>
<h5>EXTRA REGULATION</h5>`;

test("reads only active restrictions and preserves the individual pairs", () => {
  expect(readRestrictions(restrictions, today)).toEqual({
    effective: "2026-11-27",
    banned: ["ST01-001"],
    bannedPairs: [
      ["ST01-002", "ST01-003"],
      ["ST01-002", "ST01-004"],
    ],
  });
});

test("halts on new individual limits, incomplete pairs, changed markup and future notices", () => {
  expect(() =>
    readRestrictions(restrictions.replace("<p>There", list("ST01-005") + "<p>There"), today),
  ).toThrow();
  expect(() =>
    readRestrictions(restrictions.replace(list("ST01-002", "ST01-004"), list("ST01-002")), today),
  ).toThrow();
  expect(() =>
    readRestrictions(restrictions.replace("freewords=ST01-001", "freewords=ST01-099"), today),
  ).toThrow();
  expect(() => readRestrictions(restrictions, "2026-11-20")).toThrow();
  expect(() => readBlocks(blocks.replace("④", "⑤"), today)).toThrow();
  expect(() => readBlocks(blocks.replace(list("ST01-002"), ""), today)).toThrow();
});

test("changes eligible blocks at the announced April boundary and rejects an unknown next window", () => {
  expect(readSeason(policy, "2027-03-31")).toMatchObject({ first: 2, last: 5 });
  expect(readSeason(policy, "2027-04-01")).toMatchObject({ first: 3, last: 6 });
  expect(() => readSeason(policy, "2028-04-01")).toThrow();
});

function row(number: number, block_icon: string): RawOPCard {
  return {
    card_set_id: "ST01-" + String(number).padStart(3, "0"),
    block_icon,
    card_name: "Example",
    set_name: "Starter",
    card_text: "",
    set_id: "ST01",
    rarity: "C",
    card_color: "Red",
    card_type: "CHARACTER",
    life: null,
    card_cost: "1",
    card_power: "2000",
    sub_types: "",
    counter_amount: null,
    attribute: null,
    card_image_id: null,
    card_image: null,
  };
}

test("derives rotation by card number from all illustrations, overrides and X exceptions", () => {
  const cards = [
    row(1, "1"),
    row(2, "1"),
    row(3, "1"),
    row(4, "1"),
    row(4, "4"),
    row(5, "X"),
    row(6, "2"),
  ];
  const pages = { restrictions, blocks, policy };
  expect(regulations(cards, pages, today)).toMatchObject({
    cardCount: 6,
    outsideStandard: ["ST01-001"],
  });
  expect(regulations(cards, pages, "2027-04-01").outsideStandard).toEqual(["ST01-001", "ST01-006"]);
  expect(() => regulations(cards.slice(1), pages, today)).toThrow("Missing regulated card");
  expect(() =>
    regulations(
      cards.filter((c) => c.block_icon !== "4"),
      pages,
      today,
    ),
  ).toThrow("Missing updated block");
});

test("matches the missing icon against the same card number and title in English Asia", () => {
  const html = `<dl class="modalCol" id="OP15-096"><div class="infoCol"><span>OP15-096</span></div>
    <div class="cardName">Example</div><div class="backCol"><div class="block"><h3>Block</h3>4</div></div></dl>`;
  const card = { ...row(1, ""), card_set_id: "OP15-096" };
  expect(readMissingBlock(html, card)).toBe("4");
  expect(() => readMissingBlock(html.replace("Example", "Different"), card)).toThrow();
  expect(() => readMissingBlock(html.replace("4</div>", "5</div>"), card)).toThrow();
});
