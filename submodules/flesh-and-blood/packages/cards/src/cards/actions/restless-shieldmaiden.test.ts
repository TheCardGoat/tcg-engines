import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { malice } from "../heroes/malice.ts";
import { cullRed } from "./cull.ts";
import { restlessShieldmaidenRed } from "./restless-shieldmaiden.ts";

describe("Restless Shieldmaiden AAA", () => {
  // CR 4.4.2, 6.6.6b, 8.3.11, 8.3.45. Put the last layer to resolve
  // on the stack first. At one life the remaining layer cannot resolve
  // after lethal life loss, so the counter reveals the chosen order.
  for (const decayFirst of [true, false]) {
    it(`timing: ${decayFirst ? "Decay resolves before lethal Blood Debt" : "lethal Blood Debt stops Decay"}`, () => {
      const game = FabTestEngine.start(
        {
          hero: malice,
          life: 1,
          hand: [],
          arena: [restlessShieldmaidenRed],
          banished: [cullRed],
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        { ...FAB_MANUAL_HARNESS, firstPlayer: malice },
      );
      const player = game.as(malice);
      player.endTurn();
      const decision = game.advanceToDecision(player, "ordering");
      const debt = decision.entries.find(
        (entry) => entry.source?.canonicalId === cullRed.canonicalId,
      );
      const decayTrigger = decision.entries.find(
        (entry) => entry.source?.canonicalId === restlessShieldmaidenRed.canonicalId,
      );
      if (!debt || !decayTrigger) throw new Error("Missing Blood Debt or Decay trigger");
      game.answerDecision(player.id, {
        kind: "ordering",
        orderedIds: decayFirst ? [debt.id, decayTrigger.id] : [decayTrigger.id, debt.id],
      });
      expectFabPlayer(player).toHaveLife(0);
      expectFabCard(player, restlessShieldmaidenRed)
        .toBeIn("arena")
        .toHaveCounters(decayFirst ? 1 : 0);
    });
  }

  it("happy: Decay puts a −1{h} counter at the end of your turn", () => {
    const game = FabTestEngine.start(
      { hero: malice, hand: [], arena: [restlessShieldmaidenRed], deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const player = game.as(malice);

    player.endTurn();
    expectFabCard(player, restlessShieldmaidenRed).toBeIn("arena").toHaveCounters(1);
  });

  it("boundary: Decay does not put a counter during the opponent's end phase", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      { hero: malice, hand: [], arena: [restlessShieldmaidenRed], deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Dash = game.as(dash);
    const Malice = game.as(malice);

    Dash.endTurn();
    expectFabCard(Malice, restlessShieldmaidenRed).toBeIn("arena").toHaveCounters(0);
  });
});
