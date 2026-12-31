import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";
import { advanceToRecollection } from "./aging-potion.ts";

export function proveClassBonusVigor(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
): void {
  for (const actor of ["p1", "p2"])
    for (const matching of [true, false])
      it(`${actor}: Vigor wakes only its source on end-trigger resolution, class=${matching}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        const champion = createClassBonusTestChampion(card, matching, "activation-discount");
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion,
            zones: {
              field: [card, woodlandSquirrels],
              "main-deck": [woodlandSquirrels, woodlandSquirrels],
            },
          },
          playerTwo: {
            id: other,
            champion,
            zones: { field: [card], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
          },
        });
        const p = game.player(actor),
          q = game.player(other),
          source = p.card(card).objectId,
          control = p.card(woodlandSquirrels, { zone: "field" }).objectId;
        for (const attacker of [p.card(card), p.card(woodlandSquirrels, { zone: "field" })]) {
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== actor)
            game.player(wait.playerId).pass();
          p.declareAttack(attacker, q.card(champion));
          game.resolveCombatWithoutRetaliation();
          expect(game.state.objects[attacker.objectId]!.states.has("rested")).toBe(true);
        }
        for (let step = 0; step < 16 && game.state.turn.phase !== "end"; step++) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
        expect(game.state.turn.phase).toBe("end");
        expect(game.state.objects[source]!.states.has("rested")).toBe(true);
        const triggers = game.state.stack.filter((item) => item.kind === "triggered-ability");
        expect(triggers).toHaveLength(matching ? 1 : 0);
        if (matching) expect(triggers[0]!.sourceId).toBe(source);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        passEffectsStack(game);
        expect(game.state.objects[source]!.states.has("rested")).toBe(!matching);
        expect(game.state.objects[control]!.states.has("rested")).toBe(true);
        advanceToRecollection(game, other);
        expect(game.state.objects[source]!.states.has("rested")).toBe(!matching);
        expect(game.state.objects[control]!.states.has("rested")).toBe(true);
      });
}
