import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const signpost = "unl-045-219",
  unit = "ogn-219-298",
  anchor = "unl-025-219",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  discipline = "ogn-058-298";
const runes = testRunes;
const resources = () => runeBoard(8);
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed" });
}

function activation(game: RiftboundTestEngine, paid?: string, target?: string) {
  return {
    type: "activate" as const,
    card: game.id("p1", signpost, "board"),
    ability: 0,
    costs: [[paid ?? game.id("p1", anchor, "board")]],
    targets: [[target ?? game.id("p1", unit, "board")]],
  };
}
function fixture(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return setup(
    {
      ...p1,
      board: [
        { cardId: signpost },
        { cardId: anchor, location: "battlefield:0" },
        { cardId: unit },
        ...(p1.board ?? []),
      ],
    },
    p2,
  );
}
describe("Forgotten Signpost", () => {
  it.each([
    ["exhaust", 0],
    [0, "exhaust"],
  ] as const)("pays both exhaustion costs in order %s", (...order) => {
    const game = fixture(),
      play = { ...activation(game), costOrder: [...order] };
    const paid = game.id("p1", anchor, "board"),
      target = game.id("p1", unit, "board");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining(activation(game)),
    );
    game.act("p1", play);
    expect(game.card(paid).ready).toBe(false);
    expect(game.card(game.id("p1", signpost, "board")).ready).toBe(false);
    expect(game.card(target).location).toBe("p1:base");
    let restored = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 8 && restored.chain.length; i++) {
      const result = applyAction(restored, restored.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error("Failed continuation");
      restored = result.state;
    }
    expect(restored.cards[target].location).toBe("battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ location: "battlefield:0", ready: true });
    game.playerOne.expectFailure(activation(game));
  });
  it("moves an exhausted target without readying it", () => {
    const game = setup({
      board: [
        { cardId: signpost },
        { cardId: anchor, location: "battlefield:0" },
        { cardId: unit, ready: false },
      ],
    });
    game.act("p1", activation(game));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit, "board"))).toMatchObject({
      location: "battlefield:0",
      ready: false,
    });
  });
  it("rejects using the moved unit as its own payment", () => {
    const game = fixture(),
      target = game.id("p1", unit, "board");
    game.playerOne.expectFailure(activation(game, target, target));
    expect(game.card(target).ready).toBe(true);
    expect(game.card(game.id("p1", signpost, "board")).ready).toBe(true);
  });
  it("requires exactly one ready friendly board unit as payment", () => {
    const game = fixture(
      { hand: [anchor], board: [{ cardId: anchor, ready: false }] },
      { board: [{ cardId: anchor }] },
    );
    const play = activation(game),
      [ready, exhausted] = game.ids("p1", anchor, "board");
    for (const costs of [
      [],
      [[]],
      [[ready, exhausted]],
      [[exhausted]],
      [[game.id("p2", anchor, "board")]],
      [[game.id("p1", anchor, "hand")]],
      [[game.id("p1", signpost, "board")]],
    ])
      game.playerOne.expectFailure({ ...play, costs });
    expect(game.card(ready).ready).toBe(true);
    expect(game.card(play.card).ready).toBe(true);
  });
  it("requires the Signpost itself to be ready", () => {
    const game = setup({
      board: [{ cardId: signpost, ready: false }, { cardId: anchor }, { cardId: unit }],
    });
    game.playerOne.expectFailure(activation(game));
    expect(game.card(game.id("p1", anchor, "board")).ready).toBe(true);
  });
  it("requires a different friendly unit target and does not accept a chosen destination", () => {
    const game = fixture({ hand: [unit] }, { board: [{ cardId: unit }] });
    for (const target of [
      game.id("p2", unit, "board"),
      game.id("p1", unit, "hand"),
      game.id("p1", signpost, "board"),
    ])
      game.playerOne.expectFailure(activation(game, undefined, target));
    game.playerOne.expectFailure({ ...activation(game), targets: [] });
    game.playerOne.expectFailure({ ...activation(game), destinations: ["battlefield:1"] });
  });
  it("uses the paid unit's current location after a Reaction moves it", () => {
    const game = setup({
      hand: [flash],
      board: [
        { cardId: signpost },
        { cardId: anchor, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const paid = game.id("p1", anchor, "board"),
      target = game.id("p1", unit, "board");
    game.act("p1", activation(game));
    cast(game, flash, [[paid]]);
    expect(game.card(paid).location).toBe("p1:base");
    expect(game.card(target).location).toBe("p1:base");
  });
  it("does not use the paid unit's old location after it leaves the board", () => {
    const game = fixture({ hand: [retreat] });
    const paid = game.id("p1", anchor, "board"),
      target = game.id("p1", unit, "board");
    game.act("p1", activation(game));
    cast(game, retreat, [[paid]]);
    expect(game.card(paid).zone).toBe("hand");
    expect(game.card(target).location).toBe("p1:base");
  });
  it("does not move the target after that incarnation leaves the board", () => {
    const game = fixture({ hand: [retreat] }),
      target = game.id("p1", unit, "board");
    game.act("p1", activation(game));
    cast(game, retreat, [[target]]);
    expect(game.card(target).zone).toBe("hand");
    expect(game.card(game.id("p1", anchor, "board")).ready).toBe(false);
  });
  it("pays its costs even when the two units are already at the same location", () => {
    const game = setup({ board: [{ cardId: signpost }, { cardId: anchor }, { cardId: unit }] });
    game.act("p1", activation(game));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit, "board")).location).toBe("p1:base");
    expect(game.card(game.id("p1", anchor, "board")).ready).toBe(false);
    expect(game.card(game.id("p1", signpost, "board")).ready).toBe(false);
  });
  it("cannot activate as a Reaction to a closed chain", () => {
    const game = fixture({ hand: [discipline] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    game.playerOne.expectFailure(activation(game));
    game.settle({ triggerOrder: "listed" });
    game.act("p1", activation(game));
    game.settle({ triggerOrder: "listed" });
  });
  it("can activate during an open showdown on the opponent's turn", () => {
    const game = setup(
      {
        board: [
          { cardId: signpost },
          { cardId: anchor, location: "battlefield:1" },
          { cardId: unit },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    const target = game.ids("p1", unit, "board").find((id) => game.card(id).location === "p1:base");
    if (!target) throw new Error("Missing base unit");
    game.act("p1", activation(game, undefined, target));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("battlefield:1");
  });
});
