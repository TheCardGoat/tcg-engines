import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { expect, it } from "vitest";
import { decideRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

const bottle = getGameplayCard("ven-067-166");
const recruit = getGameplayCard("ogn-219-298");

it.each([
  { player: "p1" as const, reviewSafety: false },
  { player: "p2" as const, reviewSafety: false },
  { player: "p1" as const, reviewSafety: true },
  { player: "p2" as const, reviewSafety: true },
])(
  "pays a scoring trigger and completes the native response window: %j",
  ({ player, reviewSafety }) => {
    const scoring = {
      points: 7,
      board: [{ cardId: bottle }, ...Array.from({ length: 3 }, () => ({ cardId: recruit }))],
    };
    const opponent = { board: [{ cardId: recruit }] };
    const game = new RiftboundTestEngine(
      player === "p1" ? { p1: scoring, p2: opponent } : { p1: opponent, p2: scoring },
      ["ogn-278-298", "ogn-278-298"],
    );
    // Reach the beginning-phase trigger through native actions, not a seeded prompt.
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    if (player === "p1") {
      game.playerTwo.endTurn();
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.state.prompt).toMatchObject({ type: "targets", player });
    const state = game.state;
    const preserved = structuredClone(state);
    const decision = decideRiftboundExpert(state, { reviewSafety });
    expect(state).toEqual(preserved);
    expect(decision.action).toMatchObject({
      type: "chooseTargets",
      costs: [expect.arrayContaining(game.ids(player, recruit.id, "board"))],
    });
    game.act(player, decision.action);
    expect(game.asPlayer(player).state.points).toBe(7);
    expect(game.state.winner).toBeUndefined();
    for (const id of game.ids(player, recruit.id, "trash"))
      expect(game.card(id).zone).toBe("trash");
    expect(game.ids(player, recruit.id, "trash")).toHaveLength(3);
    // Explicit passes verify resolution, not a claim about all opponent responses.
    game.pass();
    expect(game.state.winner).toBeUndefined();
    game.pass();
    expect(game.state.winner).toBe(player);
    expect(game.asPlayer(player).state.points).toBe(8);
  },
);
