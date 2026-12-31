import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { proveBrewEntry } from "../../../testing/brew-entry.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { expectAgilityThree } from "../../../testing/entry-agility.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { speedPotion } from "./speed-potion.ts";

/** @covers 0Z1r8GC8a8-a1 */
describe("Speed Potion Brew", () => {
  proveBrewPotion({
    card: speedPotion,
    reserveCost: 3,
    ingredients: [fraysia, springleaf],
    wrongIngredients: [fraysia, woodlandSquirrels],
  });
});

/** @covers 0Z1r8GC8a8-a2 */
describe("speedPotion brewed entry", () => {
  proveBrewEntry({
    card: speedPotion,
    ingredients: [fraysia, springleaf],
    reserveCost: 3,
    draw: 1,
  });
});

/** @covers 0Z1r8GC8a8-a3 */
for (const n of [0, 2, 3, 5])
  it(`sacrifices immediately and returns up to three at end, memory=${n}`, () => {
    const { game, p, object } = cardScenario(speedPotion, {
      zones: { field: [speedPotion], memory: copies(n) },
    });
    const source = p.card(speedPotion);
    p.activateAbility(source, "0Z1r8GC8a8-a3");
    expect(object(source).zone).toBe("graveyard");
    expect(() => p.activateAbility(source, "0Z1r8GC8a8-a3")).toThrow();
    expect(game.state.players[p.id]!.states.agility).toBeFalsy();
    passEffectsStack(game);
    expectAgilityThree(game, true);
  });

for (const ownTurn of [true, false])
  for (const count of [0, 1, 3, 5]) {
    it(`sacrifices to return up to three owned memory cards in this end phase (own turn=${ownTurn}, available=${count})`, () => {
      const champion = createClassBonusTestChampion(speedPotion, false, "activation-discount");
      const deck = [woodlandSquirrels, woodlandSquirrels];
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: ownTurn ? "playerOne" : "playerTwo",
        playerOne: {
          champion,
          zones: {
            field: [speedPotion],
            memory: Array.from({ length: count }, () => woodlandSquirrels),
            "main-deck": deck,
          },
        },
        playerTwo: { champion, zones: { memory: [woodlandSquirrels], "main-deck": deck } },
      });
      let owner = game.player("player-one");
      const q = game.player("player-two"),
        source = owner.card(speedPotion);
      const memory = owner.zone("memory"),
        foreign = q.zone("memory");
      if (!ownTurn) q.pass();
      owner.activateAbility(source, "0Z1r8GC8a8-a3");
      expect(owner.zone("graveyard")).toEqual([source]);
      expect(game.state.players[owner.id]!.states.agility).toBeUndefined();
      passEffectsStack(game);
      expect(game.state.players[owner.id]!.states.agility).toBe(true);
      for (let n = 0; n < 16 && game.state.turn.phase !== "end"; n++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw Error("Expected opportunity before end phase");
        game.player(wait.playerId).pass();
      }
      expect(game.state.turn.phase).toBe("end");
      expect(owner.zone("memory")).toEqual(memory);
      game = restoreImbuedEntry(game);
      owner = game.player("player-one");
      passEffectsStack(game);
      const selected = memory.slice(-3);
      if (game.state.decision) {
        expect(game.state.decision.playerId).toBe(owner.id);
        for (const illegal of [
          [],
          [foreign[0]!.objectId],
          selected.slice(1).map((c) => c.objectId),
        ]) {
          const pending = game.state;
          expect(() => answerDecision(game, "resolve-effect-choice", illegal)).toThrow();
          expect(game.state).toEqual(pending);
        }
        answerDecision(
          game,
          "resolve-effect-choice",
          selected.map((c) => c.objectId),
        );
        passEffectsStack(game);
      }
      expect(owner.zone("hand")).toEqual(selected);
      expect(owner.zone("memory")).toEqual(memory.slice(0, -3));
      expect(game.player(q.id).zone("memory")).toEqual(foreign);
      advanceToRecollection(game, ownTurn ? q.id : owner.id);
      expect(game.state.players[owner.id]!.states.agility).toBe(false);
      expect(game.state.delayedTriggers).toHaveLength(0);
    });
  }
