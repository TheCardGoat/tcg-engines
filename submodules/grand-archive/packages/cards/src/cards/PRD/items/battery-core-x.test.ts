import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aquatechShield } from "./aquatech-shield.ts";
import { batteryCoreX } from "./battery-core-x.ts";

/** @covers oqhB00zhaD-a2 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 1, 2])
    for (const expired of [false, true])
      it(`${actor}: ${count} linked VelTech items; expired=${expired}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(batteryCoreX, false, "activation-discount"),
        );
        const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
        const owner = {
          champion,
          zones: {
            field: [batteryCoreX, woodlandSquirrels],
            hand: [
              ...Array.from({ length: count }, () => aquatechShield),
              ...Array.from({ length: 6 }, () => woodlandSquirrels),
            ],
            "main-deck": deck,
          },
        };
        const foe = { champion, zones: { "main-deck": deck } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          ally = p.card(woodlandSquirrels, { zone: "field" }),
          source = p.card(batteryCoreX);
        for (let i = 0; i < count; i++) {
          p.activate(p.cards(aquatechShield, { zone: "hand" })[0]!, {
            targets: { "intrinsic-link-target": [ally.objectId] },
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 3)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(game);
        }
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "oqhB00zhaD-a2", {
            targets: { "target-ally": [q.card(champion).objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "oqhB00zhaD-a2", { targets: { "target-ally": [ally.objectId] } });
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        passEffectsStack(game);
        if (expired) advanceToMain(game, actor, game.state.turn.number);
        game = restoreImbuedEntry(game);
        const current = game.player(actor),
          opponent = game.player(q.id);
        const prior = game.markedDamage(opponent.card(champion).objectId);
        current.declareAttack(
          current.card(woodlandSquirrels, { zone: "field" }),
          opponent.card(champion),
        );
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(opponent.card(champion).objectId) - prior).toBe(
          1 + (expired ? 0 : 2 * count),
        );
      });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

for (const actor of ["p1", "p2"])
  it(`${actor}: an attack on an ally does not consume the next champion attack`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(batteryCoreX, false, "activation-discount"),
    );
    const wake = entryConditionResponse("battery-wake-allies", {
      kind: "wake",
      subject: {
        kind: "each",
        collection: {
          zones: ["field"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ALLY"] },
        },
      },
    });
    const owner = {
      champion,
      zones: {
        field: [batteryCoreX, woodlandSquirrels],
        hand: [aquatechShield, wake, wake, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { field: [giantTortoise] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      ally = p.card(woodlandSquirrels, { zone: "field" }),
      hero = q.card(champion);
    p.activate(aquatechShield, {
      targets: { "intrinsic-link-target": [ally.objectId] },
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    p.activateAbility(p.card(batteryCoreX), "oqhB00zhaD-a2", {
      targets: { "target-ally": [ally.objectId] },
    });
    passEffectsStack(game);
    p.declareAttack(ally, q.card(giantTortoise));
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(q.card(giantTortoise).objectId)).toBe(1);
    p.activate(p.cards(wake, { zone: "hand" })[0]!);
    passEffectsStack(game);
    p.declareAttack(ally, hero);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(hero.objectId)).toBe(3);
    p.activate(p.card(wake, { zone: "hand" }));
    passEffectsStack(game);
    p.declareAttack(ally, hero);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(hero.objectId)).toBe(4);
  });
