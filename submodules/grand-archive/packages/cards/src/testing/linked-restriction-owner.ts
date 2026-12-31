import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { expect, it } from "vitest";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
  grandArchiveTestFace,
} from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";
import { restoreImbuedEntry } from "./imbued-entry.ts";
import { trainingSword } from "../cards/AMB/weapons/training-sword.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";

/** The attachment's own controller enables its printed bonus; its host may oppose that player. */
export function proveLinkedRestrictionOwner(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  hostKind: "ally" | "weapon",
  stat: "power" | "life",
  minimumLevel = 0,
) {
  const face = grandArchiveTestFace(card),
    cost = face.cost;
  if (cost.kind === "none" || typeof cost.amount !== "number")
    throw new Error("Expected fixed cost");
  const amount = cost.amount,
    material = cost.kind === "memory",
    hostCard = hostKind === "ally" ? giantTortoise : trainingSword;
  for (const ownClass of [false, true])
    for (const opposingClass of [false, true])
      for (const opposingHost of [false, true])
        for (const level of minimumLevel ? [minimumLevel - 1, minimumLevel] : [0])
          it(`attachment bonus class=${ownClass}, level=${level}, opposing class=${opposingClass}, opposing host=${opposingHost}`, () => {
            const champion = (matching: boolean, currentLevel: number) =>
              enableAllTestElements(
                grantTestChampionLevel(
                  createClassBonusTestChampion(card, matching, "activation-discount"),
                  currentLevel,
                ),
              );
            const game = GrandArchiveTestEngine.startFixture({
              phase: material ? "materialize" : "main",
              playerOne: {
                champion: champion(ownClass, level),
                zones: {
                  field: [hostCard],
                  hand: material
                    ? []
                    : [card, ...Array.from({ length: amount }, () => woodlandSquirrels)],
                  "material-deck": material ? [card] : [],
                  memory: material ? Array.from({ length: amount }, () => woodlandSquirrels) : [],
                  "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
                },
              },
              playerTwo: {
                champion: champion(opposingClass, level >= minimumLevel ? 0 : minimumLevel + 1),
                zones: {
                  field: [hostCard],
                  "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
                },
              },
            });
            const p = game.player("player-one"),
              q = game.player("player-two"),
              host = (opposingHost ? q : p).card(hostCard),
              other = (opposingHost ? p : q).card(hostCard);
            const targets = { "intrinsic-link-target": [host.objectId] };
            if (material) p.materialize(card, { targets });
            else
              p.activate(card, {
                targets,
                reservePayment: p
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              });
            passEffectsStack(game);
            const base = stat === "life" ? 6 : 1,
              expected = base + (ownClass && level >= minimumLevel ? 2 : 0);
            for (const current of [game, restoreImbuedEntry(game)]) {
              const value = (id: typeof host.objectId) =>
                deriveGrandArchiveNumericProperty(current.state.objects[id]!, stat, {
                  program: current.program,
                  state: current.state,
                  controllerId: p.id,
                  bindings: {},
                });
              expect(value(host.objectId)).toBe(expected);
              expect(value(other.objectId)).toBe(base);
            }
          });
}
