import { describe, expect, it } from "vitest";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { platedBullet } from "../../P24/items/plated-bullet.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { greaterBoonOfHorses } from "./greater-boon-of-horses.ts";
import { lesserBoonOfBullets } from "./lesser-boon-of-bullets.ts";

/** @covers UI0lAtGQBb-a1 */
describe("Lesser Boon of Bullets — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfBullets);
});

/** @covers UI0lAtGQBb-a2 */
it("limits the selection to Bullets and charges each materialization separately from the increasing ability cost", () => {
  const { p, game, boon, pay, pass, bestow, answer } = pantheon(lesserBoonOfBullets, {
    reserve: 6,
    zones: { "material-deck": [platedBullet, steelSlug, trainingSword] },
  });
  bestow(0);
  const use = (n: number) => p.activateAbility(boon, "UI0lAtGQBb-a2", { reservePayment: pay(n) });
  for (const [card, price, memory] of [
    [platedBullet, 2, 2],
    [steelSlug, 3, 4],
  ] as const) {
    const before = game.state;
    expect(() => use(price - 1)).toThrow();
    expect(game.state).toEqual(before);
    use(price);
    pass();
    expect(() => answer([p.card(trainingSword).objectId])).toThrow();
    answer([p.card(card).objectId]);
    expect(game.state.decision?.kind).toBe("announce-effect-materialization");
    answer({});
    expect(p.cards(card, { zone: "field" })).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(memory);
  }
});

const seats = ["player-one", "player-two", "player-three"];

function setup(actor: string) {
  const champion = createClassBonusTestChampion(lesserBoonOfBullets, true, "activation-discount");
  const player = (id: string): GrandArchivePantheonPlayerSetup => ({
    id,
    name: id,
    startingChampionDefinitionId: champion.canonicalId,
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 32 }],
    materialDeck: [champion, trainingSword, steelSlug].map((c) => ({
      definitionId: c.canonicalId,
      count: 1,
    })),
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfBullets.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [
      champion,
      trainingSword,
      steelSlug,
      woodlandSquirrels,
      lesserBoonOfBullets,
      greaterBoonOfHorses,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      randomSeed: 43,
      firstPlayerId: actor,
      players: [player(seats[0]!), player(seats[1]!), player(seats[2]!)],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  for (let turn = 0; turn < 4; turn++) advanceToMain(game, actor, game.state.turn.number);
  return game;
}

describe("Lesser Boon of Bullets — persistent activation cost", () => {
  for (const actor of seats) {
    it(`${actor}: pays 2, 3, then 4 across turns, including a failed search`, () => {
      let game = setup(actor);
      const other = seats.find((s) => s !== actor)!;
      const p = game.player(actor);
      const boon = p.card(lesserBoonOfBullets, { zone: "pantheon" });
      const bullet = p.card(steelSlug, { zone: "material-deck" });
      const sword = p.card(trainingSword, { zone: "material-deck" });
      const foreign = game.player(other).card(steelSlug, { zone: "material-deck" });
      function activate(amount: number) {
        const owner = game.player(actor);
        const reservePayment = owner
          .zone("hand")
          .slice(0, amount)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        expect(reservePayment).toHaveLength(amount);
        owner.activateAbility(boon, "UI0lAtGQBb-a2", { reservePayment });
      }
      const initial = game.state;
      expect(() => activate(2)).toThrow();
      expect(game.state).toEqual(initial);
      p.execute({ move: "bestow-boon", cardId: boon.objectId });
      passEffectsStack(game);
      for (const price of [2, 3, 4]) {
        if (price > 2) advanceToMain(game, actor, game.state.turn.number);
        const before = game.state;
        for (const wrong of [price - 1, price + 1]) {
          expect(() => activate(wrong)).toThrow();
          expect(game.state).toEqual(before);
        }
        activate(price);
        expect(game.player(actor).zone("memory")).toHaveLength(price);
        passEffectsStack(game);
        game = restoreImbuedEntry(game);
        if (price < 4) {
          const choice = game.state;
          for (const bad of [
            [sword.objectId],
            [foreign.objectId],
            [bullet.objectId, bullet.objectId],
          ]) {
            expect(() => answerDecision(game, "resolve-effect-choice", bad)).toThrow();
            expect(game.state).toEqual(choice);
          }
          answerDecision(game, "resolve-effect-choice", price === 2 ? [] : [bullet.objectId]);
          if (price === 3) {
            expect(game.state.decision).toMatchObject({
              kind: "announce-effect-materialization",
              cardId: bullet.objectId,
              playerId: actor,
            });
            answerDecision(game, "announce-effect-materialization", {});
          }
          passEffectsStack(game);
        }
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.objects[bullet.objectId]?.zone).toBe(
          price === 2 ? "material-deck" : "field",
        );
        expect(game.state.objects[foreign.objectId]?.zone).toBe("material-deck");
        expect(game.state.objects[sword.objectId]?.zone).toBe("material-deck");
        expect(game.player(actor).zone("memory")).toHaveLength(price - (price === 3 ? 1 : 0));
      }
    });
  }
});
