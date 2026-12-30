import { describe, expect, it } from "vite-plus/test";
import type { UnitCard } from "@tcg/gundam-types";
import {
  GundamTestEngine,
  PLAYER_ONE,
  activeResources,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import * as cardExports from "./index.ts";

/** Printed link conditions, as in tools/gundam-card-parser/data/scraped. */
const printed: readonly (readonly [cardNumber: string, linkCondition: string])[] = [
  ["ST01-002", "[Amuro Ray]"],
  ["ST01-003", "[Kai Shiden]"],
  ["ST01-004", "[Hayato Kobayashi]"],
  ["ST01-007", "[Suletta Mercury]"],
  ["ST02-002", "[Heero Yuy]"],
  ["ST02-003", "[Trowa Barton]"],
  ["ST02-004", "[Quatre Raberba Winner]"],
  ["ST02-007", "(OZ) Trait"],
  ["ST03-002", "[Angelo Sauper]"],
  ["ST03-003", "(Neo Zeon) Trait"],
  ["ST03-009", "[Ramba Ral]"],
  ["ST04-002", "[Kira Yamato]"],
  ["ST04-003", "[Mu La Flaga]"],
  ["ST04-007", "[Athrun Zala]"],
  ["ST04-009", "[Miguel Ayman]"],
  ["ST05-002", "[Mikazuki Augus]"],
  ["ST05-005", "[Akihiro Altland]"],
  ["ST05-008", "(Gjallarhorn) Trait"],
  ["ST06-002", "[Amate Yuzuriha (Machu)]"],
  ["ST06-003", "[Gaia]"],
  ["ST06-007", "[Ortega]"],
  ["ST06-008", "(Clan) Trait"],
];

const units = (Object.values(cardExports) as unknown[]).filter(
  (value): value is UnitCard =>
    typeof value === "object" && value !== null && (value as { type?: unknown }).type === "unit",
);

function pilotFor(linkCondition: string) {
  const name = /^\[(.+)\]$/.exec(linkCondition)?.[1];
  const trait = /^\((.+)\) Trait$/.exec(linkCondition)?.[1];
  return createMockPilot({
    level: 1,
    cost: 1,
    apBonus: 0,
    hpBonus: 0,
    ...(name ? { name } : {}),
    ...(trait ? { traits: [trait.toLowerCase()] } : {}),
  });
}

describe.each(printed)("%s links with %s", (cardNumber, linkCondition) => {
  const versions = units.filter((unit) => unit.cardNumber === cardNumber);

  it("carries the printed link condition in every exported version", () => {
    expect(versions.length).toBeGreaterThan(0);
    for (const unit of versions) expect(unit.linkCondition).toBe(linkCondition);
  });

  it("attacks on the turn it is deployed once its Pilot is paired", () => {
    expect(versions.length).toBeGreaterThan(0);
    const pilot = pilotFor(linkCondition);
    const engine = GundamTestEngine.create({
      hand: [versions[0]!, pilot],
      deck: 5,
      resourceArea: activeResources(10),
    });
    const p1 = engine.asPlayer(PLAYER_ONE);

    const pilotId = p1.getHand()[1]!;
    expectSuccess(p1.deployUnit(versions[0]!));
    const unitId = p1.getCardsInZone("battleArea")[0]!;
    if (cardNumber === "ST04-002") {
      // Draws 1 and then discards 1 when deployed: discard the drawn card, not the Pilot.
      const drawn = p1.getHand().filter((cardId) => cardId !== pilotId);
      expect(drawn).toHaveLength(1);
      expectSuccess(p1.resolveEffect({ targets: drawn }));
    }
    expect(p1.getBoardView().pendingChoice).toBeUndefined();
    expectSuccess(p1.assignPilot(pilot, unitId));

    expectSuccess(p1.enterBattle(unitId, "direct"));
  });
});
