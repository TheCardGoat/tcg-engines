import * as catalog from "@tcg/gundam-cards";
import { afterEach, describe, expect, it } from "vitest";

import { cardDefinitionToGameCardData } from "../../components/containers/mappers.ts";
import { DEV_PLAYER_ONE, DEV_PLAYER_TWO, resetDevRuntimeInstanceCounter } from "../dev-runtime.ts";
import { FIXTURES, PARAMETERIZED_FIXTURES, type FixtureName } from "./index.ts";
import { RELEASE_REVIEW_SETS } from "./release-card-review-labs.ts";

function cardsInZone(
  dev: ReturnType<Awaited<ReturnType<(typeof FIXTURES)[FixtureName]>>>,
  playerIndex: 0 | 1,
  zone: "hand" | "battleArea",
) {
  const playerId = playerIndex === 0 ? DEV_PLAYER_ONE : DEV_PLAYER_TWO;
  const instanceIds =
    dev.runtime.getState().ctx.zones.private.zoneCards[`${zone}:${playerId}`] ?? [];
  return instanceIds.flatMap((instanceId) => {
    const definitionId = dev.staticResources.cardsMaps.instances.get(instanceId)?.definitionId;
    const definition = definitionId
      ? dev.staticResources.cardsMaps.definitions.get(definitionId)
      : undefined;
    return definition ? [{ instanceId, definition }] : [];
  });
}

afterEach(() => {
  resetDevRuntimeInstanceCounter();
});

describe("Gundam visual fixture card integrity", () => {
  const productionCards = new Set<unknown>(Object.values(catalog));
  const fixtureNames = (Object.keys(FIXTURES) as FixtureName[]).filter(
    (name) => !PARAMETERIZED_FIXTURES.has(name),
  );

  it.each(fixtureNames)("%s registers production card definitions only", async (fixtureName) => {
    const factory = await FIXTURES[fixtureName]();
    const dev = factory();

    try {
      const definitions = [...dev.staticResources.cardsMaps.definitions.values()];
      expect(definitions.length).toBeGreaterThan(0);
      expect(
        definitions.filter((card) => card.cardNumber.startsWith("TEST-")),
        `${fixtureName} registered synthetic card definitions`,
      ).toEqual([]);
      for (const card of definitions) {
        if (card.imageUrl) continue;
        // Release review can precede art delivery. Only the exact catalog entry
        // can request a text face. Never turn its source reference into a CDN URL.
        expect(fixtureName).toMatch(/^release-review-/);
        expect(RELEASE_REVIEW_SETS.some((set) => card.cardNumber.startsWith(set + "-"))).toBe(true);
        expect(productionCards.has(card), card.cardNumber).toBe(true);
        expect(card.imageUrl).toBe("");
        expect(card.printings.length).toBeGreaterThan(0);
        for (const printing of card.printings) {
          expect(printing.imageUrl).toBe("");
          expect(printing.sourceImageUrl).toContain(`/card/${card.cardNumber}`);
        }
        const face = cardDefinitionToGameCardData(card, card.cardNumber);
        expect(face.img).toBeUndefined();
        expect(face.set).toBeUndefined();
        expect(face.name).toBe(card.name);
        expect(face.cardNumber).toBe(card.cardNumber);
      }
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides a varied Unit deployment matrix", async () => {
    const factory = await FIXTURES["deploy-unit-demo"]();
    const dev = factory();

    try {
      const units = cardsInZone(dev, 0, "hand").filter((card) => card.definition.type === "unit");
      expect(units).toHaveLength(3);
      expect(new Set(units.map((card) => card.definition.cardNumber)).size).toBe(3);
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides a varied Base deployment matrix", async () => {
    const factory = await FIXTURES["deploy-base-demo"]();
    const dev = factory();

    try {
      const bases = cardsInZone(dev, 0, "hand").filter((card) => card.definition.type === "base");
      expect(bases).toHaveLength(3);
      expect(new Set(bases.map((card) => card.definition.cardNumber)).size).toBe(3);
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides multiple Pilots and Units for pairing combinations", async () => {
    const factory = await FIXTURES["pilot-pair-demo"]();
    const dev = factory();

    try {
      const pilots = cardsInZone(dev, 0, "hand").filter((card) => card.definition.type === "pilot");
      const units = cardsInZone(dev, 0, "battleArea").filter(
        (card) => card.definition.type === "unit",
      );
      expect(new Set(pilots.map((card) => card.definition.cardNumber)).size).toBeGreaterThanOrEqual(
        2,
      );
      expect(new Set(units.map((card) => card.definition.cardNumber)).size).toBeGreaterThanOrEqual(
        2,
      );
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides multiple legal board choices for staged target QA", async () => {
    const factory = await FIXTURES["command-multi-target-demo"]();
    const dev = factory();

    try {
      expect(cardsInZone(dev, 0, "battleArea")).toHaveLength(3);
      expect(cardsInZone(dev, 1, "battleArea")).toHaveLength(2);
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides multiple opponent Units for return-to-hand QA", async () => {
    const factory = await FIXTURES["return-to-hand-demo"]();
    const dev = factory();

    try {
      expect(cardsInZone(dev, 1, "battleArea")).toHaveLength(3);
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides varied eligible targets for Intercept Orders", async () => {
    const factory = await FIXTURES["command-rest-demo"]();
    const dev = factory();

    try {
      const targets = cardsInZone(dev, 1, "battleArea");
      expect(targets).toHaveLength(3);
      expect(new Set(targets.map((card) => card.definition.cardNumber)).size).toBe(3);
      expect(targets.every((card) => card.definition.type === "unit")).toBe(true);
    } finally {
      dev.bot?.dispose();
    }
  });

  it("provides varied unaffordable Units without conflating card identity", async () => {
    const factory = await FIXTURES["insufficient-resources-demo"]();
    const dev = factory();

    try {
      const units = cardsInZone(dev, 0, "hand").filter((card) => card.definition.type === "unit");
      expect(units).toHaveLength(3);
      expect(new Set(units.map((card) => card.definition.cardNumber)).size).toBe(3);
      expect(new Set(units.map((card) => card.definition.color)).size).toBeGreaterThanOrEqual(2);
    } finally {
      dev.bot?.dispose();
    }
  });
});
