import { expect, test } from "bun:test";
import { gallery, idsFromIndex, listPages, readCard, reconcile } from "./catalog-source";

const page = gallery + "/prime-collective/example";
const ids = idsFromIndex({ cards: [{ id: "prc-999", name: '"Example"' }] });

function stat(key: string, value: string) {
  return (
    '<div class="flex justify-between"><div class="uppercase">' +
    key +
    '</div><div class="bg-neutral-50">' +
    value +
    "</div></div>"
  );
}
const html = [
  '<meta property="og:url" content="' + page + '">',
  '<img src="https://decksmith.app/media/pages/hubworldaidalon/cards/prime-collective/example/v1/file.webp">',
  "<h1><div>“Example”</div></h1>",
  stat("Set", "Prime Collective"),
  stat("Type", "Moment"),
  stat("Traits", "Favor"),
  stat("Illustrator", "Art team"),
  stat("Affiliation", "The-collective The Collective"),
  stat("Affiliation Pips", "3"),
  stat("Shard Cost", "Shard 0"),
  '<div class="bg-white/60"><div>Effect one</div></div>',
].join("");

test("discovery rejects unknown sets, empty results and duplicate links", () => {
  const link = '<a href="' + page + '"></a>';
  expect(listPages(link)).toEqual([page]);
  expect(() => listPages("")).toThrow(/Missing/);
  expect(() => listPages(link + link)).toThrow(/Duplicate/);
  expect(() => listPages(link.replace("prime-collective", "second-set"))).toThrow(/unrecognized/);
});
test("use independently confirmed IDs, preserve zero, detect rule changes and retain no copied text", () => {
  const card = readCard(html, page, ids);
  expect(card).toMatchObject({
    id: "PRC-999",
    name: "“Example”",
    cost: 0,
    pips: 3,
    type: "moment",
  });
  expect(JSON.stringify(card)).not.toContain("Effect one");
  expect(readCard(html.replace("Effect one", "Effect two"), page, ids).rulesSha256).not.toBe(
    card.rulesSha256,
  );
  expect(() => readCard(html.replace("Shard 0", "Shard X"), page, ids)).toThrow(/invalid/);
  expect(() => readCard(html.replace("og:url", "alternate"), page, ids)).toThrow(/identity/);
  expect(() => readCard(html, page, new Map())).toThrow(/no ID/);
});
test("incomplete or reassigned printing sets fail before writing", () => {
  const card = readCard(html, page, ids);
  expect(reconcile([card], ids, [card])).toEqual([card]);
  expect(() => reconcile([card, card], ids, [])).toThrow(/duplicate/);
  expect(() => reconcile([], ids, [card])).toThrow(/Incomplete/);
  expect(() => reconcile([card], ids, [{ ...card, page: "earlier" }])).toThrow(/reassigned/);
  expect(() =>
    idsFromIndex({
      cards: [
        { id: "PRC-007", name: "A" },
        { id: "prc-007", name: "B" },
      ],
    }),
  ).toThrow(/Ambiguous/);
});
