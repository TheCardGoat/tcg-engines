import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { chargedManaplate } from "./charged-manaplate.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers jxhkurfp66-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const scenario of [
      "none",
      "three",
      "four",
      "five",
      "two-plus-two",
      "healed",
      "previous-turn",
      "opponent",
      "ally",
      "prevented",
    ])
      it(`${actor}: class=${bonus}, damage=${scenario}`, () => {
        const amount =
          scenario === "none"
            ? 0
            : scenario === "three"
              ? 3
              : scenario === "five"
                ? 5
                : scenario === "two-plus-two"
                  ? 2
                  : 4;
        const damage = entryConditionResponse(`manaplate-${scenario}`, {
          kind: "deal-damage",
          source: { kind: "source" },
          amount,
          recipient:
            scenario === "ally"
              ? {
                  kind: "each",
                  collection: {
                    zones: ["field"],
                    player: "controller",
                    filter: { kind: "type", oneOf: ["ALLY"] },
                  },
                }
              : { kind: "champion", player: scenario === "opponent" ? "opponent" : "controller" },
        });
        const heal = entryConditionResponse("manaplate-heal", {
          kind: "recover",
          player: "controller",
          amount: 4,
        });
        const prevent = entryConditionResponse("manaplate-prevent", {
          kind: "replacement",
          event: {
            name: "damage-dealt",
            recipient: {
              kind: "event-object",
              controller: "controller",
              filter: { kind: "type", oneOf: ["CHAMPION"] },
            },
          },
          operation: { kind: "prevent", amount: 2 },
          duration: { kind: "this-turn" },
        });
        const champion = createClassBonusTestChampion(
          chargedManaplate,
          bonus,
          "activation-discount",
        );
        const owner = {
          champion,
          zones: {
            field: [chargedManaplate, giantTortoise],
            hand: [damage, damage, heal, prevent],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: { "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels) },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(chargedManaplate).objectId;
        if (scenario === "prevented") {
          p.activate(prevent);
          passEffectsStack(game);
        }
        p.activate(p.cards(damage, { zone: "hand" })[0]!);
        passEffectsStack(game);
        if (scenario === "two-plus-two") {
          const partial = structuredClone(game.state);
          expect(() => p.activateAbility(chargedManaplate, "jxhkurfp66-a1")).toThrow();
          expect(game.state).toEqual(partial);
          p.activate(p.cards(damage, { zone: "hand" })[0]!);
          passEffectsStack(game);
        }
        if (scenario === "healed") {
          p.activate(heal);
          passEffectsStack(game);
          expect(game.markedDamage(p.card(champion).objectId)).toBe(0);
        }
        if (scenario === "previous-turn") advanceToMain(game, p.id, game.state.turn.number);
        game = restoreImbuedEntry(game);
        const enabled = bonus && ["four", "five", "two-plus-two", "healed"].includes(scenario);
        const before = structuredClone(game.state);
        if (!enabled) {
          expect(() =>
            game.player(actor).activateAbility(chargedManaplate, "jxhkurfp66-a1"),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        const hand = [...game.state.zones[p.id].hand],
          deck = [...game.state.zones[p.id]["main-deck"]];
        const otherDeck = [...game.state.zones[q.id]["main-deck"]];
        game.player(actor).activateAbility(chargedManaplate, "jxhkurfp66-a1");
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.zones[p.id].hand).toEqual(hand);
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        expect(game.state.zones[p.id].hand).toEqual([...hand, deck[0]]);
        expect(game.state.zones[p.id]["main-deck"]).toEqual(deck.slice(1));
        expect(game.state.zones[q.id]["main-deck"]).toEqual(otherDeck);
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });
