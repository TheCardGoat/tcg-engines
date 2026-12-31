import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const spell = "unl-186-219",
  small = "ogn-044-298",
  large = "ogn-219-298";
const fury = "ogn-007-298",
  calm = "ogn-042-298";
function setup(cardId = small, buff = 0) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell],
        board: [fury, fury, fury, fury, calm, calm, calm, calm].map((cardId) => ({ cardId })),
      },
      p2: {
        hand: ["ogn-104-298", "ogn-058-298"],
        board: [
          ...Array.from({ length: 4 }, () => ({ cardId: calm })),
          { cardId, buff, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(game: RiftboundTestEngine, target: string) {
  const id = game.id("p1", spell, "hand");
  game.playerOne.energy(4);
  game.playerOne.power(fury);
  game.playerOne.play(id, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
  return id;
}
function choose(game: RiftboundTestEngine, option: number) {
  game.playerOne.chooseTargets([], { payCost: option === 0 });
  game.settle({ triggerOrder: "listed" });
}
describe("Death from Below", () => {
  it.each([0, 1, 2])("checks the victim's current Might (buff %i)", (buff) => {
    const game = setup(small, buff),
      target = game.id("p2", small, "board");
    const id = cast(game, target);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.prompt?.type).toBe(buff <= 1 ? "targets" : undefined);
  });
  it("kills a larger unit without offering replay", () => {
    const game = setup(large),
      target = game.id("p2", large, "board");
    cast(game, target);
    expect(game.card(target).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("may decline replay", () => {
    const game = setup(),
      id = cast(game, game.id("p2", small, "board"));
    choose(game, 1);
    expect(game.card(id).zone).toBe("trash");
    expect(game.state.pendingPlays ?? []).toHaveLength(0);
  });
  it("replays for one off-domain Power and can trigger again", () => {
    const game = setup(),
      first = game.id("p2", small, "board");
    const second = Object.values(game.state.cards).find(
      (c) => c.cardId === small && c.id !== first && c.zone === "board",
    )!.id;
    const id = cast(game, first);
    choose(game, 0);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.power("p1", calm);
    game.playerOne.play(id, { targets: [[second]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[second].zone).toBe("trash");
    expect(game.state.players.p1.power.calm ?? 0).toBe(0);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, 1);
  });
  it("does not replay without paying Power", () => {
    const game = setup(),
      first = game.id("p2", small, "board");
    const second = Object.values(game.state.cards).find(
      (c) => c.cardId === small && c.id !== first && c.zone === "board",
    )!.id;
    const id = cast(game, first);
    choose(game, 0);
    game.playerOne.expectFailure({ type: "play", card: id, targets: [[second]] });
  });
  it("can cancel replay when there is no legal target", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [fury, fury, fury, fury, calm].map((cardId) => ({ cardId })) },
        p2: { board: [{ cardId: small, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    const id = cast(game, game.id("p2", small, "board"));
    choose(game, 0);
    game.playerOne.cancelPlay();
    expect(game.card(id).zone).toBe("trash");
  });
  it.each(["ogn-104-298", "ogn-058-298"])("rechecks the target after a %s response", (response) => {
    const game = setup(),
      victim = game.id("p2", small, "board"),
      id = game.id("p1", spell, "hand");
    game.playerOne.energy(4);
    game.playerOne.power(fury);
    game.playerOne.play(id, { targets: [[victim]] });
    game.pass();
    game.playerTwo.energy(2);
    game.playerTwo.play(game.id("p2", response, "hand"), { targets: [[victim]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe(response === "ogn-104-298" ? "hand" : "trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("offers the replay only after a separate ability resolves", () => {
    const game = setup(),
      victim = game.id("p2", small, "board"),
      id = game.id("p1", spell, "hand");
    game.playerOne.energy(4);
    game.playerOne.power(fury);
    game.playerOne.play(id, { targets: [[victim]] });
    game.pass();
    game.pass();
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].spell).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
  });
  it("serializes the optional replay continuation", () => {
    const game = setup();
    cast(game, game.id("p2", small, "board"));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "chooseTargets",
      targets: [],
      payCost: false,
    });
    expect(result.ok).toBe(true);
  });
});
