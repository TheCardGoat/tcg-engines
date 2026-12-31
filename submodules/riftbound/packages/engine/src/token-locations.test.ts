import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  suggestedActions,
  keyword,
} from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const roost = "unl-130-219",
  burst = "unl-069-219",
  flurry = "unl-044-219",
  poro = "unl-160-219",
  grounds = "unl-217-219",
  unit = "ogn-219-298",
  bird = "unl-t02",
  sprite = "unl-t07";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}

function place(game: RiftboundTestEngine, location: Location) {
  expect(game.state.prompt?.type).toBe("token");
  game.asPlayer(game.state.prompt!.player).chooseLocation(location);
  game.settle({ triggerOrder: "listed" });
}
describe("Unrestricted Unleashed token play locations", () => {
  for (const cardId of [burst, flurry])
    it(`${cardId} lets each token choose base or a controlled battlefield independently`, () => {
      const game = setup({ hand: [cardId], board: [{ cardId: unit, location: "battlefield:0" }] });
      const cost = getGameplayCard(cardId).cost;
      game.playerOne.energy(cost.energy);
      if (cost.power) game.playerOne.power(runes.calm, cost.power);
      game.act("p1", {
        type: "play",
        card: game.id("p1", cardId, "hand"),
        ...(cardId === flurry ? { modes: [1] } : {}),
      });
      game.settle({ triggerOrder: "listed" });
      const amount = cardId === burst ? 2 : 4;
      for (let i = 0; i < amount; i++) {
        expect(game.state.prompt).toMatchObject({
          type: "token",
          player: "p1",
          locations: ["p1:base", "battlefield:0"],
        });
        place(game, i % 2 ? "battlefield:0" : "p1:base");
      }
      const tokens = game.ids("p1", cardId === burst ? sprite : bird, "board");
      expect(tokens).toHaveLength(amount);
      expect(tokens.filter((id) => game.card(id).location === "battlefield:0")).toHaveLength(
        amount / 2,
      );
      for (const id of tokens) expect(game.card(id).ready).toBe(cardId === burst);
      expect(game.state.prompt).toBeUndefined();
    });
  it("Ultrasoft Poro can split its Birds between two controlled battlefields", () => {
    const game = setup({
      board: [
        { cardId: poro, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const source = game.id("p1", poro, "board");
    game.playerOne.activate(source, 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).ready).toBe(false);
    place(game, "battlefield:0");
    place(game, "battlefield:1");
    const tokens = game.ids("p1", bird, "board");
    expect(tokens.map((id) => game.card(id).location).sort()).toEqual([
      "battlefield:0",
      "battlefield:1",
    ]);
  });
  it("Trapping Grounds can place its Bird at the battlefield just conquered", () => {
    const game = setup(
      { board: [{ cardId: "ogn-088-298" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
      grounds,
    );
    const attacker = game.id("p1", "ogn-088-298", "board"),
      defender = game.id("p2", unit, "board");
    game.playerOne.move([attacker], "battlefield:0");
    one(game);
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "token",
      player: "p1",
      locations: ["p1:base", "battlefield:0"],
    });
    place(game, "battlefield:0");
    expect(game.card(game.id("p1", bird, "board"))).toMatchObject({
      location: "battlefield:0",
      ready: false,
    });
  });
  it("rejects enemy and uncontrolled fields without consuming the pending token", () => {
    const game = setup({ hand: [burst] }, { board: [{ cardId: unit, location: "battlefield:0" }] });
    cast(game, burst);
    const before = game.state;
    for (const location of ["battlefield:0", "battlefield:1", "p2:base"] as const)
      game.playerOne.expectFailure({ type: "chooseLocation", location });
    expect(game.state).toEqual(before);
    place(game, "p1:base");
    place(game, "p1:base");
  });
  it("respects a battlefield's prohibition on playing units", () => {
    const game = setup(
      { hand: [burst], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      "sfd-216-221",
    );
    cast(game, burst);
    expect(game.state.prompt).toMatchObject({ type: "token", locations: ["p1:base"] });
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    place(game, "p1:base");
    place(game, "p1:base");
  });
  it("respects Mageseeker Warden's base-only restriction", () => {
    const game = setup(
      { hand: [burst], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    cast(game, burst);
    expect(game.state.prompt).toMatchObject({ type: "token", locations: ["p1:base"] });
    place(game, "p1:base");
    place(game, "p1:base");
  });
  it("preserves explicit base instructions on Sprite Queen", () => {
    const game = setup({
      hand: ["unl-084-219"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    cast(game, "unl-084-219");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", sprite, "board"))).toMatchObject({
      location: "p1:base",
      ready: true,
    });
  });
});
describe("Walking Roost's opponent token", () => {
  it("the opponent controls the location choice and owns the exhausted Deflect Bird", () => {
    const game = setup(
      { hand: [roost], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, roost);
    expect(game.state.prompt).toMatchObject({
      type: "token",
      player: "p2",
      locations: ["p2:base", "battlefield:1"],
    });
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:1" });
    game.playerTwo.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    expect([...suggestedActions(game.state, "p2")]).toContainEqual({
      type: "chooseLocation",
      location: "battlefield:1",
    });
    const saved = JSON.parse(JSON.stringify(game.state));
    expect(applyAction(saved, "p2", { type: "chooseLocation", location: "battlefield:1" }).ok).toBe(
      true,
    );
    expect(projectGame(saved, "p1").prompt).toMatchObject({ type: "token", player: "p2" });
    place(game, "battlefield:1");
    const token = game.id("p2", bird, "board");
    expect(game.card(token)).toMatchObject({
      owner: "p2",
      controller: "p2",
      ready: false,
      location: "battlefield:1",
    });
    expect(keyword(game.state, game.card(token), "deflect")).toBe(1);
    expect(keyword(game.state, game.card(game.id("p1", roost, "board")), "deflect")).toBe(1);
  });
  it("triggers the opponent's Lillia, not the Roost controller's Lillia", () => {
    const game = setup(
      { hand: [roost], board: [{ cardId: "unl-058-219" }] },
      { board: [{ cardId: "unl-058-219" }] },
    );
    cast(game, roost);
    place(game, "p2:base");
    expect(game.card(game.id("p1", "unl-058-219", "board")).modifiers).toHaveLength(0);
    expect(game.card(game.id("p2", "unl-058-219", "board")).modifiers).toEqual([
      expect.objectContaining({ amount: 1 }),
    ]);
  });
  it("uses the opponent's Breacher permissions and lets them pay Accelerate", () => {
    const game = setup(
      { hand: [roost] },
      { board: [{ cardId: "sfd-029-221" }, { cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, roost);
    const prompt = game.state.prompt;
    if (prompt?.type !== "finalizePlay") throw new Error("Expected token finalization");
    expect(prompt.player).toBe("p2");
    const token = prompt.pending.card;
    game.playerTwo.energy(1);
    game.playerTwo.power(runes.calm, 1);
    game.playerTwo.play(token, { location: "battlefield:1", accelerate: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token)).toMatchObject({
      owner: "p2",
      controller: "p2",
      ready: true,
      location: "battlefield:1",
    });
  });
});
