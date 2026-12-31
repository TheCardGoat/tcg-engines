import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { hairpinOfTransience } from "./hairpin-of-transience.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { baubleOfMending } from "../../DOA/items/bauble-of-mending.ts";
import { wornGearblade } from "../../P24/weapons/worn-gearblade.ts";
import { rapidDeploymentNexus } from "../../RDO/domains/rapid-deployment-nexus.ts";
import { deepSeaFractal } from "../../FTC/phantasias/deep-sea-fractal.ts";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers xl3tzqhlt1-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const own of [false, true])
      for (const targetCard of [
        giantTortoise,
        baubleOfMending,
        wornGearblade,
        rapidDeploymentNexus,
        deepSeaFractal,
      ])
        for (const payTax of [false, true])
          it(`${actor}: class=${bonus}, own=${own}, target=${targetCard.slug}, pays=${payTax}`, () => {
            const champion = createClassBonusTestChampion(
              hairpinOfTransience,
              bonus,
              "activation-discount",
            );
            const field = [
              giantTortoise,
              baubleOfMending,
              wornGearblade,
              rapidDeploymentNexus,
              deepSeaFractal,
            ];
            const zones = {
              field,
              hand: Array.from({ length: 5 }, () => woodlandSquirrels),
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            };
            const owner = { champion, zones: { ...zones, field: [...field, hairpinOfTransience] } };
            const foe = { champion, zones };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1"),
              controller = own ? p : q;
            const source = p.card(hairpinOfTransience),
              target = controller.card(targetCard);
            const activate = (ids: (typeof target.objectId)[]) =>
              game
                .player(actor)
                .activateAbility(source, "xl3tzqhlt1-a1", { targets: { "target-1": ids } });
            const before = structuredClone(game.state);
            if (!bonus) {
              expect(() => activate([target.objectId])).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            for (const ids of [
              [],
              [p.card(champion).objectId],
              [q.card(champion).objectId],
              [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
              [target.objectId, target.objectId],
            ]) {
              expect(() => activate(ids)).toThrow();
              expect(game.state).toEqual(before);
            }
            activate([target.objectId]);
            expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
            expect(game.state.objects[target.objectId]?.counters.wither ?? 0).toBe(0);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            expect(game.state.objects[target.objectId]?.counters.wither).toBe(3);
            for (const player of [p, q])
              for (const card of field) {
                const id = player.card(card).objectId;
                if (id !== target.objectId)
                  expect(game.state.objects[id]?.counters.wither ?? 0).toBe(0);
              }
            game = restoreImbuedEntry(game);
            advanceToMain(game, controller.id, game.state.turn.number);
            passEffectsStack(game);
            expect(game.state.decision?.kind).toBe("resolve-effect-payment");
            expect(game.state.decision?.playerId).toBe(controller.id);
            game = restoreImbuedEntry(game);
            const payment = game
              .player(controller.id)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 3)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
            const tax = structuredClone(game.state),
              memory = game.state.zones[controller.id].memory.length;
            expect(() =>
              answerDecision(game, "resolve-effect-payment", {
                reservePayment: payment.slice(0, 2),
              }),
            ).toThrow();
            expect(game.state).toEqual(tax);
            answerDecision(
              game,
              "resolve-effect-payment",
              payTax ? { reservePayment: payment } : false,
            );
            if (game.state.decision?.kind === "resolve-counter-allocation")
              answerDecision(game, "resolve-counter-allocation", {
                allocations: payTax ? [{ objectId: target.objectId, amount: 3 }] : [],
              });
            passEffectsStack(game);
            expect(game.state.zones[controller.id].memory).toHaveLength(memory + (payTax ? 3 : 0));
            const destination = requireSingleFace(targetCard).typeLine.supertypes.includes(
              "REGALIA",
            )
              ? "banishment"
              : "graveyard";
            expect(game.state.objects[target.objectId]?.zone).toBe(payTax ? "field" : destination);
            expect(game.state.objects[target.objectId]?.counters.wither ?? 0).toBe(0);
            game = restoreImbuedEntry(game);
            advanceToMain(game, controller.id, game.state.turn.number);
            passEffectsStack(game);
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
          });

for (const actor of ["p1", "p2"])
  it(`${actor}: targeting itself pays banishment but fizzles without counters`, () => {
    const champion = createClassBonusTestChampion(hairpinOfTransience, true, "activation-discount");
    const owner = { champion, zones: { field: [hairpinOfTransience] } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : { champion }) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : { champion }) },
    });
    const p = game.player(actor),
      source = p.card(hairpinOfTransience);
    p.activateAbility(source, "xl3tzqhlt1-a1", { targets: { "target-1": [source.objectId] } });
    expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
    game = restoreImbuedEntry(game);
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.counters.wither ?? 0).toBe(0);
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
  });
