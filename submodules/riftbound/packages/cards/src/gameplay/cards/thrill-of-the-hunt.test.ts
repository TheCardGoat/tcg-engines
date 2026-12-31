import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
const thrill = "unl-184-219",
  unit = "ogn-088-298",
  retreat = "ogn-104-298",
  fury = "ogn-007-298",
  calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    [fury, calm].flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: p1.hand ?? [thrill],
        board: [...resources(), ...(p1.board ?? [{ cardId: unit }])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(game: RiftboundTestEngine, target: string) {
  game.playerOne.energy(2);
  game.playerOne.power(fury);
  game.playerOne.play(game.id("p1", thrill, "hand"), { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
function replay(
  game: RiftboundTestEngine,
  target: string,
  location: Location,
  player: PlayerId = "p1",
) {
  game.asPlayer(player).play(target, { location });
  game.settle({ triggerOrder: "listed" });
}
describe("Thrill of the Hunt", () => {
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "replays to uncontrolled %s without its printed costs",
    (location) => {
      const game = setup(),
        target = game.id("p1", unit, "board"),
        version = game.card(target).version;
      cast(game, target);
      expect(game.state.prompt?.type).toBe("finalizePlay");
      replay(game, target, location);
      expect(game.card(target)).toMatchObject({ zone: "board", location, ready: false });
      expect(game.card(target).version).toBeGreaterThan(version);
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.fury).toBe(0);
    },
  );
  it("targets only the friendly unit and leaves its destination to the replay", () => {
    const game = setup();
    const card = game.id("p1", thrill, "hand");
    const target = game.id("p1", unit, "board");
    game.playerOne.energy(2);
    game.playerOne.power(fury);
    game.playerOne.expectFailure({ type: "play", card, targets: [[target], ["battlefield:0"]] });
    game.playerOne.play(card, { targets: [[target]] });
    expect(game.state.chain.at(-1)?.targets).toEqual([
      [{ id: target, version: game.card(target).version }],
    ]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    replay(game, target, "battlefield:1");
    expect(game.card(target).location).toBe("battlefield:1");
  });
  it("can replay to an occupied enemy battlefield and stage combat", () => {
    const game = setup({}, { board: [{ cardId: unit, location: "battlefield:1" }] }),
      target = game.id("p1", unit, "board");
    cast(game, target);
    replay(game, target, "battlefield:1");
    expect(game.state.showdown).toMatchObject({ combat: true, location: "battlefield:1" });
  });
  it("does not offer the base as a replay location", () => {
    const game = setup(),
      target = game.id("p1", unit, "board");
    cast(game, target);
    game.playerOne.expectFailure({ type: "play", card: target, location: "p1:base" });
    const plays = [...suggestedActions(game.state, "p1")].filter((a) => a.type === "play");
    expect(new Set(plays.map((a) => a.location))).toEqual(
      new Set(["battlefield:0", "battlefield:1"]),
    );
  });
  it("lets the owner choose and control the replay of a stolen friendly unit", () => {
    const game = setup({ board: [{ cardId: unit, owner: "p2" }] }),
      target = game.id("p1", unit, "board");
    cast(game, target);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:0" });
    replay(game, target, "battlefield:0", "p2");
    expect(game.card(target)).toMatchObject({
      owner: "p2",
      controller: "p2",
      location: "battlefield:0",
    });
  });
  it("cannot target an enemy unit", () => {
    const game = setup({}, { board: [{ cardId: unit }] }),
      target = game.id("p2", unit, "board");
    game.playerOne.energy(2);
    game.playerOne.power(fury);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", thrill, "hand"),
      targets: [[target]],
    });
  });
  it("clears damage and buffs with the new incarnation", () => {
    const game = setup({ board: [{ cardId: unit, buff: 1, damage: 3 }] }),
      target = game.id("p1", unit, "board");
    cast(game, target);
    replay(game, target, "battlefield:0");
    expect(game.card(target)).toMatchObject({ damage: 0, buff: 0, stunned: false });
  });
  it("cannot replay a banished token", () => {
    const game = setup({ board: [{ cardId: "ogn-271-298" }] }),
      target = game.id("p1", "ogn-271-298", "board");
    cast(game, target);
    expect(game.card(target).zone).toBe("removed");
    expect(game.state.prompt).toBeUndefined();
  });
  it("still pays mandatory additional costs", () => {
    const quartermaster = "sfd-044-221",
      gear = "unl-138-219";
    const game = setup({ board: [{ cardId: quartermaster }, { cardId: gear }] }),
      target = game.id("p1", quartermaster, "board"),
      cost = game.id("p1", gear, "board");
    cast(game, target);
    game.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:0" });
    game.playerOne.play(target, { location: "battlefield:0", costs: [[cost]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(cost).zone).toBe("hand");
    expect(game.card(target).zone).toBe("board");
  });
  it("leaves the unit banished when Warden prevents battlefield entry", () => {
    const game = setup({}, { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] }),
      target = game.id("p1", unit, "board");
    cast(game, target);
    game.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:0" });
    game.playerOne.cancelPlay();
    expect(game.card(target).zone).toBe("banished");
  });
  it("mistargets after the unit returns to hand in response", () => {
    const game = setup({ hand: [thrill, retreat] }),
      target = game.id("p1", unit, "board");
    game.playerOne.energy(3);
    game.playerOne.power(fury);
    game.playerOne.play(game.id("p1", thrill, "hand"), { targets: [[target]] });
    game.playerOne.play(game.id("p1", retreat, "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
  });
  it("serializes its battlefield replay requirement", () => {
    const game = setup(),
      target = game.id("p1", unit, "board");
    cast(game, target);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "play",
      card: target,
      location: "battlefield:1",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.cards[target].location).toBe("battlefield:1");
  });
});
