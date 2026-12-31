import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { tonicOfRemembrance } from "./tonic-of-remembrance.ts";

/** @covers uqrptjej4m-a1 */
describe("Tonic of Remembrance Brew", () => {
  proveBrewPotion({
    card: tonicOfRemembrance,
    reserveCost: 3,
    ingredients: [fraysia, blightroot],
    wrongIngredients: [fraysia, manaroot],
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers uqrptjej4m-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const count of [0, 1, 2, 3, 4, 8])
      for (let take = 0; take <= Math.min(3, count); take++)
        it(`${actor}: class=${bonus}, memory=${count}, take=${take}`, () => {
          const champion = createClassBonusTestChampion(
            tonicOfRemembrance,
            bonus,
            "activation-discount",
          );
          const owner = {
            champion,
            zones: {
              field: [tonicOfRemembrance],
              hand: [woodlandSquirrels],
              memory: Array.from({ length: count }, () => woodlandSquirrels),
              graveyard: [woodlandSquirrels],
            },
          };
          const foe = { champion, zones: { memory: [woodlandSquirrels] } };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(tonicOfRemembrance),
            memory = p.zone("memory").map((c) => c.objectId),
            hand = p.zone("hand").map((c) => c.objectId),
            opposingMemory = q.zone("memory").map((c) => c.objectId);
          const before = structuredClone(game.state);
          if (!bonus) {
            expect(() => p.activateAbility(source, "uqrptjej4m-a2")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(source, "uqrptjej4m-a2");
          expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
          expect(game.state.zones[p.id].memory).toEqual(memory);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          const selected = take === 0 ? [] : memory.slice(-take).reverse();
          if (count > 0) {
            expect(game.state.decision?.kind).toBe("resolve-effect-choice");
            expect(game.state.decision?.playerId).toBe(p.id);
            game = restoreImbuedEntry(game);
            const choosing = structuredClone(game.state);
            const invalid = [
              [source.objectId],
              [hand[0]!],
              [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
              opposingMemory,
              [memory[0]!, memory[0]!],
              ...(count > 3 ? [memory.slice(0, 4)] : []),
            ];
            for (const ids of invalid) {
              expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
              expect(game.state).toEqual(choosing);
            }
            answerDecision(game, "resolve-effect-choice", selected);
            passEffectsStack(game);
          } else if (game.state.decision?.kind === "resolve-effect-choice") {
            answerDecision(game, "resolve-effect-choice", []);
            passEffectsStack(game);
          }
          for (let snapshot = 0; snapshot < 2; snapshot++) {
            expect(game.state.zones[p.id].memory).toEqual(
              memory.filter((id) => !selected.includes(id)),
            );
            expect(new Set(game.state.zones[p.id].hand)).toEqual(new Set([...hand, ...selected]));
            expect(game.state.zones[q.id].memory).toEqual(opposingMemory);
            expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.decision).toBeNull();
            game = restoreImbuedEntry(game);
          }
        });

import { reposition } from "../../ALC/actions/reposition.ts";
for (const actor of ["p1", "p2"])
  it(`${actor}: memory cards added by a response are selectable on resolution`, () => {
    const champion = createClassBonusTestChampion(tonicOfRemembrance, true, "activation-discount");
    const owner = {
      champion,
      zones: { field: [tonicOfRemembrance], hand: [reposition, woodlandSquirrels] },
    };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : { champion }) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : { champion }) },
    });
    const p = game.player(actor),
      payment = p.card(woodlandSquirrels);
    p.activateAbility(tonicOfRemembrance, "uqrptjej4m-a2");
    expect(game.state.zones[p.id].memory).toHaveLength(0);
    p.activate(reposition, {
      reservePayment: [{ kind: "card", cardId: payment.objectId }],
      targets: { "target-1": [p.card(champion).objectId] },
    });
    game = restoreImbuedEntry(game);
    passEffectsStack(game);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    answerDecision(game, "resolve-effect-choice", [payment.objectId]);
    passEffectsStack(game);
    expect(game.state.objects[payment.objectId]?.zone).toBe("hand");
    expect(game.state.zones[p.id].memory).toHaveLength(0);
    expect(game.state.stack).toHaveLength(0);
  });
