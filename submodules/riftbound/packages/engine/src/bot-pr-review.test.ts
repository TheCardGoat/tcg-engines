import { expect, it } from "vitest";
import { decideRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { definition } from "./queries.ts";

it("funds Renata's four-Mind activation past the old 50-probe cap without recycling Calm", () => {
  const game = new RiftboundTestEngine({
    p1: {
      points: 5,
      board: [
        { cardId: "sfd-088-221", location: "battlefield:0" },
        ...Array.from({ length: 6 }, () => ({ cardId: "ogn-042-298" })),
        ...Array.from({ length: 6 }, () => ({ cardId: "ogn-089-298", ready: false })),
      ],
    },
    p2: { board: [{ cardId: "unl-146-219", location: "battlefield:1" }] },
  });
  game.playerOne.energy(4);
  let activated = false;
  for (let step = 0; step < 6 && !activated; step++) {
    const decision = decideRiftboundExpert(game.state, { maxNodes: 4096 });
    expect(decision.nodes).toBeLessThanOrEqual(4096);
    if (decision.action.type === "rune")
      expect(definition(game.state.cards[decision.action.card]).domains).toContain("mind");
    if (decision.action.type === "activate") {
      expect(decision.action.ability).toBe(1);
      activated = true;
    }
    game.act("p1", decision.action);
  }
  expect(activated).toBe(true);
  game.settle({ triggerOrder: "listed" });
  expect(game.playerOne.state.points).toBe(6);
  expect(game.ids("p1", "ogn-042-298", "board")).toHaveLength(6);
});

it("ends a forced loss instead of paying for a spell with no relevant effect", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-022-298"], // Thermo Beam kills gear; it cannot remove this unit.
      board: Array.from({ length: 5 }, () => ({ cardId: "ogn-007-298" })),
    },
    p2: { points: 7, board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
  });
  game.playerOne.energy(5);
  expect(decideRiftboundExpert(game.state).action).toEqual({ type: "endTurn" });
});

it("sees a winning start-of-turn hold beyond the opponent's turn", () => {
  const game = new RiftboundTestEngine({
    p1: {
      points: 7,
      board: [{ cardId: "ogn-219-298", location: "battlefield:0", ready: false }],
      deck: ["ogn-219-298"],
    },
    p2: { deck: ["ogn-219-298"] },
  });
  const decision = decideRiftboundExpert(game.state);
  expect(decision.action).toEqual({ type: "endTurn" });
  expect(decision.score).toBeGreaterThan(99000);
  expect(decision.nodes).toBeLessThanOrEqual(2048);
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  game.playerTwo.endTurn();
  game.settle({ triggerOrder: "listed" });
  expect(game.state.winner).toBe("p1");
});

it("funds a four-Mind Time Warp through a long payment before taking the winning extra turn", () => {
  const game = new RiftboundTestEngine({
    p1: {
      points: 7,
      hand: ["ogn-122-298"],
      deck: ["ogn-219-298"],
      board: [
        { cardId: "ogn-219-298", location: "battlefield:0", ready: false },
        ...Array.from({ length: 10 }, () => ({ cardId: "ogn-042-298" })),
        ...Array.from({ length: 6 }, () => ({ cardId: "ogn-089-298", ready: false })),
      ],
    },
    p2: { board: [{ cardId: "unl-146-219" }] },
  });
  game.playerOne.energy(10);
  let played = false;
  for (let step = 0; step < 6 && !played; step++) {
    const decision = decideRiftboundExpert(game.state, { maxNodes: 4096 });
    expect(decision.nodes).toBeLessThanOrEqual(4096);
    if (decision.action.type === "rune")
      expect(definition(game.state.cards[decision.action.card]).domains).toContain("mind");
    played = decision.action.type === "play";
    game.act("p1", decision.action);
  }
  expect(played).toBe(true);
  game.settle({ triggerOrder: "listed" });
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  expect(game.state.winner).toBe("p1");
  expect(game.ids("p1", "ogn-042-298", "board")).toHaveLength(10);
});
