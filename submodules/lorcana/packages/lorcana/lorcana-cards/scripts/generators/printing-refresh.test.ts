import type { CardText } from "@tcg/lorcana-types";
import { normalizeCardTextContent } from "../utils/structured-card-text";
import { describe, expect, it } from "bun:test";
import {
  loadRavensburgerJson,
  getAllCards,
  getCardSets,
  expandToPrintingItems,
  parseCardIdentifier,
} from "../parsers/input-parser";
import { computePrintingIdsInOrder } from "./printings-generator";
import { assignPrintingIds } from "./id-generator";
import { getPrintingImageSegments, getCardImageMetadata } from "../../src/utils/printing-image";
import { cardsAuxKv, getPrinting } from "../../src/data";
import { getAllCardsByIdSync } from "../../src/cards/sync";

function heading(text: string) {
  return normalizeCardTextContent(text)
    .toUpperCase()
    .replace(/[\s.[\]]/g, "");
}

function headings(text: CardText | undefined) {
  return Array.isArray(text) ? text.map((x) => heading(x.title)) : [];
}

// The alternate Half Hexwell Crown has different labels for the same
// effects. Like other variants it inherits the base card's gameplay text.
const alternateHeadings = new Map([
  [
    "set5-223-epic",
    new Map([
      [heading("Umbra's Power"), heading("An Unexpected Find")],
      [heading("Umbra's Gift"), heading("A Perilous Power")],
    ]),
  ],
]);

describe("Lorcana catalog refresh", () => {
  it("repeats ID assignment from a clean checkout and reserves historical IDs", () => {
    const allocate = (reserved: string[]) =>
      assignPrintingIds(
        [{ card: { name: "Example" } }],
        ["set15-001"],
        () => "Example",
        {},
        {},
        reserved,
      ).byPrintingId["set15-001"];
    const first = allocate([]);
    expect(first).toMatch(/^[a-zA-Z0-9]{3}$/);
    expect(allocate([])).toBe(first);
    expect(allocate([first])).not.toBe(first);
  });

  it("keeps all expansion printings addressable in the catalog and localization table", () => {
    const input = loadRavensburgerJson();
    const sets = new Set(
      getCardSets(input)
        .filter((set) => set.type === "EXPANSION")
        .map((set) => set.id),
    );
    const items = expandToPrintingItems(getAllCards(input), sets);
    const ids = computePrintingIdsInOrder(items);
    const cards = getAllCardsByIdSync();
    expect(new Set(ids).size).toBe(items.length);
    for (const [index, { card }] of items.entries()) {
      const id = ids[index];
      expect(id).toBeTruthy();
      const shortId = cardsAuxKv.printingIdToShortId[id];
      expect(
        cardsAuxKv.localizationShortIdByCultureInvariantId[String(card.culture_invariant_id)],
      ).toBe(shortId);
      const definition = cards[shortId];
      expect(definition?.printings[0]?.id).toBe(id);
      const labels = headings(definition.text);
      const english = headings(definition.i18n.en.text);
      for (const [, title] of card.rules_text.matchAll(/\\([^\\\r\n]+)\\/g)) {
        const key = heading(title);
        const accepted = alternateHeadings.get(id)?.get(key) ?? key;
        expect(labels, id + " printed text").toContain(accepted);
        expect(english, id + " English localization").toContain(accepted);
      }
      const printing = getPrinting(id);
      if (!printing) throw new Error("Missing printing " + id);
      const segments = getPrintingImageSegments(printing);
      expect(getCardImageMetadata(cards[shortId])).toEqual({
        imageSet: segments.set,
        imageCardNumber: segments.cardNumber,
      });
    }
  });

  it("keeps lettered suffixes, named sheets, and the original P1 identifiers", () => {
    expect(parseCardIdentifier("4a/204 EN 3")).toMatchObject({
      collectorNumber: "4a",
      cardNumber: 4,
      setNumber: 3,
    });
    expect(parseCardIdentifier("24A/P2 EN 7")).toMatchObject({
      collectorNumber: "24A",
      promoSheetCode: "P2",
    });
    expect(parseCardIdentifier("1TFC EN 7/P1")).toMatchObject({
      cardNumber: 7,
      promoSheetCode: "P1",
      setNumber: 1,
    });
    expect(parseCardIdentifier("EN Q3")).toBeNull();
    for (const [id, set, cardNumber] of [
      ["set3-04a", "003", "04a"],
      ["set7-p2-24A-challenge", "P02", "24A"],
      ["set14-pd1-009-promo", "PD1", "009"],
      ["set14-rph-001-challenge", "RPH", "001"],
      ["set14-dis-005-promo", "DIS", "005"],
      ["set4-cc2-002-promo", "CC2", "002"],
      ["set8-c2-016-challenge", "C02", "016"],
      ["set14-d23-013", "D23", "013"],
    ]) {
      const printing = getPrinting(id);
      if (!printing) throw new Error("Missing printing " + id);
      expect(getPrintingImageSegments(printing)).toEqual({ set, cardNumber });
    }
  });
});
