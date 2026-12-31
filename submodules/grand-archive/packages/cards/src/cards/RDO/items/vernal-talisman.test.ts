import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { vernalTalisman } from "./vernal-talisman.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { meadowbloomDryad } from "../../DOA/allies/meadowbloom-dryad.ts";
import { ferventBeastmaster } from "../../DOA/allies/fervent-beastmaster.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers dW5uyngvJW-a1 */
/** @covers dW5uyngvJW-a2 */
describe("Vernal Talisman — preserved payment and Class Bonus entry draw", () => {
  for (const matching of [false, true])
    for (const count of [0, 1, 2, 3])
      it(`class=${matching}, preserved cards=${count}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(vernalTalisman, matching, "activation-discount"),
        );
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: "playerTwo",
          playerOne: {
            champion,
            zones: {
              field: Array.from({ length: count }, () => meadowbloomDryad),
              "material-deck": [vernalTalisman, trainingSword],
              "main-deck": [woodlandSquirrels, woodlandSquirrels],
            },
          },
          playerTwo: {
            champion,
            zones: {
              field: Array.from({ length: count }, () => ferventBeastmaster),
              "main-deck": [woodlandSquirrels],
            },
          },
        });
        const p = game.player("player-one"),
          q = game.player("player-two");
        const attackers = q.cards(ferventBeastmaster, { zone: "field" });
        for (const [index, ally] of p.cards(meadowbloomDryad, { zone: "field" }).entries()) {
          q.declareAttack(attackers[index]!, ally);
          game.resolveCombatWithoutRetaliation();
          passEffectsStack(game);
        }
        for (let step = 0; step < 64; step++) {
          const wait = game.waitState();
          if (wait.kind === "materialization-choice" && wait.playerId === p.id) break;
          if (wait.kind !== "opportunity") throw new Error(`Unexpected wait ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
        const preserved = p
          .cards(meadowbloomDryad, { zone: "material-deck" })
          .map((c) => c.objectId);
        expect(preserved).toHaveLength(count);
        for (const id of preserved)
          expect(game.state.objects[id]!.states.has("preserved")).toBe(true);
        const invalid = [
          [],
          [p.card(trainingSword).objectId],
          ...(preserved.length
            ? [
                [preserved[0]!],
                [preserved[0]!, preserved[0]!],
                [preserved[0]!, p.card(trainingSword).objectId],
              ]
            : []),
          ...(count > 2 ? [preserved] : []),
        ];
        for (const selection of invalid) {
          const before = game.state;
          expect(() => p.materialize(vernalTalisman, { costSelections: [selection] })).toThrow();
          expect(game.state).toEqual(before);
        }
        if (count < 2) return;
        const deck = p.zone("main-deck"),
          hand = p.zone("hand");
        p.materialize(vernalTalisman, { costSelections: [preserved.slice(0, 2)] });
        for (const id of preserved.slice(0, 2))
          expect(game.state.objects[id]!.zone).toBe("banishment");
        if (count === 3) expect(game.state.objects[preserved[2]!]!.zone).toBe("material-deck");
        expect(p.zone("hand")).toEqual(hand);
        expect(p.zone("main-deck")).toEqual(deck);
        p.pass();
        q.pass();
        expect(p.cards(vernalTalisman, { zone: "field" })).toHaveLength(1);
        expect(
          game.state.stack.some(
            (s) => s.kind === "triggered-ability" && s.ability.id === "dW5uyngvJW-a2",
          ),
        ).toBe(matching);
        expect(p.zone("hand")).toEqual(hand);
        passEffectsStack(game);
        expect(p.zone("hand")).toEqual([...hand, ...deck.slice(0, matching ? 1 : 0)]);
        expect(p.zone("main-deck")).toEqual(deck.slice(matching ? 1 : 0));
        expect(q.zone("hand")).toHaveLength(0);
      });
});

import { teraSight } from "../../DOA/actions/tera-sight.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers dW5uyngvJW-a3 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const route of [
      "immediate",
      "expired",
      "nontera",
      "opponent",
      "nonspell",
      "rested",
    ] as const)
      it(`${actor}: class=${bonus}, route=${route}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(vernalTalisman, bonus, "activation-discount"),
        );
        const setup = entryConditionResponse(`vernal-injure-${route}`, {
          kind: "sequence",
          effects: [
            {
              kind: "deal-damage",
              source: { kind: "source" },
              recipient: { kind: "champion", player: "controller" },
              amount: 5,
            },
            {
              kind: "deal-damage",
              source: { kind: "source" },
              recipient: { kind: "champion", player: "opponent" },
              amount: 5,
            },
            {
              kind: route === "rested" ? "rest" : "wake",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "type", oneOf: ["ITEM"] },
                },
              },
            },
          ],
        });
        const empower = entryConditionResponse("vernal-later-empower", {
          kind: "keyword-action",
          action: "empower",
          amount: 2,
        });
        const hand = [
          teraSight,
          teraSight,
          teraSight,
          empower,
          empower,
          fireball,
          ...Array.from({ length: 5 }, () => woodlandSquirrels),
        ];
        const owner = {
          champion,
          zones: {
            field: [vernalTalisman],
            hand: [setup, ...hand],
            "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: { hand, "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels) },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          hero = p.card(champion).objectId,
          foeHero = q.card(champion).objectId;
        p.activate(setup);
        passEffectsStack(game);
        const before = structuredClone(game.state);
        if (!bonus || route === "rested") {
          expect(() => p.activateAbility(vernalTalisman, "dW5uyngvJW-a3")).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(vernalTalisman, "dW5uyngvJW-a3");
        expect(game.state.objects[p.card(vernalTalisman).objectId]?.states.has("rested")).toBe(
          true,
        );
        expect(game.markedDamage(hero)).toBe(5);
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        expect(game.state.players[p.id]!.states.empower).toBe(3);
        const paid = structuredClone(game.state);
        expect(() => game.player(actor).activateAbility(vernalTalisman, "dW5uyngvJW-a3")).toThrow();
        expect(game.state).toEqual(paid);
        if (route === "expired") advanceToMain(game, p.id, game.state.turn.number);
        if (route === "nonspell") {
          game
            .player(actor)
            .activate(game.player(actor).cards(woodlandSquirrels, { zone: "hand" })[0]!, {
              reservePayment: [],
            });
          passEffectsStack(game);
        }
        if (route === "nontera") {
          game.player(actor).activate(fireball, {
            reservePayment: game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
            targets: { "target-1": [foeHero] },
          });
          passEffectsStack(game);
          expect(game.markedDamage(foeHero)).toBe(9);
        }
        if (route === "opponent") {
          for (const card of [empower, teraSight]) {
            game.player(actor).pass();
            game.player(q.id).activate(game.player(q.id).cards(card, { zone: "hand" })[0]!, {
              reservePayment: [],
            });
            passEffectsStack(game);
          }
          expect(game.markedDamage(foeHero)).toBe(5);
        }
        expect(game.markedDamage(hero)).toBe(5);
        for (let cast = 0; cast < 3; cast++) {
          if (cast > 0) {
            game.player(actor).activate(game.player(actor).cards(empower, { zone: "hand" })[0]!, {
              reservePayment: [],
            });
            passEffectsStack(game);
          }
          game = restoreImbuedEntry(game);
          const spell = game.player(actor).cards(teraSight, { zone: "hand" })[0]!;
          const prior = game.markedDamage(hero);
          game.player(actor).activate(spell, { reservePayment: [] });
          expect(game.markedDamage(hero)).toBe(prior);
          const entry = game.state.stack.find((item) => item.sourceId === spell.objectId);
          expect(entry?.activationStates.includes("empowered")).toBe(
            cast > 0 || (route !== "nontera" && route !== "expired"),
          );
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          const recovered = route !== "expired" && (route !== "nontera" || cast > 0);
          expect(game.markedDamage(hero)).toBe(recovered ? 4 : 5);
        }
        expect(game.state.stack).toHaveLength(0);
      });
