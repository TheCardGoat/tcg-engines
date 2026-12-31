import { expect, it } from "vitest";
import {
  grandArchiveObjectActiveKeywords,
  GrandArchiveTestEngine,
} from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { wisdomsReprise } from "../../AMB/actions/wisdoms-reprise.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { cosmicAstroscope } from "../../P24/items/cosmic-astroscope.ts";
import { orbitingCosmos } from "../../PTM/items/orbiting-cosmos.ts";
import { poisedOcclusion } from "../../SP4/actions/poised-occlusion.ts";
import { moonveilAndroid } from "./moonveil-android.ts";

/** @covers c34iTVRS8h-a1 */
for (const matching of [false, true])
  it(`gains stealth through the end of the turn after a Glimpse, class=${matching}`, () => {
    const { p, q, game, pay, object } = cardScenario(moonveilAndroid, {
      matching,
      reserve: 1,
      zones: { hand: [wisdomsReprise], field: [moonveilAndroid], "main-deck": copies(4) },
      opponent: { "main-deck": copies(3) },
    });
    const source = p.card(moonveilAndroid),
      hidden = () =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
          (k) => k.name === "stealth",
        );
    p.activate(wisdomsReprise, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(hidden()).toBe(false);
    answerDecision(game, "resolve-glimpse", {
      kind: "reorder",
      top: p
        .zone("main-deck")
        .slice(0, 3)
        .map((c) => c.objectId),
      bottom: [],
    });
    passEffectsStack(game);
    expect(hidden()).toBe(matching);
    advanceToMain(game, q.id);
    expect(hidden()).toBe(false);
  });

/** @covers c34iTVRS8h-a2 */
for (const matching of [false, true])
  for (const own of [true, false])
    it(`negates a card activation and checks the owner and class, own=${own}, class=${matching}`, () => {
      const { p, q, game, pay, object } = cardScenario(moonveilAndroid, {
        matching,
        reserve: 5,
        firstPlayer: own ? "playerOne" : "playerTwo",
        zones: {
          field: [moonveilAndroid],
          hand: [poisedOcclusion, nascentBlast],
          "main-deck": [giantTortoise],
        },
        opponent: { hand: [nascentBlast, ...copies(3)] },
      });
      const actor = own ? p : q,
        hero = p.zone("field")[0]!,
        blast = actor.card(nascentBlast),
        android = p.card(moonveilAndroid);
      actor.activate(blast, {
        targets: { "target-1": [hero.objectId] },
        reservePayment: own
          ? pay(3)
          : q.cards(woodlandSquirrels).map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      const target = game.state.stack.at(-1)!.id;
      if (!own) q.pass();
      p.activate(poisedOcclusion, {
        targets: { "target-activation": [target] },
        reservePayment: pay(2),
      });
      expect(object(blast).zone).toBe("effects-stack");
      expect(object(android).counters.buff ?? 0).toBe(0);
      const restored = resumeScenario(game);
      passEffectsStack(restored.game);
      expect(restored.game.state.decision).toBeNull();
      expect(restored.object(blast)).toMatchObject({ zone: "memory", ownerId: actor.id });
      expect(restored.object(hero).damage).toBe(0);
      expect(restored.object(android).counters.buff ?? 0).toBe(matching && !own ? 2 : 0);
    });

for (const own of [true, false])
  for (const bonus of [true, false]) {
    it(`only its controller's completed Glimpse grants stealth through the turn (own=${own}, class=${bonus})`, () => {
      const champion = createClassBonusTestChampion(moonveilAndroid, bonus, "activation-discount");
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: {
          champion,
          zones: {
            field: [moonveilAndroid, ...(own ? [cosmicAstroscope, orbitingCosmos] : [])],
            "main-deck": glimpseDeck(),
          },
        },
        playerTwo: {
          champion,
          zones: {
            field: [woodlandSquirrels, ...(own ? [] : [cosmicAstroscope])],
            "main-deck": glimpseDeck(),
          },
        },
      });
      const defender = game.player("player-one"),
        other = game.player("player-two");
      const android = defender.card(moonveilAndroid),
        actor = own ? defender : other;
      if (own) other.pass();
      actor.activateAbility(cosmicAstroscope, "qj5bbae3z4-a2");
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(1);
      game = restoreImbuedEntry(game);
      const expected = arrangeGlimpse(game, actor.id, own ? 4 : 3);
      const protectedNow = own && bonus;
      const triggers = game.state.stack.filter(
        (i) => i.kind === "triggered-ability" && i.ability.id === "c34iTVRS8h-a1",
      );
      expect(triggers).toHaveLength(protectedNow ? 1 : 0);
      passEffectsStack(game);
      expect(game.player(actor.id).zone("main-deck")).toEqual(expected);
      const attack = () => game.player(other.id).declareAttack(woodlandSquirrels, android);
      if (protectedNow) {
        const before = game.state;
        expect(attack).toThrow();
        expect(game.state).toEqual(before);
        advanceToMain(game, other.id, game.state.turn.number);
      }
      attack();
      expect(game.state.combat?.targetIds).toEqual([android.objectId]);
    });
  }
