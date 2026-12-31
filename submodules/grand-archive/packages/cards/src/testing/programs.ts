import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  GrandArchiveTestEngine,
  type GrandArchiveTestFixture,
  type GrandArchiveTestPlayerFixture,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "./champion-lineage.ts";
import { requireSingleFace } from "./class-bonus-test-champion.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { spiritOfFire } from "../cards/DOA/champions/spirit-of-fire.ts";
import { powercell } from "../cards/MRC/tokens/powercell.ts";
import { servitor } from "./review-set.ts";
import { passEffectsStack } from "./decisions.ts";

export const fillers = (count: number) => Array.from({ length: count }, () => woodlandSquirrels);

// Give the fixture access to every element used by the Program cards. Real
// materialization and inherited effects use the printed champions instead.
function tamer(): GrandArchiveCard<GrandArchiveAbilityDefinition> {
  const base = lineageTestChampion("Beatrice", 0);
  const face = requireSingleFace(base);
  return {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        typeLine: { ...face.typeLine, classes: ["TAMER"], subtypes: ["TAMER"] },
        elements: ["NEOS", "WIND", "WATER", "FIRE"],
      },
    },
  };
}
export function programs(
  zones: GrandArchiveTestPlayerFixture["zones"],
  options: {
    champion?: GrandArchiveTestPlayerFixture["champion"];
    lineage?: GrandArchiveTestPlayerFixture["lineage"];
    enemy?: GrandArchiveTestPlayerFixture["zones"];
    opposingTamer?: boolean;
    phase?: GrandArchiveTestFixture["phase"];
  } = {},
) {
  const champion = options.champion ?? tamer();
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      preserveMainDeckOrder: true,
      ...(options.lineage ? { lineage: options.lineage } : {}),
      zones: {
        "main-deck": fillers(24),
        ...zones,
        hand: [...(zones?.hand ?? []), ...fillers(12)],
      },
    },
    playerTwo: {
      champion: options.opposingTamer ? tamer() : spiritOfFire,
      zones: { "main-deck": fillers(24), field: [woodlandSquirrels], ...options.enemy },
    },
    phase: options.phase ?? "main",
    definitions: [powercell, servitor],
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  type Id = ReturnType<typeof p.card>["objectId"];
  const pay = (n: number) =>
    p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, n)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  const link = (target: Id) => ({ "intrinsic-link-target": [target] });
  const resolve = () => passEffectsStack(game);
  const stat = (target: Id, property: "power" | "life") =>
    deriveGrandArchiveNumericProperty(game.state.objects[target]!, property, {
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
    });
  const keys = (target: Id) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[target]!).map(
      (k) => k.name,
    );
  return { game, p, q, champion, pay, link, stat, keys, resolve };
}
