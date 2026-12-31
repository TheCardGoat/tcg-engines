import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "./champion-lineage.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";
import { passEffectsStack } from "./decisions.ts";
const level = entryConditionResponse("recovery-level", {
  kind: "level-up",
  subject: { kind: "champion", player: "controller" },
});
export function proveLevelUpRecovery(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  amount: number,
  abilityId: string,
) {
  for (const actor of ["p1", "p2"])
    for (const opposing of [false, true])
      for (const present of [false, true])
        for (const material of [false, true])
          for (const damage of [0, 1, 4])
            it(`${actor}: opponent levels=${opposing}, source=${present}, material=${material}, damage=${damage}`, () => {
              const other = actor === "p1" ? "p2" : "p1";
              const starter = lineageTestChampion("Spirit", 0),
                successor = lineageTestChampion("Successor", 1);
              // A fast fixture action injures both champions equally while level-up is pending.
              const injure = entryConditionResponse(`recovery-injury-${damage}`, {
                kind: "sequence",
                effects: [
                  {
                    kind: "deal-damage",
                    source: { kind: "source" },
                    recipient: { kind: "champion", player: "controller" },
                    amount: damage,
                  },
                  {
                    kind: "deal-damage",
                    source: { kind: "source" },
                    recipient: { kind: "champion", player: "opponent" },
                    amount: damage,
                  },
                ],
              });
              const zones = () => ({
                hand: [level, injure],
                memory: [woodlandSquirrels],
                "material-deck": [successor],
              });
              let game = GrandArchiveTestEngine.startFixture({
                firstPlayer: opposing ? "playerTwo" : "playerOne",
                phase: material ? "materialize" : "main",
                playerOne: {
                  id: actor,
                  champion: starter,
                  zones: {
                    ...zones(),
                    field: present ? [card] : [],
                    graveyard: present ? [] : [card],
                  },
                },
                playerTwo: { id: other, champion: starter, zones: zones() },
              });
              const p = game.player(opposing ? other : actor);
              const hero = game.player(actor).card(starter).objectId,
                foe = game.player(other).card(starter).objectId;
              if (material) p.materialize(successor);
              else p.activate(level);
              p.activate(injure);
              for (let step = 0; step < 2; step++) {
                const wait = game.waitState();
                if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                game.player(wait.playerId).pass();
              }
              expect(game.state.objects[hero]!.damage).toBe(damage);
              expect(game.state.objects[foe]!.damage).toBe(damage);
              for (let step = 0; step < 2; step++) {
                const wait = game.waitState();
                if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                game.player(wait.playerId).pass();
              }
              expect(game.state.objects[opposing ? foe : hero]!.activeDefinitionId).toBe(
                successor.canonicalId,
              );
              const enabled = present && !opposing;
              expect(
                game.state.stack.filter(
                  (item) => item.kind === "triggered-ability" && item.ability.id === abilityId,
                ),
              ).toHaveLength(enabled ? 1 : 0);
              expect(game.state.objects[hero]!.damage).toBe(damage);
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.state.objects[hero]!.damage).toBe(
                enabled ? Math.max(0, damage - amount) : damage,
              );
              expect(game.state.objects[foe]!.damage).toBe(damage);
              expect(game.state.decision).toBeNull();
            });
}
