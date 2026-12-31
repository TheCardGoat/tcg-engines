import { describe, it, expect } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { rollGrandArchiveDice } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { setupPantheonBoons } from "./testing/review-boons.ts";
import { createClassBonusTestChampion } from "./testing/class-bonus-test-champion.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { deliciousPastry } from "./cards/PRD/tokens/delicious-pastry.ts";
import {
  greaterBoonOfRakko,
  unstableBot,
  transientSurgeblade,
  avaritasMire,
  klutzyWaiter,
} from "./testing/review-set.ts";
import { lesserBoonOfRakko } from "./cards/PP1/boons/lesser-boon-of-rakko.ts";

function fixture(randomSeed = 72) {
  const setup = setupPantheonBoons({
    greater: greaterBoonOfRakko,
    lesser: lesserBoonOfRakko,
    randomSeed,
  });
  setup.bestow(greaterBoonOfRakko);
  return setup;
}
function adjust(game: GrandArchiveTestEngine, change: number) {
  const d = game.state.decision;
  if (d?.kind !== "resolve-effect-choice" || !d.die) throw new Error("Missing roll adjustment");
  answerDecision(game, "resolve-effect-choice", d.die.current + change);
  passEffectsStack(game);
  return d.die;
}
describe("Rakko and modified die values", () => {
  for (const win of [true, false]) {
    it(`uses the modified three-die total plus X and removes only activated abilities on success (win=${win})`, () => {
      const { game, p, pay } = fixture();
      const roll = rollGrandArchiveDice(game.state.random, 6, 3);
      const X = 20 - roll.value.total;
      const before = p.zone("main-deck").length;
      p.activateAbility(greaterBoonOfRakko, "n8q2buyeZ6-a2", {
        variables: { X },
        reservePayment: pay(X),
      });
      passEffectsStack(game);
      expect(() => adjust(game, 2)).toThrow();
      for (const [index, change] of [0, 0, win ? 1 : 0].entries()) {
        const step = adjust(game, change);
        expect(step).toMatchObject({
          index,
          rolled: roll.value.results[index],
          count: 3,
          sides: 6,
        });
      }
      expect(game.state.random).toEqual(roll.random);
      expect(p.zone("main-deck")).toHaveLength(before - (win ? 3 : 0));
      const replay = () =>
        p.activateAbility(greaterBoonOfRakko, "n8q2buyeZ6-a2", { variables: { X: 0 } });
      expect(replay).toThrow();
      advanceToMain(game, p.id, game.state.turn.number);
      if (win) {
        expect(replay).toThrow();
        const id = p.card(lesserBoonOfRakko).objectId;
        p.execute({ move: "bestow-boon", cardId: id });
        passEffectsStack(game);
        p.activateAbility(lesserBoonOfRakko, "V8aPGgLyh5-a1", { reservePayment: pay(3) });
        passEffectsStack(game);
        expect(adjust(game, 0)).toMatchObject({ count: 2 });
        adjust(game, 1);
      } else {
        replay();
        passEffectsStack(game);
        adjust(game, 0);
        adjust(game, 0);
        adjust(game, 0);
      }
    });
  }
});

const deck = () => Array.from({ length: 12 }, () => woodlandSquirrels);
function enter(card: typeof transientSurgeblade, seed: number, bonus = true) {
  const setup = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: createClassBonusTestChampion(card, bonus, "activation-discount"),
      zones: { hand: [card, ...deck()], "main-deck": deck() },
    },
    playerTwo: { champion: spiritOfFire, zones: { "main-deck": deck() } },
    definitions: [deliciousPastry],
  });
  const game = GrandArchiveTestEngine.fromState(setup.program, {
    ...setup.state,
    random: { seed, cursor: 0 },
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  p.activate(card, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 3)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  passEffectsStack(game);
  return { game, p, q, source: p.card(card, { zone: "field" }).objectId };
}
describe("New printed D effects", () => {
  for (const bonus of [true, false]) {
    it(`rolls once for Surgeblade only with a matching champion (bonus=${bonus})`, () => {
      const { game, source } = enter(transientSurgeblade, 43, bonus);
      expect(game.state.objects[source]?.counters.static ?? 0).toBe(bonus ? 6 : 0);
      expect(game.state.random.cursor).toBe(bonus ? 1 : 0);
    });
  }
  for (const [seed, buff, attack] of [
    [7, 0, false],
    [9, 1, false],
    [1, 2, false],
    [43, 2, true],
  ] as const) {
    it(`Unstable Bot receives ${buff} counters and arms the correct attack bonus at seed ${seed}`, () => {
      const { game, source } = enter(unstableBot, seed);
      expect(game.state.objects[source]?.counters.buff ?? 0).toBe(buff);
      expect(game.state.random.cursor).toBe(2);
      expect(game.state.delayedTriggers).toHaveLength(attack ? 1 : 0);
      if (attack) {
        expect(game.state.delayedTriggers[0]).toMatchObject({ sourceId: source });
        advanceToMain(game, "player-two");
        expect(game.state.delayedTriggers).toHaveLength(0);
      }
    });
  }
  for (const [seed, even] of [
    [7, false],
    [43, true],
  ] as const) {
    it(`Klutzy Waiter resolves the roll once before the Food sacrifice and target (even=${even})`, () => {
      const { game, p, q, source } = enter(klutzyWaiter, seed);
      const id = p.card(deliciousPastry, { zone: "field" }).objectId;
      expect(game.state.random.cursor).toBe(1);
      expect(game.state.objects[source]?.states.has("rested")).toBe(even);
      if (!even) {
        expect(game.state.decision).toBeNull();
        return;
      }
      answerDecision(game, "resolve-effect-choice", [id]);
      passEffectsStack(game);
      expect(game.state.objects[id]?.zone).not.toBe("field");
      const target = q.card(spiritOfFire).objectId;
      answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
      passEffectsStack(game);
      expect(game.markedDamage(target)).toBe(4);
    });
  }
  for (const [seed, controller, opponent] of [
    [0, 0, 0],
    [7, 1, 0],
    [9, 0, 0],
    [1, 0, 1],
    [43, 0, 2],
  ] as const) {
    it(`Mire offers the turn player the payment and draws for the right player at seed ${seed}`, () => {
      const setup = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: {
          champion: spiritOfFire,
          zones: { field: [avaritasMire], "main-deck": deck() },
        },
        playerTwo: {
          champion: spiritOfFire,
          zones: { hand: [woodlandSquirrels], "main-deck": deck() },
        },
      });
      const game = GrandArchiveTestEngine.fromState(setup.program, {
        ...setup.state,
        random: { seed, cursor: 0 },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      for (let i = 0; i < 20 && !game.state.decision; i++) {
        const w = game.waitState();
        if (w.kind !== "opportunity") throw new Error("Missing end-phase trigger");
        game.player(w.playerId).pass();
      }
      expect(game.state.decision).toMatchObject({
        kind: "resolve-optional-effect",
        playerId: q.id,
      });
      answerDecision(game, "resolve-optional-effect", seed !== 0);
      passEffectsStack(game);
      if (seed !== 0) {
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-payment",
          playerId: q.id,
        });
        answerDecision(game, "resolve-effect-payment", {
          reservePayment: [
            { kind: "card", cardId: q.card(woodlandSquirrels, { zone: "hand" }).objectId },
          ],
        });
        expect(game.state.random.cursor).toBe(0);
        passEffectsStack(game);
      }
      expect(game.state.random.cursor).toBe(seed ? 2 : 0);
      expect(p.zone("main-deck")).toHaveLength(12 - controller);
      expect(q.zone("main-deck")).toHaveLength(12 - opponent);
    });
  }
});
