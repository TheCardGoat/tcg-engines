import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund, play, gold } from "../testing/gold-tokens.ts";

describe("Gold", () => {
  it("Gold readies in its controller's ready step and is killed as an immediate Add cost", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-174-221"], board: resources() } },
      fields,
    );
    play(game, "sfd-174-221");
    const [token] = gold(game, 4);
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.cards[token].ready).toBe(false);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.cards[token].ready).toBe(true);
    const chain = game.state.chain,
      priority = game.state.priority;
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.state.players.p1.trash).not.toContain(token);
    expect(game.state.players.p1.power.universal).toBe(1);
    expect(game.state.chain).toEqual(chain);
    expect(game.state.priority).toBe(priority);
    game.playerOne.expectFailure({ type: "activate", card: token, ability: 0, costs: [[token]] });
  });
  it("Gold's universal Power pays a domain-specific spell cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-108-298"],
          board: [
            ...resources(),
            { cardId: "sfd-t03" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
          ],
        },
      },
      fields,
    );
    const token = game.id("p1", "sfd-t03");
    game.energy("p1", 2);
    game.playerOne.activate(token, 0, { costs: [[token]] });
    game.playerOne.play(game.id("p1", "ogn-108-298"), {
      targets: [[game.id("p1", "ogn-219-298", "board")], [game.id("p1", "ogn-088-298")]],
    });
    settle(game);
    expect(game.state.players.p1.power.universal).toBe(0);
    expect(game.state.cards[token].zone).toBe("removed");
  });
  it("Gold may add resources while another spell is on the chain without adding another chain item", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: "sfd-t03" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    fund(game, "ogn-095-298");
    game.playerOne.play(game.id("p1", "ogn-095-298"), {
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    const ids = game.state.chain.map((item) => item.id),
      token = game.id("p1", "sfd-t03");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "activate", card: token, ability: 0, costs: [[token]] }),
    );
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.state.chain.map((item) => item.id)).toEqual(ids);
    expect(game.state.players.p1.power.universal).toBe(1);
  });
  it("Gold pays an in-instruction death replacement and replays its sacrifice exactly once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-044-298", "ogn-229-298"],
          board: [
            ...resources(),
            { cardId: "ogn-023-298" },
            { cardId: "sfd-t03" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      token = game.id("p1", "sfd-t03");
    game.playerOne.activate(game.id("p1", "ogn-023-298"), 0, {
      targets: [[unit]],
      costs: [[game.id("p1", "ogn-044-298", "hand")]],
    });
    settle(game);
    play(game, "ogn-229-298", [[unit]]);
    expect(game.state.prompt?.type).toBe("replacementPayment");
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.state.prompt?.type).toBe("replacementPayment");
    expect(game.state.cards[token].zone).toBe("removed");
    const action = { type: "payDeathReplacement" as const, pay: true };
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
    expect(game.state.cards[unit]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === token)).toHaveLength(
      1,
    );
    expect(game.state.players.p1.power.universal).toBe(0);
  });
});
