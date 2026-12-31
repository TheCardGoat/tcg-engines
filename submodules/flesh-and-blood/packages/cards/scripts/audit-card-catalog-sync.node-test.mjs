import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

import { auditCardCatalogSync, catalogSyncReport } from "./audit-card-catalog-sync.mjs";

const canonicalIds = {
  red: "head-jab-red-id",
  yellow: "head-jab-yellow-id",
  blue: "head-jab-blue-id",
};

function fixture() {
  const root = path.join(tmpdir(), `fab-catalog-audit-${process.pid}-${Math.random()}`);
  const cardsRoot = path.join(root, "cards");
  mkdirSync(path.join(cardsRoot, "actions"), { recursive: true });
  writeFileSync(
    path.join(cardsRoot, "actions", "head-jab.ts"),
    [
      "export const { red: headJabRed, yellow: headJabYellow, blue: headJabBlue } = family.cards;",
      "export { headJabRed as alternateHeadJabRed };",
      "",
    ].join("\n"),
  );
  const cards = Object.entries(canonicalIds).map(([color, canonicalId]) => ({
    canonicalId,
    slug: `head-jab-${color}`,
    types: ["Ninja", "Action", "Attack"],
    color: color[0].toUpperCase() + color.slice(1),
    pitch: String({ red: 1, yellow: 2, blue: 3 }[color]),
    printings: [{ id: `printing-${color}`, setCode: "WTR", collectorNumber: `00${color.length}` }],
  }));
  const manifest = cards.map((card) => ({
    canonicalId: card.canonicalId,
    exportName: `headJab${card.slug.endsWith("red") ? "Red" : card.slug.endsWith("yellow") ? "Yellow" : "Blue"}`,
    module: "cards/actions/head-jab.ts",
  }));
  const runtimeRegistry = new Map(cards.map((card) => [card.canonicalId, card]));
  const cardsByPrintingId = new Map(
    cards.flatMap((card) => card.printings.map((printing) => [printing.id, card])),
  );
  return {
    root,
    cardsRoot,
    catalog: { cards },
    manifest,
    runtimeRegistry,
    i18n: new Map(),
    resolvePrinting: (printingId) => cardsByPrintingId.get(printingId),
  };
}

test("passes all layers for one complete RGB family and its printings", () => {
  const input = fixture();
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, true);
  assert.deepEqual(
    {
      modules: [result.layers.modules.presentUnits, result.layers.modules.expectedUnits],
      exports: [result.layers.exports.availableCards, result.layers.exports.expectedCards],
      printings: [
        result.layers.printings.availablePrintings,
        result.layers.printings.expectedPrintings,
      ],
    },
    { modules: [1, 1], exports: [3, 3], printings: [3, 3] },
  );
});

test("keeps module, export, and printing failures in separate layers", () => {
  const input = fixture();
  input.manifest = input.manifest.filter((entry) => entry.canonicalId !== canonicalIds.yellow);
  input.runtimeRegistry.delete(canonicalIds.yellow);
  const result = auditCardCatalogSync(input);
  assert.equal(result.layers.modules.issues.length, 0);
  assert.equal(
    result.layers.exports.issues.some((issue) => issue.code === "missing-manifest-export"),
    true,
  );
  assert.equal(
    result.layers.printings.issues.some((issue) => issue.code === "printing-without-runtime-card"),
    true,
  );
});

test("recognizes an aliased named export declared by the canonical manifest", () => {
  const input = fixture();
  input.manifest.find((entry) => entry.canonicalId === canonicalIds.red).exportName =
    "alternateHeadJabRed";
  const result = auditCardCatalogSync(input);
  assert.equal(result.layers.exports.issues.length, 0);
});

test("fails printing coverage when the public catalog cannot resolve a printing id", () => {
  const input = fixture();
  input.resolvePrinting = () => undefined;
  const result = auditCardCatalogSync(input);
  assert.equal(
    result.layers.printings.issues.every((issue) => issue.code === "unavailable-printing-id"),
    true,
  );
  assert.equal(result.layers.printings.availablePrintings, 0);
});

test("reports every issue by default and caps only explicit summary output", () => {
  const input = fixture();
  input.catalog.cards[0].printings = Array.from({ length: 25 }, (_, index) => ({
    id: `missing-printing-${index}`,
    setCode: "WTR",
    collectorNumber: String(index),
  }));
  input.resolvePrinting = () => undefined;
  const result = auditCardCatalogSync(input);
  const full = catalogSyncReport(result);
  const compact = catalogSyncReport(result, { summaryOnly: true });
  assert.equal(full.issues.printings.length, 27);
  assert.equal("issueSamples" in full, false);
  assert.equal(compact.issueSamples.printings.length, 20);
  assert.equal("issues" in compact, false);
});

function pitchFixture() {
  const input = fixture();
  for (const [index, card] of input.catalog.cards.entries()) {
    const bonus = 3 - index;
    card.functionalTextPlain = "The next attack gets +" + bonus + "{p}.";
    const ability = {
      id: card.canonicalId + ":boost",
      text: card.functionalTextPlain,
      effect: { type: "modify-numeric", amount: bonus },
    };
    input.runtimeRegistry.set(card.canonicalId, {
      ...card,
      base: { abilities: [ability], keywords: [] },
    });
    input.i18n.set(card.canonicalId, { locales: { en: { text: card.functionalTextPlain } } });
  }
  return input;
}

test("compares changed printed amounts across all three pitch pairs", () => {
  const result = auditCardCatalogSync(pitchFixture());
  assert.equal(result.ok, true);
  assert.deepEqual(result.layers.printedValues, { checkedCards: 3, comparedPairs: 3, issues: [] });
});

test("per-card IDs and localized ability text do not imply different effects", () => {
  const input = pitchFixture();
  input.runtimeRegistry.get(canonicalIds.blue).base.abilities[0].effect.amount = 3;
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, false);
  assert.deepEqual(
    result.layers.printedValues.issues.map((issue) => issue.code),
    ["identical-pitch-effects"],
  );
  assert.equal(result.layers.printedValues.issues[0].slug, "head-jab-blue");
});

test("checks English numbers even if the effects are distinct and the wording differs", () => {
  const input = pitchFixture();
  input.i18n.get(canonicalIds.yellow).locales.en.text = "Your next attack gains +3{p}.";
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, false);
  assert.deepEqual(
    result.layers.printedValues.issues.map((issue) => issue.code),
    ["printed-value-mismatch"],
  );
  assert.equal(result.layers.printedValues.issues[0].printed, "+2 {p}");
});

test("reports a changed resource cost and symbol outside a pitch family", () => {
  const input = fixture();
  input.catalog.cards[0].functionalTextPlain = "Pay {r}{r}{r}.";
  input.i18n.set(canonicalIds.red, { locales: { en: { text: "Pay {p}{p}." } } });
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, false);
  assert.equal(result.layers.printedValues.issues[0].code, "printed-value-mismatch");
});

test("checks keyword values and accepts identical effects when only printed stats change", () => {
  const input = pitchFixture();
  for (const [i, card] of input.catalog.cards.entries()) {
    const text = i === 0 ? "Ward 3" : "Ward 2";
    card.functionalTextPlain = text;
    input.i18n.get(card.canonicalId).locales.en.text = text;
    input.runtimeRegistry.get(card.canonicalId).base = {
      abilities: [],
      keywords: [{ name: "ward", value: i === 0 ? 3 : 2 }],
    };
  }
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, true);
  assert.equal(result.layers.printedValues.comparedPairs, 2);
});

test("reports missing English for a card that has printed rules", () => {
  const input = pitchFixture();
  input.i18n.delete(canonicalIds.yellow);
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, false);
  assert.equal(result.layers.printedValues.issues[0].code, "missing-english-text");
});

test("a trigger for this card being destroyed must identify the source", () => {
  const input = pitchFixture();
  const card = input.catalog.cards.find((card) => card.canonicalId === canonicalIds.red);
  const event = { name: "destroy", observes: { kind: "none" } };
  input.runtimeRegistry.get(canonicalIds.red).base.abilities = [
    { kind: "static", staticKind: "triggered", trigger: { kind: "event", event } },
  ];
  const problems = () =>
    auditCardCatalogSync(input).layers.printedValues.issues.map((i) => [i.code, i.slug]);
  const setText = (text) => {
    card.functionalTextPlain = text;
    input.i18n.get(canonicalIds.red).locales.en.text = text;
  };
  setText("Phantasm\nWhen this is destroyed, create an Ash token.");
  assert.deepEqual(problems(), [["unscoped-self-destroy", "head-jab-red"]]);
  event.observes = { kind: "source", selector: "moved-object" };
  assert.deepEqual(problems(), []);
  setText("Whenever a card is destroyed, create an Ash token.");
  event.observes = { kind: "none" };
  assert.deepEqual(problems(), []);
});

test("unqualified next attacks include weapons, while an attack action card can require a subtype", () => {
  const input = pitchFixture();
  const effect = input.runtimeRegistry.get(canonicalIds.red).base.abilities[0].effect;
  effect.appliesTo = { next: { typeBox: { subtypes: ["Attack"] } } };
  const problems = () =>
    auditCardCatalogSync(input).layers.printedValues.issues.map((i) => [i.code, i.slug]);
  assert.deepEqual(problems(), [["attack-excludes-proxies", "head-jab-red"]]);
  effect.appliesTo = { next: {}, events: ["attack"] };
  assert.deepEqual(problems(), []);
  effect.appliesTo = { next: { typeBox: { subtypes: ["Attack"] } } };
  const card = input.catalog.cards.find((card) => card.canonicalId === canonicalIds.red);
  for (const text of [
    "When this hits a hero, their first attack during their next turn gets -4{p}.",
    "This card's next attack this turn gets go again.",
    "Your attacks this turn get dominate.",
    "Whenever this deals damage, if it was fused, attacks get +1{p} this combat chain.",
  ]) {
    card.functionalTextPlain = text;
    input.i18n.get(canonicalIds.red).locales.en.text = text;
    assert.deepEqual(problems(), [["attack-excludes-proxies", "head-jab-red"]], text);
  }
  card.functionalTextPlain = "Your next attack action card gets +3{p}.";
  input.i18n.get(canonicalIds.red).locales.en.text = card.functionalTextPlain;
  assert.deepEqual(problems(), []);
});

test("recognizes source triggers inside granted abilities, independent of printed numbers", () => {
  const input = pitchFixture();
  const event = {
    name: "attack",
    observes: { kind: "event-object", selector: "attack", filter: { name: "This" } },
  };
  input.runtimeRegistry.get(canonicalIds.red).base.abilities.push({
    effect: {
      type: "grant-property",
      property: { kind: "ability", ability: { trigger: { kind: "event", event } } },
    },
  });
  const result = auditCardCatalogSync(input);
  assert.equal(result.ok, false);
  assert.deepEqual(
    result.layers.printedValues.issues.map((i) => [i.code, i.slug]),
    [["literal-self-trigger", "head-jab-red"]],
  );
  event.observes.filter.name = "Dawnblade";
  assert.equal(auditCardCatalogSync(input).ok, true);
  event.observes = { kind: "source", selector: "attack" };
  assert.equal(auditCardCatalogSync(input).ok, true);
});

test("checks printed X coefficients and constant parts at runtime, including zero", () => {
  const input = fixture();
  const card = input.catalog.cards[0];
  Object.assign(card, { cost: 0, costXMultiplier: 2 });
  const read = (cost, multiplier) => {
    input.runtimeRegistry.set(card.canonicalId, {
      canonicalId: card.canonicalId,
      base: {
        numeric: { cost },
        ...(multiplier === undefined ? {} : { costXMultiplier: multiplier }),
      },
    });
    return auditCardCatalogSync(input).layers.exports.issues.map((issue) => issue.code);
  };
  assert.deepEqual(read(0, 2), []);
  for (const [amount, x] of [
    [1, 2],
    [0, undefined],
    [0, 1],
    [undefined, 2],
  ]) {
    assert.deepEqual(read(amount, x), ["runtime-cost-mismatch"]);
  }
  delete card.costXMultiplier;
  assert.deepEqual(read(0, 1), ["runtime-cost-mismatch"]);
});
