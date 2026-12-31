import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { ominousShadow } from "../../EVP/tokens/ominous-shadow.ts";
import { shadowResonance } from "./shadow-resonance.ts";

/** @covers 10rsagp9m8-a1 @covers 10rsagp9m8-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const counters of [0, 3, 4, 5])
      for (const damage of [0, 1, 2, 5])
        it(`${actor}: Tristan=${bonus}, preparation=${counters}, damage=${damage}`, () => {
          const champion = enableAllTestElements(
            lineageTestChampion(bonus ? "Tristan" : "Other", 0),
          );
          const setup = entryConditionResponse("resonance-setup", {
            kind: "sequence",
            effects: [
              {
                kind: "deal-damage",
                source: { kind: "source" },
                recipient: { kind: "champion", player: "controller" },
                amount: damage,
              },
              {
                kind: "add-counter",
                subject: { kind: "champion", player: "controller" },
                counter: "preparation",
                amount: counters,
              },
            ],
          });
          const owner = {
            champion,
            zones: {
              hand: [shadowResonance, setup, woodlandSquirrels, woodlandSquirrels],
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: { "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels) },
          };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [ominousShadow],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          let p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const hero = p.card(champion),
            enemy = q.card(champion),
            source = p.card(shadowResonance),
            deck = p.zone("main-deck").map((c) => c.objectId);
          p.activate(setup);
          passEffectsStack(game);
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== p.id)
            game.player(wait.playerId).pass();
          p.activate(source, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          expect(game.markedDamage(hero.objectId)).toBe(damage);
          game = restoreImbuedEntry(game);
          p = game.player(actor);
          q = game.player(q.id);
          passEffectsStack(game);
          expect(game.markedDamage(hero.objectId)).toBe(Math.max(0, damage - 2));
          expect(game.markedDamage(enemy.objectId)).toBe(0);
          expect(p.zone("hand").map((c) => c.objectId)).toEqual([deck[0]]);
          expect(p.zone("main-deck").map((c) => c.objectId)).toEqual(deck.slice(1));
          expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(counters);
          expect(p.cards(ominousShadow, { zone: "field" })).toHaveLength(
            bonus && counters >= 4 ? 1 : 0,
          );
          expect(q.cards(ominousShadow, { zone: "field" })).toHaveLength(0);
        });
