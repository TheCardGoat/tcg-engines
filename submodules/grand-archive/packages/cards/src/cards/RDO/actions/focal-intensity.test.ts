import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fracturedMemories } from "../../P25/masteries/fractured-memories.ts";

import { proveFixedDamageAction } from "../../../testing/fixed-damage-action.ts";
import { focalIntensity } from "./focal-intensity.ts";

/** @covers IM2SpTAKfp-a1 */
describe("Focal Intensity — fixed damage", () => {
  proveFixedDamageAction({
    card: focalIntensity,
    cost: 1,
    damage: 1,
    targetKind: "unit",
  });
});

/** @covers IM2SpTAKfp-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const sheen of [-1, 0, 1, 2, 3])
      for (const accept of [false, true])
        it(`${actor}: Merlin=${bonus}, sheen=${sheen}, accept=${accept}`, () => {
          const champion = enableAllTestElements(
            lineageTestChampion(bonus ? "Merlin" : "Other", 0),
          );
          const setup = entryConditionResponse(
            "focal-sheen",
            sheen < 0
              ? { kind: "no-op" }
              : {
                  kind: "sequence",
                  effects: [
                    { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
                    {
                      kind: "add-counter",
                      subject: {
                        kind: "mastery",
                        player: "controller",
                        name: "Fractured Memories",
                      },
                      counter: { named: "sheen" },
                      amount: sheen,
                    },
                  ],
                },
          );
          const owner = { champion, zones: { hand: [focalIntensity, setup, woodlandSquirrels] } };
          const foe = { champion };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [fracturedMemories],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          let p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const hero = p.card(champion),
            enemy = q.card(champion),
            source = p.card(focalIntensity);
          p.activate(setup);
          passEffectsStack(game);
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== p.id)
            game.player(wait.playerId).pass();
          p.activate(source, {
            reservePayment: [
              { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
            ],
            targets: { "target-1": [enemy.objectId] },
          });
          passEffectsStack(game);
          expect(game.markedDamage(enemy.objectId)).toBe(1);
          if (bonus && sheen >= 2) {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-optional-effect",
              playerId: p.id,
            });
            game = restoreImbuedEntry(game);
            p = game.player(actor);
            q = game.player(q.id);
            answerDecision(game, "resolve-optional-effect", accept);
          } else expect(game.state.decision).toBeNull();
          passEffectsStack(game);
          const applied = bonus && sheen >= 2 && accept;
          expect(game.state.players[p.id]!.mastery?.counters["named:sheen"] ?? 0).toBe(
            Math.max(0, sheen) - (applied ? 2 : 0),
          );
          expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(
            applied ? 2 : 0,
          );
          expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        });
