import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { ornnEquipmentProposal } from "./bot-equipment-plan.ts";

it("funds Ornn's Equip with his legend and keeps the rune in play", () => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: "sfd-189-221",
      hand: ["sfd-051-221"],
      board: [
        { cardId: "ogn-044-298", ready: false },
        { cardId: "sfd-042-221" },
        ...Array.from({ length: 4 }, () => ({ cardId: "ogn-042-298" })),
      ],
    },
    p2: { board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
  });
  const gear = game.id("p1", "sfd-042-221", "board");
  const unit = game.id("p1", "ogn-044-298", "board");
  const runeIds = game.ids("p1", "ogn-042-298", "board");
  const decide = createRiftboundExpert({ maxNodes: 40 });
  let state = game.state;
  const first = decide(state);
  expect(first.action).toMatchObject({ type: "activate", card: game.id("p1", "sfd-189-221") });
  for (let step = 0; step < 6 && !state.cards[gear].attachedTo; step++) {
    const actor = state.prompt?.player ?? state.priority;
    const result = applyAction(state, actor, step ? decide(state).action : first.action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  }
  expect(state.cards[gear].attachedTo?.id).toBe(unit);
  expect(runeIds.every((id) => state.cards[id].zone === "board")).toBe(true);
});

it("selects the ready carrier whose boosted Might overtakes the defender", () => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: "sfd-189-221",
      board: [{ cardId: "sfd-042-221" }, { cardId: "unl-053-219" }, { cardId: "ogn-219-298" }],
    },
    p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
  });
  const action = ornnEquipmentProposal(game.state, "p1");
  expect(action).toMatchObject({
    type: "activate",
    card: game.id("p1", "sfd-042-221", "board"),
    targets: [[game.id("p1", "ogn-219-298", "board")]],
  });
});

it("gives both defenders Ganking to win the final point", () => {
  const boots = "sfd-133-221";
  const stranger = "rad-107-167";
  const warrior = "ven-099-166";
  const heron = "ven-044-166";
  const game = new RiftboundTestEngine(
    {
      p1: {
        points: 4,
        board: [
          { cardId: heron, location: "battlefield:0" },
          { cardId: heron },
          { cardId: stranger },
        ],
      },
      p2: {
        legend: "unl-193-219",
        points: 6,
        hand: [boots, boots],
        deck: Array(12).fill("ogn-045-298"),
        board: [
          { cardId: stranger, location: "battlefield:1" },
          { cardId: warrior, location: "battlefield:1" },
          ...Array.from({ length: 10 }, (_, i) => ({
            cardId: i % 2 ? "ogn-166-298" : "ogn-042-298",
          })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  game.playerOne.endTurn();
  game.settle();
  expect(game.playerTwo.state.points).toBe(7);
  const attackers = [stranger, warrior].map((card) => game.id("p2", card, "board"));
  const options = {
    maxNodes: 128,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
    reviewSafety: true,
  };
  const decide = { p1: createRiftboundExpert(options), p2: createRiftboundExpert(options) };
  let attacked = false;
  const turn = game.state.turn;
  for (let i = 0; i < 32 && !game.state.winner && game.state.turn === turn; i++) {
    const state = game.state;
    const player = state.prompt?.player ?? state.priority;
    const decision = decide[player](state);
    expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
    if (decision.action.type === "move") {
      const carriers = game.ids("p2", boots, "board").map((id) => game.card(id).attachedTo?.id);
      expect(new Set(carriers)).toEqual(new Set(attackers));
      expect(decision.action).toMatchObject({ destination: "battlefield:0" });
      expect(new Set(decision.action.cards)).toEqual(new Set(attackers));
      attacked = true;
    }
    game.act(player, decision.action);
  }
  expect(attacked).toBe(true);
  expect(game.state.winner).toBe("p2");
  expect(game.playerTwo.state.points).toBe(8);
});
