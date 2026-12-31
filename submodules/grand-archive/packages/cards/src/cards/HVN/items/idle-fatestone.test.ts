import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { strengthenTheBonds } from "../../P25/actions/strengthen-the-bonds.ts";
import { describe, it, expect } from "vitest";
import { idleFatestone } from "./idle-fatestone.ts";
import { proveEntryTopFour } from "../../../testing/entry-top-four.ts";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { idleThoughts } from "../../DOA/actions/idle-thoughts.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers qiv63tpshe-a1 */
describe("Idle Fatestone — top-four ordering", () => proveEntryTopFour(idleFatestone, 2));

/** @covers qiv63tpshe-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const cost of [0, 1, 4])
      for (const response of [false, true])
        it(`${actor}: bonus=${bonus}, top cost=${cost}, draw response=${response}`, () => {
          const top = cost === 0 ? woodlandSquirrels : cost === 1 ? idleThoughts : giantTortoise;
          const next = cost % 2 === 0 ? idleThoughts : woodlandSquirrels;
          const draw = entryConditionResponse("idle-draw-response", {
            kind: "draw",
            player: "controller",
            amount: 1,
          });
          const owner = {
            champion: lineageTestChampion(bonus ? "Guo Jia" : "Other", 0),
            zones: {
              field: [idleFatestone],
              hand: [
                draw,
                woodlandSquirrels,
                woodlandSquirrels,
                woodlandSquirrels,
                woodlandSquirrels,
              ],
              "main-deck": [top, next],
            },
          };
          const foe = {
            champion: lineageTestChampion("Opponent", 0),
            zones: { "main-deck": [idleThoughts] },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            source = p.card(idleFatestone).objectId;
          const deck = [...game.state.zones[p.id]["main-deck"]];
          const payment = () =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const before = structuredClone(game.state);
          expect(() =>
            p.activateAbility(idleFatestone, "qiv63tpshe-a2", {
              reservePayment: payment().slice(0, 1),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          if (!bonus) {
            expect(() =>
              p.activateAbility(idleFatestone, "qiv63tpshe-a2", { reservePayment: payment() }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(idleFatestone, "qiv63tpshe-a2", { reservePayment: payment() });
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.objects[source]?.face).toBe("default");
          expect(game.state.zones[p.id].memory).toHaveLength(2);
          const paid = structuredClone(game.state);
          expect(() =>
            p.activateAbility(idleFatestone, "qiv63tpshe-a2", { reservePayment: payment() }),
          ).toThrow();
          expect(game.state).toEqual(paid);
          if (response) p.activate(draw);
          const history = game.state.eventHistory.length;
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          passEffectsStack(game);
          const even = response ? cost % 2 !== 0 : cost % 2 === 0;
          expect(game.state.objects[source]?.face).toBe(even ? "default" : "transformed");
          expect(game.state.objects[source]?.counters.buff ?? 0).toBe(even ? 1 : 0);
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.zones[p.id]["main-deck"]).toEqual(response ? deck.slice(1) : deck);
          const reveals = game.state.eventHistory
            .slice(history)
            .filter((e) => e.type === "card-revealed")
            .map((e) => e.objectId);
          expect(reveals).toEqual([deck[response ? 1 : 0]]);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

/** @covers ddfwa6m0e9-a1 */
for (const count of [1, 2, 3])
  it(`retains ${count} counters on transformation and gains all four keywords at two`, () => {
    const { p, game, object, stat, pay } = cardScenario(idleFatestone, {
      name: "Guo Jia",
      reserve: 8,
      zones: {
        field: [idleFatestone],
        hand: copies(count, strengthenTheBonds),
        "main-deck": [blitzMage, ...copies(5)],
      },
    });
    const stone = p.card(idleFatestone);
    for (const action of p.cards(strengthenTheBonds)) {
      p.activate(action, { reservePayment: pay(2), targets: { "target-1": [stone.objectId] } });
      passEffectsStack(game);
    }
    expect(stat(stone, "power")).toBeUndefined();
    p.activateAbility(stone, "qiv63tpshe-a2", { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(stone).face).toBe("transformed");
    expect([stat(stone, "power"), stat(stone, "life")]).toEqual([count, 2 + count]);
    const keywords = grandArchiveObjectActiveKeywords(game.program, game.state, object(stone));
    expect(keywords).toHaveLength(count >= 2 ? 4 : 0);
    if (count >= 2)
      expect(keywords).toEqual(
        expect.arrayContaining([
          { name: "vigor" },
          { name: "steadfast" },
          { name: "taunt" },
          { name: "retort", value: 2 },
        ]),
      );
  });
