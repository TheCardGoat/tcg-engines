import { describe } from "vitest";
import { fluvialFatestone } from "./fluvial-fatestone.ts";

import { proveRetortCard } from "../../../testing/retort-card.ts";
/** @covers oo0p7gxtf3-a2 */
describe("fluvialFatestone Retort", () => proveRetortCard(fluvialFatestone, 2, "fluvial"));

import { proveEntryTargetStat } from "../../../testing/entry-target-stat.ts";
/** @covers 3h93tgm72l-a2 */
describe("fluvialFatestone entry stat effect", () =>
  proveEntryTargetStat(fluvialFatestone, "life"));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { idleThoughts } from "../../DOA/actions/idle-thoughts.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers 3h93tgm72l-a3 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const deckSize of [0, 1, 2, 3])
      it(`${actor}: Fluvial transformation bonus=${bonus}, deck=${deckSize}`, () => {
        const owner = {
          champion: lineageTestChampion(bonus ? "Guo Jia" : "Other", 0),
          zones: {
            field: [fluvialFatestone],
            hand: Array.from({ length: 8 }, () => woodlandSquirrels),
            "main-deck": [idleThoughts, giantTortoise, woodlandSquirrels].slice(0, deckSize),
            graveyard: [woodlandSquirrels],
          },
        };
        const foe = {
          champion: lineageTestChampion("Opponent", 0),
          zones: { "main-deck": [giantTortoise, idleThoughts] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor);
        const q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(fluvialFatestone).objectId;
        const deck = [...game.state.zones[p.id]["main-deck"]];
        const grave = [...game.state.zones[p.id].graveyard];
        const opponentZones = structuredClone(game.state.zones[q.id]);
        const payment = () =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 4)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        for (const amount of [0, 3]) {
          expect(() =>
            p.activateAbility(fluvialFatestone, "3h93tgm72l-a3", {
              reservePayment: payment().slice(0, amount),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        if (!bonus) {
          expect(() =>
            p.activateAbility(fluvialFatestone, "3h93tgm72l-a3", {
              reservePayment: payment(),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        const paidCards = payment().map((c) => c.cardId);
        p.activateAbility(fluvialFatestone, "3h93tgm72l-a3", { reservePayment: payment() });
        expect(game.state.objects[source]?.states.has("rested")).toBe(true);
        expect(game.state.objects[source]?.face).toBe("default");
        expect(game.state.zones[p.id].memory).toEqual(paidCards);
        expect(game.state.zones[p.id]["main-deck"]).toEqual(deck);
        expect(game.state.zones[p.id].graveyard).toEqual(grave);
        const paid = structuredClone(game.state);
        expect(() =>
          p.activateAbility(fluvialFatestone, "3h93tgm72l-a3", {
            reservePayment: payment(),
          }),
        ).toThrow();
        expect(game.state).toEqual(paid);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        passEffectsStack(game);
        expect(game.state.objects[source]?.face).toBe("transformed");
        expect(game.state.objects[source]?.states.has("rested")).toBe(true);
        expect(game.state.zones[p.id].field).toContain(source);
        expect(game.state.zones[p.id]["main-deck"]).toEqual(deck.slice(2));
        expect(game.state.zones[p.id].graveyard).toEqual([...grave, ...deck.slice(0, 2)]);
        expect(game.state.zones[q.id]).toEqual(opponentZones);
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });
