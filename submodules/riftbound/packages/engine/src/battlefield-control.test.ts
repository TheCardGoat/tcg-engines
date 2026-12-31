import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "./index.ts";
// Core 190.6.a-c: ability controller, event player, and effect recipient can differ.
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
const guard = "ogn-219-298",
  rune = "ogn-214-298",
  fortress = "unl-212-219";
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
describe("battlefield ability control defaults", () => {
  it("Arena's controller controls its beginning trigger while the turn player receives the point", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: guard, location: "battlefield:0" }] }, p2: { turns: 0 } },
      ["ogn-290-298", "ogn-297-298"],
    );
    game.act("p1", { type: "endTurn" });
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0]).toMatchObject({
      controller: "p1",
      eventPlayer: "p2",
      source: { id: "battlefield:0" },
    });
    expect(game.state.priority).toBe("p1");
    expect(game.state.players.p2.points).toBe(0);
    settle(game);
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.players.p2.points).toBe(1);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.players.p1.points).toBe(1); // Hold only; second own Beginning gets no extra point.
  });
  it("Obelisk's controller controls the trigger while the turn player channels its extra rune", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: guard, location: "battlefield:0" }],
          runeDeck: [rune, rune, rune, rune],
        },
        p2: { turns: 0, runeDeck: [rune, rune, rune, rune] },
      },
      ["ogn-284-298", "ogn-297-298"],
    );
    game.act("p1", { type: "endTurn" });
    expect(game.state.chain[0]).toMatchObject({ controller: "p1", eventPlayer: "p2" });
    const p1Before = game.state.players.p1.runeDeck.length,
      p2Before = game.state.players.p2.runeDeck.length;
    settle(game);
    expect(game.state.players.p1.runeDeck).toHaveLength(p1Before);
    expect(game.state.players.p2.runeDeck).toHaveLength(p2Before - 4);
  });
  it.each(["p1", "p2"] as const)(
    "Frozen Fortress damage belongs to its controller %s rather than the battlefield owner or turn player",
    (controller) => {
      const game = new RiftboundTestEngine(
        {
          [controller]: {
            board: [{ cardId: guard, location: "battlefield:0" }, { cardId: guard }],
          },
        },
        [fortress, "ogn-297-298"],
      );
      const [unit, base] = game.ids(controller, guard, "board");
      game.act("p1", { type: "endTurn" });
      expect(game.state.chain[0]).toMatchObject({ controller, source: { id: "battlefield:0" } });
      expect(game.state.cards[unit].damage).toBe(0);
      settle(game);
      expect(game.state.cards[unit]).toMatchObject({ damage: 1, damageBy: { [controller]: 1 } });
      expect(game.state.cards[base].damage).toBe(0);
      game.act("p2", { type: "endTurn" });
      expect(game.state.chain[0]).toMatchObject({ controller, eventPlayer: "p1" });
      settle(game);
      expect(game.state.cards[unit]).toMatchObject({ damage: 1, damageBy: { [controller]: 1 } });
    },
  );
  it("the turn player controls an uncontrolled Frozen Fortress trigger", () => {
    const game = new RiftboundTestEngine({}, [fortress, "ogn-297-298"]);
    game.act("p1", { type: "endTurn" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.chain[0]).toMatchObject({ controller: "p2", eventPlayer: "p2" });
    settle(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.players.p2.points).toBe(0);
  });
  it("Frozen Fortress kills a one-Might holder before scoring", () => {
    const game = new RiftboundTestEngine(
      { p2: { board: [{ cardId: "unl-t02", location: "battlefield:0" }] } },
      [fortress, "ogn-297-298"],
    );
    const unit = game.id("p2", "unl-t02", "board");
    game.act("p1", { type: "endTurn" });
    expect(game.state.players.p2.points).toBe(0);
    settle(game);
    expect(game.state.cards[unit].zone).toBe("removed");
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "killed", card: unit }),
    );
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.phase).toBe("main");
  });
});
