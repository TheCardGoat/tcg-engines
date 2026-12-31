import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { createReviewBot, REVIEW_SEARCH } from "./review-decision";

const heron = getGameplayCard("ven-044-166");
const darius = getGameplayCard("ogn-027-298");
const shuriken = getGameplayCard("ven-140-166");
const drake = getGameplayCard("ogn-142-298");
const defy = getGameplayCard("ogn-045-298");
const calmRune = getGameplayCard("ogn-042-298");
const furyRune = getGameplayCard("ogn-007-298");

function pendingMovement() {
  const game = new RiftboundTestEngine({
    p1: {
      points: 6,
      hand: [shuriken, darius],
      board: [
        { cardId: heron, location: "battlefield:0" },
        ...Array.from({ length: 6 }, () => ({ cardId: furyRune })),
        { cardId: calmRune },
      ],
    },
    p2: {
      points: 6,
      hand: [defy],
      board: [
        { cardId: drake, location: "battlefield:1" },
        { cardId: calmRune },
        { cardId: calmRune },
      ],
    },
  });
  game.playerOne.endTurn();
  game.playerTwo.endTurn();
  game.playerOne
    .energy(1)
    .power(calmRune.id)
    .play(shuriken, {
      targets: [[], [game.playerOne.id(heron)]],
      destinations: ["p1:base"],
    })
    .pass();
  return game;
}

it("counters a pending movement spell that enables the opponent's winning follow-up", () => {
  const game = pendingMovement();
  const decide = createReviewBot();
  let countered = false;
  let continued = false;
  for (let i = 0; i < 15 && game.state.chain.length && !game.state.winner; i++) {
    const { action, decision } = decide(game.state);
    expect(decision.nodes).toBeLessThanOrEqual(REVIEW_SEARCH.maxNodes);
    continued ||= decision.continuation === true;
    if (action.type === "play" && action.card === game.playerTwo.id(defy))
      countered ||= action.targets?.flat().includes(game.playerOne.id(shuriken)) ?? false;
    game.asPlayer(game.state.priority).act(action);
  }
  expect(countered).toBe(true);
  expect(continued).toBe(true);
  expect(game.state.winner).toBeUndefined();
  expect(game.state.chain).toHaveLength(0);
  expect(game.playerTwo.card(drake)).toMatchObject({ zone: "board", location: "battlefield:1" });
  expect(game.playerOne.card(heron)).toMatchObject({ zone: "board", location: "battlefield:0" });
  expect(game.playerTwo.state.energy).toBe(0);
  expect(Object.values(game.playerTwo.state.power).every((amount) => amount === 0)).toBe(true);
});

it("confirms the unanswered movement enables a winning native attack", () => {
  const game = pendingMovement();
  expect(game.settle({ triggerOrder: "listed" })).toEqual({ reason: "idle" });
  game.playerOne.energy(5).power(furyRune.id).play(darius);
  expect(game.settle({ triggerOrder: "listed" })).toEqual({ reason: "idle" });
  game.playerOne.move([heron, darius], "battlefield:1");
  for (let i = 0; i < 4 && !game.state.winner; i++) {
    const result = game.settle({ triggerOrder: "listed", showdown: true });
    if (result.reason === "winner") break;
    expect(result).toMatchObject({ reason: "prompt", prompt: { type: "damage" } });
    if (game.state.prompt?.player === "p1") game.playerOne.assignDamage([game.playerTwo.id(drake)]);
    else game.playerTwo.assignDamage([game.playerOne.id(heron), game.playerOne.id(darius)]);
  }
  expect(game.state.winner).toBe("p1");
});
