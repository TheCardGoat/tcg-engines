/**
 * Official rule Q&A, Q95: an effect such as "choose 1 enemy Unit with 2 or less
 * HP" references the HP of the card after reducing it by its damage.
 */

import { describe, expect, it } from "vite-plus/test";
import type { TargetFilter } from "@tcg/gundam-types";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  buildTargetResolutionContext,
  createMockUnit,
} from "../index.ts";
import { evaluateTargetFilter } from "./target-dsl.ts";

function setup() {
  const engine = GundamTestEngine.create(
    { play: [createMockUnit({ hp: 4 })] },
    { play: [createMockUnit({ hp: 5 }), createMockUnit({ hp: 4 }), createMockUnit({ hp: 2 })] },
  );
  const [sourceId] = engine.asPlayer(PLAYER_ONE).getCardsInZone("battleArea");
  const [damagedId, healthyId, smallId] = engine.asPlayer(PLAYER_TWO).getCardsInZone("battleArea");
  // 5 HP with 4 damage: 1 HP is left.
  engine.getG().damage[damagedId!] = 4;

  const matching = (filter: Omit<TargetFilter, "owner" | "cardType">) => {
    const framework = engine.getRuntime().getFrameworkReadAPI();
    const cards = framework.zones
      .getCards({ zone: "battleArea", playerId: PLAYER_TWO })
      .map((id) => framework.cards.get(id))
      .filter((card): card is NonNullable<typeof card> => card !== undefined);
    return evaluateTargetFilter(
      { owner: "opponent", cardType: "unit", ...filter },
      cards,
      buildTargetResolutionContext(engine.getG(), PLAYER_ONE, framework, {
        sourceCardId: sourceId!,
      }),
    );
  };
  return { engine, matching, sourceId: sourceId!, damagedId, healthyId, smallId };
}

describe("TargetFilter HP comparisons use the remaining HP", () => {
  it("compares a printed number with the HP that is left", () => {
    const { matching, damagedId, healthyId, smallId } = setup();

    expect(
      matching({ attributeFilters: [{ attribute: "hp", comparison: "lte", value: 2 }] }),
    ).toEqual([damagedId, smallId]);
    expect(
      matching({ attributeFilters: [{ attribute: "hp", comparison: "gte", value: 4 }] }),
    ).toEqual([healthyId]);
  });

  it("uses the remaining HP of the source as well", () => {
    const { engine, matching, sourceId, damagedId, smallId } = setup();
    engine.getG().damage[sourceId] = 2;

    expect(
      matching({
        attributeFilters: [
          { attribute: "hp", comparison: "lte", value: { ref: "source", stat: "hp" } },
        ],
      }),
    ).toEqual([damagedId, smallId]);
  });

  it("ranks the lowest and highest HP by what is left", () => {
    const { matching, damagedId, healthyId } = setup();

    expect(matching({ lowest: "hp" })).toEqual([damagedId]);
    expect(matching({ highest: "hp" })).toEqual([healthyId]);
  });
});
