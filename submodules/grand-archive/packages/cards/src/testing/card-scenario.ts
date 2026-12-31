import { expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
  type GrandArchiveTestCardDefinition,
  type GrandArchiveTestPlayerFixture,
  type GrandArchiveTestFixture,
  type GrandArchiveCardInstanceRef,
} from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
  grantTestChampionLevel,
} from "./class-bonus-test-champion.ts";

export function copies(count: number, card: GrandArchiveTestCardDefinition = woodlandSquirrels) {
  return Array.from({ length: count }, () => card);
}

type Zones = NonNullable<GrandArchiveTestPlayerFixture["zones"]>;

/** Explicit hands, payments and outcomes keep the test independent of the compiled effect. */
export function cardScenario(
  card: GrandArchiveTestCardDefinition,
  {
    reserve = 0,
    matching = true,
    name,
    zones = {},
    opponent = {},
    phase,
    definitions,
    lineage,
    champion,
    opponentChampion,
    opponentLineage,
    randomSeed,
    level = 0,
    firstPlayer,
    life,
  }: {
    reserve?: number;
    matching?: boolean;
    name?: string;
    zones?: Zones;
    opponent?: Zones;
    phase?: GrandArchiveTestFixture["phase"];
    definitions?: GrandArchiveTestFixture["definitions"];
    lineage?: GrandArchiveTestPlayerFixture["lineage"];
    champion?: GrandArchiveTestCardDefinition;
    opponentChampion?: GrandArchiveTestCardDefinition;
    opponentLineage?: GrandArchiveTestPlayerFixture["lineage"];
    randomSeed?: number;
    level?: number;
    life?: number;
    firstPlayer?: GrandArchiveTestFixture["firstPlayer"];
  } = {},
) {
  function starter() {
    const starterFace = enableAllTestElements(
      createClassBonusTestChampion(card, matching, "activation-discount"),
    );
    const base = level ? grantTestChampionLevel(starterFace, level) : starterFace;
    if (!name && !life) return base;
    const face = requireSingleFace(base);
    return {
      ...base,
      layout: {
        kind: "single-faced" as const,
        face: {
          ...face,
          ...(name ? { lineageName: name } : {}),
          ...(life ? { stats: { ...face.stats, life } } : {}),
        },
      },
    };
  }
  const own = champion ?? starter();
  const game = GrandArchiveTestEngine.startFixture({
    phase,
    definitions,
    randomSeed,
    firstPlayer,
    playerOne: {
      champion: own,
      lineage,
      preserveMainDeckOrder: true,
      zones: { ...zones, hand: [...(zones.hand ?? []), ...copies(reserve)] },
    },
    playerTwo: {
      champion: opponentChampion ?? own,
      lineage: opponentLineage,
      zones: opponent,
      preserveMainDeckOrder: true,
    },
  });
  return scenarioHandles(game);
}

export function scenarioHandles(
  game: GrandArchiveTestEngine,
  actor = "player-one",
  opponent = "player-two",
) {
  const p = game.player(actor),
    q = game.player(opponent);
  const object = (ref: GrandArchiveCardInstanceRef) => game.state.objects[ref.objectId]!;
  const stat = (ref: GrandArchiveCardInstanceRef, property: "power" | "life" | "level") =>
    deriveGrandArchiveNumericProperty(object(ref), property, {
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
    });
  const pay = (amount: number) => {
    const cards = p.cards(woodlandSquirrels, { zone: "hand" }).slice(-amount);
    if (!amount) return [];
    if (cards.length < amount) throw new Error("Missing reserve cards in test hand");
    return cards.map(({ objectId }) => ({ kind: "card" as const, cardId: objectId }));
  };
  /** Check both adjacent prices against the same state, then pay the exact price. */
  const activateFor = (
    card: Parameters<typeof p.activate>[0],
    cost: number,
    options: Omit<NonNullable<Parameters<typeof p.activate>[1]>, "reservePayment"> = {},
  ) => {
    const before = game.state,
      memory = p.zone("memory").length;
    for (const wrong of [cost - 1, cost + 1]) {
      if (wrong < 0) continue;
      const reservePayment = pay(wrong);
      expect(() => p.activate(card, { ...options, reservePayment })).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(card, { ...options, reservePayment: pay(cost) });
    expect(p.zone("memory")).toHaveLength(memory + cost);
  };
  return { game, p, q, stat, object, pay, activateFor };
}

export function resumeScenario(
  game: GrandArchiveTestEngine,
  actor = "player-one",
  opponent = "player-two",
) {
  const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
  return scenarioHandles(
    GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(game.program, snapshot),
    ),
    actor,
    opponent,
  );
}
