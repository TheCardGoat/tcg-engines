import { describe, expect, test } from "vite-plus/test";
import { authoredFileNames, mergeSetList, prepareSet } from "../src/snapshot.ts";
import type { RawGundamCard } from "../src/types/scraper.ts";

const first = { id: "gd01", name: "Set 1", count: 1 };
const second = { id: "gd02", name: "Set 2", count: 1 };
const card: RawGundamCard = {
  id: "GD01-001",
  code: "GD01-001",
  name: "Example",
  rarity: "C",
  cardType: "UNIT",
  level: "1",
  cost: 1,
  color: "Blue",
  ap: 1,
  hp: 1,
  effect: null,
  zone: null,
  trait: null,
  link: null,
  images: { small: "https://example.test/card.webp?260715", large: null },
  sourceTitle: null,
  getIt: null,
  set: first,
};

describe("publisher snapshots", () => {
  test("keeps unchanged image paths on a site-wide cache update but retains errata", () => {
    const update = {
      ...card,
      effect: "Revised",
      images: {
        small: "https://example.test/card.webp?261016",
        large: "https://example.test/other.webp?261016",
      },
    };
    const next = prepareSet(first.id, [update], [card]);
    expect(next).toEqual([
      { ...card, effect: "Revised", images: { ...card.images, large: update.images.large } },
    ]);
    expect(prepareSet(first.id, [update], next)).toEqual(next);
  });
  test("fails closed on empty, duplicate or disappearing printings", () => {
    expect(() => prepareSet(first.id, [], [card])).toThrow("Empty");
    expect(() => prepareSet(first.id, [card, card], [])).toThrow("duplicate");
    expect(() => prepareSet(first.id, [{ ...card, id: "GD01-002" }], [card])).toThrow("GD01-001");
  });
  test("preserves other products on a partial scrape and flags incomplete full scrapes", () => {
    expect(mergeSetList([first, second], [{ ...second, count: 3 }], true)).toEqual([
      first,
      { ...second, count: 3 },
    ]);
    expect(() => mergeSetList([first, second], [second], false)).toThrow("gd01");
  });
  test("finds hand-authored files by card number when the title changes", () => {
    const text = 'export const original = {\n  cardNumber: "GD01-001",\n};\n';
    const files = authoredFileNames([["001-original.ts", text]]);
    expect(files.get(card.code)).toBe("001-original.ts");
    expect(() =>
      authoredFileNames([
        ["001-original.ts", text],
        ["001-new.ts", text],
      ]),
    ).toThrow("GD01-001");
  });
});
