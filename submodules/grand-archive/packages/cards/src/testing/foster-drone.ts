import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { automatonDrone } from "../cards/ALC/tokens/automaton-drone.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { advanceToRecollection } from "./aging-potion.ts";
import { passEffectsStack } from "./decisions.ts";

// Rules: Keywords/Foster 1; Game Terms/Fostered 2–4 (only becomes fostered once).
export function proveFosterDrone(card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>) {
  for (const actor of ["p1", "p2"])
    for (const damage of ["none", "source", "other"] as const)
      it(`${actor}: Foster summons once, recent damage=${damage}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        const champion = createClassBonusTestChampion(card, false, "activation-discount");
        const deck = Array.from({ length: 16 }, () => woodlandSquirrels);
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [automatonDrone],
          firstPlayer: "playerTwo",
          playerOne: {
            id: actor,
            champion,
            zones: { field: [card, giantTortoise], "main-deck": deck },
          },
          playerTwo: {
            id: other,
            champion,
            zones: { field: [woodlandSquirrels], "main-deck": deck },
          },
        });
        const source = game.player(actor).card(card).objectId;
        const fostered = () => game.state.objects[source]!.states.has("fostered");
        const drones = (player: string) =>
          game.player(player).cards(automatonDrone, { zone: "field" });
        if (damage !== "none") {
          game
            .player(other)
            .declareAttack(
              woodlandSquirrels,
              damage === "source"
                ? game.player(actor).card(card)
                : game.player(actor).card(giantTortoise),
            );
          game.resolveCombatWithoutRetaliation();
        }
        expect(fostered()).toBe(false);
        advanceToRecollection(game, actor);
        expect(game.markedDamage(source)).toBe(0);
        expect(drones(actor)).toHaveLength(0);
        if (damage === "source") {
          expect(game.state.stack).toHaveLength(0);
          expect(fostered()).toBe(false);
          advanceToRecollection(game, other);
          expect(drones(actor)).toHaveLength(0);
          advanceToRecollection(game, actor);
        }
        for (let step = 0; !fostered() && step < 16; step++) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected Foster wait: ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
        expect(fostered()).toBe(true);
        expect(
          game.state.stack.some(
            (item) =>
              item.kind === "triggered-ability" && item.ability.id === `${card.canonicalId}-a2`,
          ),
        ).toBe(true);
        expect(drones(actor)).toHaveLength(0);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        passEffectsStack(game);
        expect(drones(actor)).toHaveLength(1);
        expect(drones(other)).toHaveLength(0);
        const token = game.state.objects[drones(actor)[0]!.objectId]!;
        expect(token).toMatchObject({ ownerId: actor, controllerId: actor, isToken: true });
        expect(token.states.has("rested")).toBe(false);
        advanceToRecollection(game, other);
        passEffectsStack(game);
        advanceToRecollection(game, actor);
        passEffectsStack(game);
        expect(fostered()).toBe(true);
        expect(drones(actor)).toHaveLength(1);
        expect(drones(other)).toHaveLength(0);
      });
}
