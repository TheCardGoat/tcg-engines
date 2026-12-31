import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { penumbralWaltz } from "../cards/MRC/actions/penumbral-waltz.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";
import { passEffectsStack } from "./decisions.ts";
const probe = entryConditionResponse("preventable-three-self", {
  kind: "deal-damage",
  source: { kind: "source" },
  recipient: { kind: "champion", player: "controller" },
  amount: 3,
});

export function proveEntrySelfDamage(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  material: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const prevention of [false, true])
        it(`${actor}: class=${matching}, prevention=${prevention}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = enableAllTestElements(
            createClassBonusTestChampion(card, matching, "activation-discount"),
          );
          let game = GrandArchiveTestEngine.startFixture({
            phase: material ? "materialize" : "main",
            playerOne: {
              id: actor,
              champion,
              zones: {
                hand: [penumbralWaltz, probe, ...(material ? [] : [card, woodlandSquirrels])],
                "material-deck": material ? [card] : [],
                field: [woodlandSquirrels],
              },
            },
            playerTwo: { id: other, champion, zones: { field: [woodlandSquirrels] } },
          });
          let p = game.player(actor);
          const hero = p.card(champion).objectId,
            foe = game.player(other).card(champion).objectId;
          if (material) p.materialize(card);
          else
            p.activate(card, {
              reservePayment: [
                { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
              ],
            });
          p.pass();
          game.player(other).pass();
          expect(game.state.stack).toHaveLength(1);
          expect(game.state.objects[hero]!.damage).toBe(0);
          if (prevention) {
            const wait = game.waitState();
            if (wait.kind === "opportunity" && wait.playerId !== actor)
              game.player(wait.playerId).pass();
            p.activate(penumbralWaltz, { variables: { X: 0 } });
          }
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          p = game.player(actor);
          passEffectsStack(game);
          const damage = material ? (prevention ? 1 : 4) : 3;
          expect(game.state.objects[hero]!.damage).toBe(damage);
          expect(game.state.objects[foe]!.damage).toBe(0);
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== actor)
            game.player(wait.playerId).pass();
          p.activate(probe);
          passEffectsStack(game);
          expect(game.state.objects[hero]!.damage).toBe(damage + (prevention && !material ? 0 : 3));
          for (const player of [actor, other])
            expect(
              game.markedDamage(
                game.player(player).card(woodlandSquirrels, { zone: "field" }).objectId,
              ),
            ).toBe(0);
          expect(game.state.decision).toBeNull();
        });
}
