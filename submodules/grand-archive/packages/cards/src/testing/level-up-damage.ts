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
import { answerDecision, passEffectsStack } from "./decisions.ts";
const level = entryConditionResponse("level-up-damage-probe", {
  kind: "level-up",
  subject: { kind: "champion", player: "controller" },
});

/** Blank champion faces and a synthetic level-up action isolate both routes to a real level-up event. */
export function proveLevelUpDamage(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  own: boolean,
  abilityId: string,
) {
  for (const actor of ["p1", "p2"])
    for (const opposing of [false, true])
      for (const present of [false, true])
        for (const method of ["materialize", "effect"])
          it(`${actor}: opponent levels=${opposing}, source present=${present}, ${method}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const starter = lineageTestChampion("Spirit", 0),
              successor = lineageTestChampion("Successor", 1);
            const zones = () => ({
              field: [woodlandSquirrels],
              hand: [level],
              memory: [woodlandSquirrels],
              "material-deck": [successor],
            });
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: opposing ? "playerTwo" : "playerOne",
              phase: method === "materialize" ? "materialize" : "main",
              playerOne: {
                id: actor,
                champion: starter,
                zones: {
                  ...zones(),
                  field: [...zones().field, ...(present ? [card] : [])],
                  banishment: present ? [] : [card],
                },
              },
              playerTwo: { id: other, champion: starter, zones: zones() },
            });
            const source = game.player(actor).card(card).objectId;
            const hero = game.player(actor).card(starter).objectId,
              foe = game.player(other).card(starter).objectId;
            const p = game.player(opposing ? other : actor);
            if (method === "materialize") p.materialize(successor);
            else p.activate(level);
            for (let step = 0; step < 2; step++) {
              const wait = game.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              game.player(wait.playerId).pass();
            }
            expect(game.state.objects[opposing ? foe : hero]!.activeDefinitionId).toBe(
              successor.canonicalId,
            );
            expect(game.state.objects[hero]!.damage).toBe(0);
            expect(game.state.objects[foe]!.damage).toBe(0);
            const enabled = present && (own ? !opposing : opposing);
            if (enabled && own) {
              expect(game.state.decision).toMatchObject({
                kind: "announce-triggered-ability",
                playerId: actor,
              });
              for (const ids of [
                [],
                [hero],
                [source],
                [game.player(other).card(woodlandSquirrels, { zone: "field" }).objectId],
                [foe, foe],
              ]) {
                const before = game.state;
                expect(() =>
                  answerDecision(game, "announce-triggered-ability", {
                    targets: { "target-1": ids },
                  }),
                ).toThrow();
                expect(game.state).toEqual(before);
              }
            } else {
              expect(game.state.decision).toBeNull();
              expect(
                game.state.stack.filter(
                  (item) => item.kind === "triggered-ability" && item.ability.id === abilityId,
                ),
              ).toHaveLength(enabled ? 1 : 0);
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            if (enabled && own)
              answerDecision(game, "announce-triggered-ability", {
                targets: { "target-1": [foe] },
              });
            passEffectsStack(game);
            expect(game.state.objects[hero]!.damage).toBe(0);
            expect(game.state.objects[foe]!.damage).toBe(enabled ? (own ? 4 : 2) : 0);
            for (const player of [actor, other])
              expect(
                game.markedDamage(
                  game.player(player).card(woodlandSquirrels, { zone: "field" }).objectId,
                ),
              ).toBe(0);
            expect(game.state.decision).toBeNull();
          });
}
