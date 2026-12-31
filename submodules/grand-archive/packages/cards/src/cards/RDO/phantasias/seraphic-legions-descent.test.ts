import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { angelAttendant } from "../allies/angel-attendant.ts";
import { seraphicLegionsDescent } from "./seraphic-legions-descent.ts";

/** @covers QX72P4Xx1A-a2 */
for (const actor of ["p1", "p2"])
  for (const level of [2, 3, 4])
    for (const expire of level >= 3 ? [false, true] : [false])
      it(`${actor}, level ${level}, expired ${expire}: only a linked card may be activated this turn`, () => {
        const champion = enableAllTestElements(
          grantTestChampionLevel(
            createClassBonusTestChampion(seraphicLegionsDescent, false, "activation-discount"),
            level,
          ),
        );
        const deck = Array.from({ length: 10 }, () => woodlandSquirrels);
        const owner = {
          champion,
          zones: {
            hand: [seraphicLegionsDescent, ...Array.from({ length: 7 }, () => woodlandSquirrels)],
            "main-deck": [angelAttendant, ...deck],
            banishment: [angelAttendant],
          },
        };
        const foe = { champion, zones: { "main-deck": deck } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor);
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((card) => ({
              kind: "card" as const,
              cardId: card.objectId,
            }));
        const linked = p.card(angelAttendant, { zone: "main-deck" });
        const unlinked = p.card(angelAttendant, { zone: "banishment" });
        p.activate(seraphicLegionsDescent, { reservePayment: pay(3) });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [linked.objectId]);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.objects[linked.objectId]).toMatchObject({ zone: "banishment" });
        const source = p.card(seraphicLegionsDescent);
        const options = {
          reservePayment: pay(1),
          targets: { "target-banished-card": [linked.objectId] },
        };
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "QX72P4Xx1A-a2", {
            reservePayment: pay(1),
            targets: { "target-banished-card": [unlinked.objectId] },
          }),
        ).toThrow();
        expect(() => p.activate(linked, { reservePayment: pay(2) })).toThrow();
        expect(game.state).toEqual(before);
        if (level < 3) {
          expect(() => p.activateAbility(source, "QX72P4Xx1A-a2", options)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        for (const n of [0, 2]) {
          expect(() =>
            p.activateAbility(source, "QX72P4Xx1A-a2", {
              ...options,
              reservePayment: pay(n),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, "QX72P4Xx1A-a2", options);
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        passEffectsStack(game);
        if (expire) {
          advanceToMain(game, actor, game.state.turn.number);
          expect(() => p.activate(linked, { reservePayment: pay(2) })).toThrow();
          return;
        }
        expect(() => p.activate(unlinked, { reservePayment: pay(2) })).toThrow();
        p.activate(linked, { reservePayment: pay(2) });
        passEffectsStack(game);
        expect(game.state.objects[linked.objectId]!.zone).toBe("field");
      });

/** @covers QX72P4Xx1A-a1 */
for (const branch of ["deck", "hand and memory", "graveyard", "all", "none"])
  it(`links chosen Angels in all four zones but replaces hand and memory only, ${branch}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(seraphicLegionsDescent, {
      reserve: 4,
      zones: {
        hand: [seraphicLegionsDescent, angelAttendant, giantTortoise],
        memory: [angelAttendant],
        graveyard: [angelAttendant, giantTortoise],
        "main-deck": [angelAttendant, giantTortoise, ...copies(5)],
      },
      opponent: { graveyard: [angelAttendant], memory: [angelAttendant] },
    });
    const deck = p.card(angelAttendant, { zone: "main-deck" }),
      hand = p.card(angelAttendant, { zone: "hand" }),
      memory = p.card(angelAttendant, { zone: "memory" }),
      dead = p.card(angelAttendant, { zone: "graveyard" });
    const chosen = (label: string) => branch === label || branch === "all";
    activateFor(seraphicLegionsDescent, 3);
    passEffectsStack(game);
    for (const [zone, cards, bad] of [
      ["deck", [deck], [hand, p.card(giantTortoise, { zone: "main-deck" })]],
      [
        "hand and memory",
        [hand, memory],
        [q.card(angelAttendant, { zone: "memory" }), dead, p.card(giantTortoise, { zone: "hand" })],
      ],
      [
        "graveyard",
        [dead],
        [
          q.card(angelAttendant, { zone: "graveyard" }),
          p.card(giantTortoise, { zone: "graveyard" }),
        ],
      ],
    ] as const) {
      for (const ref of bad)
        expect(() => answerDecision(game, "resolve-effect-choice", [ref.objectId])).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        chosen(zone) ? cards.map((c) => c.objectId) : [],
      );
      passEffectsStack(game);
    }
    expect(p.zone("memory")).toHaveLength(4 + Number(chosen("hand and memory")));
    expect(p.zone("main-deck")).toHaveLength(
      7 - Number(chosen("deck")) - 2 * Number(chosen("hand and memory")),
    );
    expect(object(deck).zone).toBe(chosen("deck") ? "banishment" : "main-deck");
    expect(object(hand).zone).toBe(chosen("hand and memory") ? "banishment" : "hand");
    expect(object(memory).zone).toBe(chosen("hand and memory") ? "banishment" : "memory");
    expect(object(dead).zone).toBe(chosen("graveyard") ? "banishment" : "graveyard");
    expect(
      game.state.eventHistory.some(
        (e) =>
          e.type === "zone-reordered" &&
          e.zone === "main-deck" &&
          e.playerId === p.id &&
          e.cause?.kind === "rule" &&
          e.cause.rule === "shuffle-effect",
      ),
    ).toBe(true);
  });
