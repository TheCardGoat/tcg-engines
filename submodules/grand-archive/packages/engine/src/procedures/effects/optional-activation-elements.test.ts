import { blitzCharger, sparkAlight, steelSlug, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveEffect,
} from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";
function settle(game: GrandArchiveTestEngine) {
  for (let step = 0; step < 32 && game.state.stack.length && !game.state.decision; step++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}
function answer(game: GrandArchiveTestEngine, value: unknown) {
  const decision = game.state.decision;
  if (!decision) throw new Error("Expected a decision");
  game.player(decision.playerId).execute({
    move: "answer-decision",
    decisionId: decision.id,
    stateVersion: decision.stateVersion,
    answer: value,
  });
}

function effectChampion(
  effect: GrandArchiveEffect,
  fire = false,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  return {
    canonicalId: "element-champion",
    slug: "element-champion",
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: "element-champion:face:default",
        catalogId: "element-champion",
        name: "Element Fixture",
        cost: { kind: "memory", amount: 0 },
        elements: fire ? ["NORM", "FIRE"] : ["NORM"],
        stats: { level: 0, life: 20 },
        typeLine: { supertypes: [], types: ["CHAMPION"], classes: ["SPIRIT"], subtypes: [] },
        rulesText: "",
        abilities: [
          {
            id: "elementFixture-a1",
            kind: "activated",
            activation: "ability",
            text: "Effect-granted play fixture",
            cost: { kind: "pay-reserve", amount: 0 },
            effect,
          },
        ],
      },
    },
  };
}

function withFollowUp(effect: GrandArchiveEffect): GrandArchiveEffect {
  return {
    kind: "sequence",
    effects: [
      effect,
      {
        kind: "add-counter",
        counter: { named: "continued" },
        subject: { kind: "source" },
        amount: 1,
      },
    ],
  };
}

function restore(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}

describe("Optional activation elemental preflight", () => {
  for (const mode of ["missing", "enabled", "explicitly-ignored"] as const)
    it(`${mode} elements preserve a completable optional decision`, () => {
      const champion = effectChampion(
        {
          kind: "optional",
          player: "controller",
          allOrNothing: true,
          effect: {
            kind: "activate-card",
            subject: { kind: "each", collection: { zones: ["hand"], player: "controller" } },
            payCosts: false,
            ignoreElementRequirements: mode === "explicitly-ignored",
          },
        },
        mode === "enabled",
      );
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: { champion, zones: { hand: [sparkAlight] } },
        playerTwo: { champion },
      });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        target = q.card(champion);
      p.activateAbility(p.card(champion), "elementFixture-a1");
      settle(game);
      expect(game.state.decision?.kind).toBe("resolve-optional-effect");
      if (mode === "missing") {
        const before = game.state;
        expect(() => answer(game, true)).toThrow("cannot be fully performed");
        expect(game.state).toEqual(before);
        answer(game, false);
        settle(game);
        expect(p.cards(sparkAlight, { zone: "hand" })).toHaveLength(1);
      } else {
        answer(game, true);
        settle(game);
        expect(game.state.decision?.kind).toBe("announce-effect-activation");
        answer(game, { targets: { "target-1": [target.objectId] } });
        settle(game);
        expect(p.cards(sparkAlight, { zone: "graveyard" })).toHaveLength(1);
      }
      expect(game.state.objects[target.objectId]!.damage).toBe(mode === "missing" ? 0 : 2);
      expect(p.zone("memory")).toHaveLength(0);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeFalsy();
    });
});

describe("Mandatory activation during resolution", () => {
  for (const kind of ["activate-card", "play-card"] as const)
    for (const actor of ["p1", "p2"])
      it(`${actor}: ${kind} continues past a missing element without skipping the legal card`, () => {
        const champion = effectChampion(
          withFollowUp({
            kind,
            subject: { kind: "each", collection: { zones: ["hand"], player: "controller" } },
            payCosts: false,
          }),
        );
        const setup = (id: string) => ({
          id,
          champion,
          zones: { hand: [sparkAlight, woodlandSquirrels] },
        });
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: setup("p1"),
          playerTwo: setup("p2"),
        });
        const player = game.player(actor);
        const host = player.card(champion);
        const legal = player.card(woodlandSquirrels);
        player.activateAbility(host, "elementFixture-a1");
        settle(game);
        expect(game.state.decision).toMatchObject({
          kind: "announce-effect-activation",
          playerId: actor,
          cardId: legal.objectId,
        });
        const resumed = restore(game);
        expect(() => answer(resumed, false)).toThrow();
        answer(resumed, {});
        settle(resumed);
        expect(resumed.state.decision).toBeNull();
        expect(resumed.state.stack).toHaveLength(0);
        expect(resumed.player(actor).cards(sparkAlight, { zone: "hand" })).toHaveLength(1);
        expect(resumed.state.objects[legal.objectId]?.zone).toBe("field");
        expect(resumed.state.objects[host.objectId]?.counters["named:continued"]).toBe(1);
      });
});

describe("Play instructions with sequential payments", () => {
  for (const actor of ["p1", "p2"]) {
    for (const kind of ["materialize-card", "activate-card", "play-card"] as const) {
      for (const payable of [1, 2]) {
        it(`${actor}: ${kind} reassesses the second card after paying for the first, payable=${payable}`, () => {
          const material = kind === "materialize-card";
          const card = material ? steelSlug : blitzCharger;
          const champion = effectChampion(
            withFollowUp({
              kind,
              subject: {
                kind: "each",
                collection: { zones: ["banishment"], player: "controller" },
              },
              payCosts: true,
            }),
            true,
          );
          const setup = (id: string) => ({
            id,
            champion,
            zones: {
              banishment: [card, card],
              hand: Array.from({ length: material ? 0 : 3 * payable }, () => woodlandSquirrels),
              memory: Array.from({ length: material ? payable : 0 }, () => woodlandSquirrels),
            },
          });
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: setup("p1"),
            playerTwo: setup("p2"),
          });
          const host = game.player(actor).card(champion);
          game.player(actor).activateAbility(host, "elementFixture-a1");
          settle(game);
          const announce = () => {
            expect(game.state.decision).toMatchObject({
              kind: material ? "announce-effect-materialization" : "announce-effect-activation",
              playerId: actor,
            });
            const before = game.state;
            expect(() => answer(game, false)).toThrow();
            expect(game.state).toEqual(before);
            const reservePayment = game
              .player(actor)
              .zone("hand")
              .slice(0, 3)
              .map((c) => ({ kind: "card", cardId: c.objectId }));
            answer(game, material ? {} : { reservePayment });
            settle(game);
          };
          announce();
          game = restore(game);
          if (payable === 2) announce();
          // A mandatory action with no remaining payment must advance
          // to the next instruction without asking for an illegal decline.
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          expect(game.player(actor).cards(card, { zone: "field" })).toHaveLength(payable);
          expect(game.player(actor).cards(card, { zone: "banishment" })).toHaveLength(2 - payable);
          expect(game.player(actor).zone("hand")).toHaveLength(0);
          expect(game.player(actor).zone("memory")).toHaveLength(material ? 0 : 3 * payable);
          expect(game.state.objects[host.objectId]?.counters["named:continued"]).toBe(1);
        });
      }
    }
  }
});
