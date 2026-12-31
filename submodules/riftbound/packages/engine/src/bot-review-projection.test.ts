import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { createRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("still uses an optional move trigger that saves the attacker and enables a win", () => {
  const akali = getGameplayCard("ven-021-166");
  const cithria = getGameplayCard("ogn-139-298");
  const sergeant = getGameplayCard("ogn-219-298");
  const game = new RiftboundTestEngine(
    {
      p1: { points: 7, board: [{ cardId: akali, damage: 2 }] },
      p2: {
        board: [
          { cardId: cithria, location: "battlefield:0" },
          { cardId: sergeant, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-287-298", "unl-215-219"],
  );
  const target = game.playerTwo.card(cithria, "board").id;
  const decide = createRiftboundExpert({
    reviewSafety: true,
    maxNodes: 768,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
  });
  let usedAbility = false;
  for (let step = 0; step < 20 && !game.state.winner; step++) {
    const state = game.state;
    const decision = decide(state);
    expect(decision.nodes).toBeLessThanOrEqual(768);
    if (decision.action.type === "chooseTargets")
      usedAbility ||= decision.action.targets.flat().includes(target);
    game.act(state.prompt?.player ?? state.priority, decision.action);
  }
  expect(usedAbility).toBe(true);
  expect(game.playerTwo.card(cithria, "trash").zone).toBe("trash");
  expect(game.playerOne.card(akali, "board").location).toBe("battlefield:0");
  expect(game.state.winner).toBe("p1");
});

it("keeps an own-turn withdrawal that saves a unit from combat", () => {
  const legend = getGameplayCard("ven-139-166");
  const scout = getGameplayCard("ogn-216-298");
  const drake = getGameplayCard("ogn-142-298");
  const game = new RiftboundTestEngine({
    p1: { legend, board: [{ cardId: scout }] },
    p2: { board: [{ cardId: drake, location: "battlefield:0" }] },
  });
  const unit = game.playerOne.card(scout, "board").id;
  game.playerOne.move([unit], "battlefield:0");
  const decide = createRiftboundExpert({
    reviewSafety: true,
    maxNodes: 768,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
  });
  const decision = decide(game.state);
  expect(decision.nodes).toBeLessThanOrEqual(768);
  expect(decision.action).toMatchObject({ type: "activate", ability: 1, targets: [[unit]] });
  game.act("p1", decision.action);
  game.settle({ showdown: true });
  expect(game.playerOne.card(scout, "board").location).toBe("p1:base");
});
