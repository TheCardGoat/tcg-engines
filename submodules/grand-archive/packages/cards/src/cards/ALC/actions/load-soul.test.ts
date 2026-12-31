import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";

import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { turbulentBullet } from "../items/turbulent-bullet.ts";
import { seekersRifle } from "../weapons/seekers-rifle.ts";
import { loadSoul } from "./load-soul.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  spiritOfWind,
  spiritOfFire,
  dianaKeenHuntress,
  dianaDeadlyDuelist,
  dianaCursebreaker,
  platedBullet,
} from "../../../index.ts";

/** @covers 8tuhuy4xip-a1 @covers 8tuhuy4xip-a2 */
describe("Load Soul — Bullet, Gun durability, and inherited life penalty", () => {
  it("materializes a Bullet, adds two durability, and moves under its champion", () => {
    const baseChampion = createClassBonusTestChampion(loadSoul, false, "activation-discount");
    if (baseChampion.layout.kind !== "single-faced") throw new Error("Expected test champion");
    const champion = {
      ...baseChampion,
      layout: {
        kind: "single-faced" as const,
        face: { ...baseChampion.layout.face, elements: ["NORM", "UMBRA", "WIND"] as const },
      },
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [loadSoul, woodlandSquirrels, woodlandSquirrels],
          field: [seekersRifle],
          "material-deck": [turbulentBullet],
        },
      },
      playerTwo: { champion },
    });
    const player = game.player("player-one");
    const source = player.card(loadSoul, { zone: "hand" });
    const championRef = player.card(champion, { zone: "field" });
    const gun = player.card(seekersRifle, { zone: "field" });
    const bullet = player.card(turbulentBullet, { zone: "material-deck" });
    player.activate(source, {
      reservePayment: player
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((card) => ({ kind: "card", cardId: card.objectId })),
    });
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [bullet.objectId]);
    expect(game.state.decision?.kind).toBe("announce-effect-materialization");
    answerDecision(game, "announce-effect-materialization", {});
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [gun.objectId]);
    passEffectsStack(game);

    expect(game.state.objects[bullet.objectId]!.zone).toBe("field");
    expect(game.state.objects[gun.objectId]!.counters.durability).toBe(4);
    expect(game.state.objects[source.objectId]!).toMatchObject({
      zone: "inner-lineage",
      hostId: championRef.objectId,
    });
    expect(
      deriveGrandArchiveNumericProperty(game.state.objects[championRef.objectId]!, "life", {
        program: game.program,
        state: game.state,
        controllerId: player.id,
        bindings: {},
      }),
    ).toBe(13);
  });
});

// The fixture arranges a real Diana lineage enabling Umbra; level-up is outside this test.
for (const actor of ["p1", "p2"]) {
  for (const scenario of [
    "no-bullet",
    "fail-find",
    "decline-announcement",
    "illegal-only",
    "illegal-alternative",
    "materialize",
    "decline-gun",
    "no-gun",
  ] as const) {
    it(`${actor}: Load Soul continues its independent Gun instruction after ${scenario}`, () => {
      const fire = scenario === "illegal-only" || scenario === "illegal-alternative";
      const base = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: actor,
          champion: fire ? spiritOfFire : spiritOfWind,
          lineage: [dianaKeenHuntress, dianaDeadlyDuelist, dianaCursebreaker],
          zones: {
            hand: [loadSoul, woodlandSquirrels, woodlandSquirrels],
            field: scenario === "no-gun" ? [] : [seekersRifle],
            "material-deck":
              scenario === "no-bullet"
                ? []
                : [turbulentBullet, ...(scenario === "illegal-alternative" ? [platedBullet] : [])],
          },
        },
        playerTwo: {
          id: actor === "p1" ? "p2" : "p1",
          champion: spiritOfWind,
          zones: { field: [seekersRifle] },
        },
      });
      const initial = base.player(actor);
      const sourceId = initial.card(loadSoul).objectId;
      initial.activate(loadSoul, {
        reservePayment: initial
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      const advance = (g: GrandArchiveTestEngine) => {
        for (let n = 0; !g.state.decision && g.state.stack.length > 0 && n < 20; n++) {
          const wait = g.waitState();
          if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
          g.player(wait.playerId).pass();
        }
      };
      const restore = (g: GrandArchiveTestEngine) =>
        GrandArchiveTestEngine.fromState(
          g.program,
          restoreGrandArchiveMatchSnapshot(
            g.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(g.state))),
          ),
        );
      advance(base);
      let game = restore(base);
      const answer = (value: unknown) => {
        const decision = game.state.decision;
        if (!decision) throw new Error("Expected decision");
        return game.tryExecute(game.player(actor).id, {
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: value,
        });
      };
      if (scenario !== "no-bullet" && scenario !== "illegal-only") {
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        if (scenario === "fail-find") {
          expect(answer([]).ok).toBe(true);
        } else {
          if (scenario === "illegal-alternative") {
            const before = game.state;
            expect(answer([game.player(actor).card(turbulentBullet).objectId]).ok).toBe(false);
            expect(game.state).toEqual(before);
          }
          const bullet = scenario === "illegal-alternative" ? platedBullet : turbulentBullet;
          expect(answer([game.player(actor).card(bullet).objectId]).ok).toBe(true);
          expect(game.state.decision?.kind).toBe("announce-effect-materialization");
          game = restore(game);
          expect(answer(scenario === "decline-announcement" ? false : {}).ok).toBe(true);
        }
        advance(game);
      }
      if (scenario !== "no-gun") {
        expect(game.state.decision?.kind).toBe("resolve-optional-effect");
        game = restore(game);
        expect(answer(scenario !== "decline-gun").ok).toBe(true);
        advance(game);
        if (scenario !== "decline-gun") {
          expect(game.state.decision?.kind).toBe("resolve-effect-choice");
          const before = game.state;
          const foreign = game.player(actor === "p1" ? "p2" : "p1").card(seekersRifle).objectId;
          expect(answer([foreign]).ok).toBe(false);
          expect(game.state).toEqual(before);
          expect(answer([game.player(actor).card(seekersRifle).objectId]).ok).toBe(true);
          advance(game);
        }
      }
      const player = game.player(actor);
      const gainedCounters = scenario !== "no-gun" && scenario !== "decline-gun";
      expect(game.state.objects[sourceId]?.zone).toBe(
        gainedCounters ? "inner-lineage" : "graveyard",
      );
      if (gainedCounters) {
        expect(player.zone("inner-lineage").at(-1)?.objectId).toBe(sourceId);
        expect(game.state.objects[player.card(seekersRifle).objectId]?.counters.durability).toBe(4);
      }
      if (
        scenario === "no-bullet" ||
        scenario === "fail-find" ||
        scenario === "decline-announcement" ||
        scenario === "illegal-only"
      ) {
        expect(player.cards(turbulentBullet, { zone: "field" })).toHaveLength(0);
      } else {
        expect(
          player.cards(scenario === "illegal-alternative" ? platedBullet : turbulentBullet, {
            zone: "field",
          }),
        ).toHaveLength(1);
      }
      expect(player.zone("memory")).toHaveLength(2);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
    });
  }
}
