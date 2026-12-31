import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { theMajesticSpirit } from "../allies/the-majestic-spirit.ts";
import { describe, it, expect } from "vitest";
import { incarnateMajesty } from "./incarnate-majesty.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { hoarfrostSpine } from "../../AMB/weapons/hoarfrost-spine.ts";
import { sweetAmbrosia } from "../../P24/items/sweet-ambrosia.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";

/** @covers 7dl5j4lx6x-a1 */
describe("incarnateMajesty — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: incarnateMajesty, printedCost: 12 });
});

/** @covers 7dl5j4lx6x-a2 */
describe("Incarnate Majesty — banished Regalia weapon discount", () => {
  for (const matching of [false, true])
    for (const weapons of [0, 2, 10, 13])
      it(`combines ${weapons} qualifying cards with Efficiency=${matching}`, () => {
        const champion = enableAllTestElements(
          grantTestChampionLevel(
            createClassBonusTestChampion(incarnateMajesty, matching, "activation-discount"),
            2,
          ),
        );
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              hand: [incarnateMajesty, ...Array.from({ length: 13 }, () => woodlandSquirrels)],
              banishment: [
                ...Array.from({ length: weapons }, () => trainingSword),
                hoarfrostSpine,
                sweetAmbrosia,
                woodlandSquirrels,
              ],
              graveyard: [trainingSword],
              "material-deck": [trainingSword],
            },
          },
          playerTwo: { champion, zones: { banishment: [trainingSword, trainingSword] } },
        });
        const p = game.player("player-one");
        const expected = Math.max(0, 12 - weapons - (matching ? 2 : 0));
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = game.state;
        if (expected) {
          expect(() =>
            p.activate(incarnateMajesty, { reservePayment: pay(expected - 1) }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        const banished = p.zone("banishment");
        p.activate(incarnateMajesty, { reservePayment: pay(expected) });
        expect(p.zone("memory")).toHaveLength(expected);
        expect(p.zone("banishment")).toEqual(banished);
        expect(p.cards(incarnateMajesty, { zone: "effects-stack" })).toHaveLength(1);
      });
});

/** @covers 7dl5j4lx6x-a3 */
for (const zone of ["material-deck", "banishment", "graveyard"] as const)
  it(`puts only The Majestic Spirit onto the field without materializing it, initially in ${zone}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(incarnateMajesty, {
      matching: false,
      reserve: 13,
      zones: {
        hand: [incarnateMajesty],
        "material-deck": [trainingSword],
        banishment: [giantTortoise],
        ...(zone === "material-deck"
          ? { "material-deck": [trainingSword, theMajesticSpirit] }
          : zone === "banishment"
            ? { banishment: [giantTortoise, theMajesticSpirit] }
            : { graveyard: [theMajesticSpirit] }),
      },
      opponent: { "material-deck": [theMajesticSpirit] },
    });
    const spirit = p.card(theMajesticSpirit);
    activateFor(incarnateMajesty, 12);
    passEffectsStack(game);
    if (zone !== "graveyard") {
      for (const invalid of [
        p.card(trainingSword),
        p.card(giantTortoise),
        q.card(theMajesticSpirit),
      ])
        expect(() => answerDecision(game, "resolve-effect-choice", [invalid.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [spirit.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(spirit).zone).toBe(zone === "graveyard" ? zone : "field");
    expect(object(q.card(theMajesticSpirit)).zone).toBe("material-deck");
  });

describe("Incarnate Majesty — mixed-zone search", () => {
  for (const locations of ["neither", "private", "public", "both"] as const) {
    const hasPrivate = locations === "private" || locations === "both";
    const hasPublic = locations === "public" || locations === "both";
    for (const decline of locations === "private" ? [true, false] : [false]) {
      it(`requires a match in public banishment even when the material deck also has one (${locations}, decline=${decline})`, () => {
        const champion = enableAllTestElements(
          grantTestChampionLevel(
            createClassBonusTestChampion(incarnateMajesty, true, "activation-discount"),
            2,
          ),
        );
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              "material-deck": [trainingSword, ...(hasPrivate ? [theMajesticSpirit] : [])],
              banishment: hasPublic ? [theMajesticSpirit] : [],
              hand: [incarnateMajesty, ...Array.from({ length: 10 }, () => woodlandSquirrels)],
            },
          },
          playerTwo: { champion, zones: { "material-deck": [theMajesticSpirit] } },
        });
        const p = game.player("player-one"),
          enemy = game.player("player-two");
        p.activate(incarnateMajesty, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        if (locations !== "neither") {
          expect(game.state.decision?.kind).toBe("resolve-effect-choice");
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [enemy.card(theMajesticSpirit).objectId]),
          ).toThrow();
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]),
          ).toThrow();
          if (hasPublic) expect(() => answerDecision(game, "resolve-effect-choice", [])).toThrow();
          expect(
            p
              .legalCommands()
              .some(
                (c) =>
                  c.command.move === "answer-decision" && JSON.stringify(c.command.answer) === "[]",
              ),
          ).toBe(!hasPublic);
          answerDecision(
            game,
            "resolve-effect-choice",
            decline
              ? []
              : [
                  p.card(theMajesticSpirit, { zone: hasPrivate ? "material-deck" : "banishment" })
                    .objectId,
                ],
          );
          passEffectsStack(game);
        }
        expect(game.state.decision).toBeNull();
        expect(p.cards(theMajesticSpirit, { zone: "field" })).toHaveLength(
          locations !== "neither" && !decline ? 1 : 0,
        );
        expect(p.cards(theMajesticSpirit, { zone: "banishment" })).toHaveLength(
          locations === "both" ? 1 : 0,
        );
        expect(p.cards(theMajesticSpirit, { zone: "material-deck" })).toHaveLength(decline ? 1 : 0);
        expect(p.card(incarnateMajesty, { zone: "graveyard" })).toBeDefined();
      });
    }
  }
});
