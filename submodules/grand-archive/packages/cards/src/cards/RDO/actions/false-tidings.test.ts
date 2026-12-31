import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { crystalOfEmpowerment } from "../../DOA/items/crystal-of-empowerment.ts";
import { falseTidings } from "./false-tidings.ts";

/** @covers OgqsRSQVX6-a1 */
for (const lost of [false, true])
  it(`gives our Crystal to an opponent, then draws only on a transfer, removed=${lost}`, () => {
    const { game, p, q, object, pay, activateFor } = cardScenario(falseTidings, {
      reserve: 4,
      zones: {
        field: [crystalOfEmpowerment, trainingSword],
        hand: [falseTidings],
        "main-deck": copies(6),
      },
      opponent: { field: [crystalOfEmpowerment], "main-deck": copies(6) },
    });
    const crystal = p.card(crystalOfEmpowerment),
      deck = p.zone("main-deck"),
      other = q.zone("main-deck");
    const targets = (ref = crystal, who = q) => ({
      "target-opponent": [who.id],
      "target-crystal": [ref.objectId],
    });
    for (const bad of [
      targets(crystal, p),
      targets(p.card(trainingSword)),
      targets(q.card(crystalOfEmpowerment)),
    ])
      expect(() => p.activate(falseTidings, { targets: bad, reservePayment: pay(3) })).toThrow();
    activateFor(falseTidings, 3, { targets: targets() });
    if (lost) p.activateAbility(crystal, "dmfoA7jOjy-a1");
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(deck.slice(lost ? 0 : 2));
    expect(q.zone("main-deck")).toEqual(other);
    if (lost) expect(object(crystal).zone).toBe("banishment");
    else {
      expect(object(crystal).controllerId).toBe(q.id);
      advanceToMain(game, q.id);
      expect(object(crystal).controllerId).toBe(q.id);
    }
  });

describe("False Tidings", () => {
  for (const actor of ["p1", "p2"]) {
    for (const scenario of [
      "transfer",
      "lose target",
      "no crystal",
      "free play",
      "unpayable",
    ] as const) {
      it(`${actor}: ${scenario}`, () => {
        const champion = createClassBonusTestChampion(falseTidings, true, "activation-discount");
        const natural = scenario === "transfer" || scenario === "lose target";
        const other = actor === "p1" ? "p2" : "p1";
        // A synthetic mandatory grant checks that both targets and the payment are available.
        const grant = entryConditionResponse("tidings", {
          kind: "activate-card",
          subject: { kind: "each", collection: { zones: ["banishment"], player: "controller" } },
          payCosts: scenario === "unpayable",
        });
        const owner = {
          id: actor,
          champion,
          zones: {
            field: [woodlandSquirrels, ...(scenario === "no crystal" ? [] : [channelingStone])],
            hand: natural
              ? [falseTidings, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels]
              : [grant],
            banishment: natural ? [] : [falseTidings],
            "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          },
        };
        const opponent = { id: other, champion, zones: { field: [channelingStone] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: actor === "p1" ? owner : opponent,
          playerTwo: actor === "p1" ? opponent : owner,
        });
        const p = game.player(actor),
          q = game.player(other);
        const source = p.card(falseTidings);
        const foreign = q.card(channelingStone);
        if (!natural) {
          p.activate(grant);
          passEffectsStack(game);
          if (scenario !== "free play") {
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
            expect(p.zone("hand")).toHaveLength(0);
            return;
          }
          expect(game.state.decision).toMatchObject({
            kind: "announce-effect-activation",
            playerId: actor,
            cardId: source.objectId,
          });
        }
        const stone = p.card(channelingStone);
        const submit = (opponent: typeof p.id, crystal: typeof stone.objectId) => {
          const targets = { "target-opponent": [opponent], "target-crystal": [crystal] };
          if (natural)
            p.activate(source, {
              targets,
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
          else answerDecision(game, "announce-effect-activation", { targets });
        };
        const before = game.state;
        expect(() => submit(p.id, stone.objectId)).toThrow();
        expect(() => submit(q.id, foreign.objectId)).toThrow();
        expect(() => submit(q.id, p.card(woodlandSquirrels, { zone: "field" }).objectId)).toThrow();
        expect(game.state).toEqual(before);
        submit(q.id, stone.objectId);
        expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
        expect(p.zone("memory")).toHaveLength(natural ? 3 : 0);
        if (scenario === "lose target") p.activateAbility(stone, "EBWWwvSxr3-a1");
        const restored = restoreImbuedEntry(game);
        passEffectsStack(restored);
        const transfer = scenario !== "lose target";
        expect(restored.state.objects[source.objectId]?.zone).toBe("graveyard");
        expect(restored.state.objects[stone.objectId]?.zone).toBe(
          transfer ? "field" : "banishment",
        );
        if (transfer)
          expect(restored.state.objects[stone.objectId]).toMatchObject({
            controllerId: other,
            ownerId: actor,
          });
        expect(restored.state.objects[foreign.objectId]?.controllerId).toBe(other);
        expect(restored.player(actor).zone("hand")).toHaveLength(transfer ? 2 : 0);
        expect(restored.player(other).zone("hand")).toHaveLength(0);
        expect(restored.state.stack).toHaveLength(0);
      });
    }
  }
});
