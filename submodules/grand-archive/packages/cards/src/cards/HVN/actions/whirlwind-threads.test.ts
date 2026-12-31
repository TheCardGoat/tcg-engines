import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { babyGreenSlime } from "../../P24/allies/baby-green-slime.ts";
import { fannedSynchron } from "../../PRD/items/fanned-synchron.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { whirlwindThreads } from "./whirlwind-threads.ts";
import { it, expect } from "vitest";

/** @covers p7nkdqnzzg-a1 */
for (const mode of ["none", "forbidden", "success", "earlier turn"])
  it(`checks successful suppression in the current turn, ${mode}`, () => {
    const { game, p, object, pay } = cardScenario(whirlwindThreads, {
      reserve: 3,
      zones: {
        field: [trainingSword, fannedSynchron],
        hand: [whirlwindThreads, babyGreenSlime],
        "main-deck": copies(3),
      },
      opponent: { "main-deck": copies(3) },
    });
    const hero = p.zone("field")[0]!,
      threads = p.card(whirlwindThreads);
    if (mode !== "none") {
      p.activate(babyGreenSlime, { reservePayment: pay(2) });
      passEffectsStack(game);
      const item = p.card(mode === "forbidden" ? fannedSynchron : trainingSword);
      announceTrigger(game, [item]);
      passEffectsStack(game);
      expect(object(item).zone).toBe(mode === "forbidden" ? "field" : "banishment");
      if (mode === "earlier turn") advanceToMain(game, p.id, game.state.turn.number);
    }
    p.activate(threads, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(object(hero).counters["named:quest"]).toBe(1);
    expect(object(threads).zone).toBe(mode === "success" ? "memory" : "graveyard");
  });
