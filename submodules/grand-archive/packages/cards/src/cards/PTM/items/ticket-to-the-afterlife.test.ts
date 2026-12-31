import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { ticketToTheAfterlife } from "./ticket-to-the-afterlife.ts";
import { hauntingApparition } from "../../RDO/allies/haunting-apparition.ts";
import { maledictumVitae } from "../../SP4/actions/maledictum-vitae.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers E09lX95cb9-a1 @covers E09lX95cb9-a2 */
describe("Ticket to the Afterlife — distinct ability and card costs", () => {
  for (const copies of [0, 1, 2])
    for (const opposing of [0, 2])
      for (const mode of ["graveyard-ability", "graveyard-card", "hand-card"] as const)
        it(`copies=${copies}, opposing=${opposing}, ${mode}`, () => {
          const base = lineageTestChampion("Alice", 0);
          const champion = enableAllTestElements({
            ...base,
            layout: {
              kind: "single-faced",
              face: { ...requireSingleFace(base), elements: ["NORM", "UMBRA"] },
            },
          });
          const sourceCard = mode === "graveyard-ability" ? maledictumVitae : hauntingApparition;
          const cost =
            mode === "hand-card" ? 3 : Math.max(0, (mode === "graveyard-card" ? 5 : 2) - copies);
          const game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              champion,
              zones: {
                field: Array.from({ length: copies }, () => ticketToTheAfterlife),
                hand: [
                  ...(mode === "hand-card" ? [sourceCard] : []),
                  ...Array.from({ length: cost + 1 }, () => woodlandSquirrels),
                ],
                graveyard: [
                  ...(mode !== "hand-card" ? [sourceCard] : []),
                  ticketToTheAfterlife,
                  woodlandSquirrels,
                ],
              },
            },
            playerTwo: {
              champion,
              zones: { field: Array.from({ length: opposing }, () => ticketToTheAfterlife) },
            },
          });
          const p = game.player("player-one"),
            q = game.player("player-two"),
            source = p.card(sourceCard),
            fuel = p.card(woodlandSquirrels, { zone: "graveyard" });
          const payment = (n: number) =>
            p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const activate = (n: number) =>
            mode === "graveyard-ability"
              ? p.activateAbility(source, "24I0xn0OQ1-a3", {
                  reservePayment: payment(n),
                  costSelections: [[fuel.objectId]],
                  targets: { "target-champion": [q.card(champion).objectId] },
                })
              : p.activate(source, {
                  reservePayment: payment(n),
                  ...(mode === "graveyard-card" ? { activationMethod: "ephemerate" as const } : {}),
                });
          const before = game.state;
          for (const n of [...(cost > 0 ? [cost - 1] : []), cost + 1]) {
            expect(() => activate(n)).toThrow();
            expect(game.state).toEqual(before);
          }
          activate(cost);
          expect(p.zone("memory")).toHaveLength(cost);
          expect(q.zone("memory")).toHaveLength(0);
          if (mode === "graveyard-ability")
            expect(game.state.objects[fuel.objectId]!.zone).toBe("banishment");
          passEffectsStack(game);
          expect(game.state.decision).toBeNull();
          expect(game.state.objects[source.objectId]!.zone).toBe(
            mode === "graveyard-ability" ? "inner-lineage" : "field",
          );
          if (mode !== "graveyard-ability")
            expect(game.state.objects[source.objectId]!.states.has("ephemeral")).toBe(
              mode === "graveyard-card",
            );
        });
});

/** @covers E09lX95cb9-a1 @covers E09lX95cb9-a2 */
for (const extras of [0, 1, 2])
  it(`a Specter ability on the field pays full reserve cost with ${extras + 1} Tickets`, () => {
    const champion = enableAllTestElements(lineageTestChampion("Alice", 0));
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: Array.from({ length: extras + 1 }, () => ticketToTheAfterlife),
          graveyard: [hauntingApparition],
          hand: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { champion },
    });
    const p = game.player("player-one"),
      source = p.cards(ticketToTheAfterlife)[0]!,
      fuel = p.card(hauntingApparition);
    const payment = (n: number) =>
      p
        .cards(woodlandSquirrels)
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const activate = (n: number) =>
      p.activateAbility(source, "E09lX95cb9-a3", {
        reservePayment: payment(n),
        costSelections: [[fuel.objectId]],
      });
    const before = game.state;
    for (const n of [0, 1, 3]) {
      expect(() => activate(n)).toThrow();
      expect(game.state).toEqual(before);
    }
    activate(2);
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    expect(game.state.objects[fuel.objectId]!.zone).toBe("banishment");
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
  });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";

/** @covers E09lX95cb9-a3 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const damage of [0, 1, 2, 4])
      for (const fuelCard of [hauntingApparition, maledictumVitae])
        it(`${actor}: Alice=${bonus}, damage=${damage}, Specter=${fuelCard.slug}`, () => {
          const champion = lineageTestChampion(bonus ? "Alice" : "Other", 0);
          const foeChampion = lineageTestChampion("Opponent", 0);
          const setup = entryConditionResponse(`ticket-damage-${damage}`, {
            kind: "sequence",
            effects: [
              {
                kind: "deal-damage",
                source: { kind: "source" },
                recipient: { kind: "champion", player: "controller" },
                amount: damage,
              },
              {
                kind: "deal-damage",
                source: { kind: "source" },
                recipient: { kind: "champion", player: "opponent" },
                amount: damage,
              },
            ],
          });
          const owner = {
            champion,
            zones: {
              field: [ticketToTheAfterlife],
              hand: [setup, fuelCard, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
              graveyard: [hauntingApparition, maledictumVitae, woodlandSquirrels],
            },
          };
          const foe = { champion: foeChampion, zones: { graveyard: [fuelCard] } };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(ticketToTheAfterlife).objectId,
            hero = p.card(champion).objectId,
            otherHero = q.card(foeChampion).objectId;
          const fuel = p.card(fuelCard, { zone: "graveyard" }).objectId;
          p.activate(setup);
          passEffectsStack(game);
          const pay = () =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const before = structuredClone(game.state);
          for (const ids of [
            [],
            [p.card(fuelCard, { zone: "hand" }).objectId],
            [q.card(fuelCard).objectId],
            [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
            [fuel, fuel],
          ]) {
            expect(() =>
              p.activateAbility(ticketToTheAfterlife, "E09lX95cb9-a3", {
                reservePayment: pay(),
                costSelections: [ids],
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          if (!bonus) {
            expect(() =>
              p.activateAbility(ticketToTheAfterlife, "E09lX95cb9-a3", {
                reservePayment: pay(),
                costSelections: [[fuel]],
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(ticketToTheAfterlife, "E09lX95cb9-a3", {
            reservePayment: pay(),
            costSelections: [[fuel]],
          });
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.objects[fuel]?.zone).toBe("banishment");
          expect(game.state.zones[p.id].memory).toHaveLength(2);
          expect(game.markedDamage(hero)).toBe(damage);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          passEffectsStack(game);
          expect(game.markedDamage(hero)).toBe(Math.max(0, damage - 2));
          expect(game.markedDamage(otherHero)).toBe(damage);
          const remaining = game
            .player(actor)
            .card(fuelCard === hauntingApparition ? maledictumVitae : hauntingApparition, {
              zone: "graveyard",
            }).objectId;
          const rested = structuredClone(game.state);
          expect(() =>
            game.player(actor).activateAbility(ticketToTheAfterlife, "E09lX95cb9-a3", {
              reservePayment: pay(),
              costSelections: [[remaining]],
            }),
          ).toThrow();
          expect(game.state).toEqual(rested);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });
