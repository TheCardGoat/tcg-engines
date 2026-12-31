import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const nami = "unl-052-219",
  small = "ogn-044-298",
  unit = "unl-025-219",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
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

function cycle(game: RiftboundTestEngine) {
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  game.playerTwo.endTurn();
  game.settle({ triggerOrder: "listed" });
}
function holder(extra: PlayerFixture = {}) {
  return setup({
    ...extra,
    board: [{ cardId: nami, location: "battlefield:0" }, ...(extra.board ?? [])],
  });
}
describe("Nami, Unleashed", () => {
  it("does not stun without its optional additional payment", () => {
    const game = setup({ hand: [nami] }, { board: [{ cardId: unit }] });
    cast(game, nami);
    expect(game.card(game.id("p2", unit, "board")).stunned).toBeFalsy();
    expect(game.state.prompt).toBeUndefined();
  });
  it("requires Calm Power for the optional cost and stuns a chosen enemy unit", () => {
    const game = setup({ hand: [nami], board: [{ cardId: unit }] }, { board: [{ cardId: unit }] });
    game.playerOne.energy(3);
    game.playerOne.power(runes.fury);
    const play = { type: "play" as const, card: game.id("p1", nami, "hand"), payAdditional: true };
    game.playerOne.expectFailure(play);
    game.playerOne.power(runes.calm);
    game.act("p1", play);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", unit, "board")]],
    });
    const target = game.id("p2", unit, "board");
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(true);
  });
  it("still stuns if Nami leaves after her play trigger is finalized", () => {
    const game = setup({ hand: [nami, retreat] }, { board: [{ cardId: unit }] });
    game.playerOne.energy(3);
    game.playerOne.power(runes.calm);
    game.playerOne.play(game.id("p1", nami, "hand"), { payAdditional: true });
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p2", unit, "board"),
      source = game.id("p1", nami, "board");
    game.playerOne.chooseTargets([[target]]);
    cast(game, retreat, [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(target).stunned).toBe(true);
  });
  it("readies and buffs only the next unit after holding", () => {
    const game = holder({ hand: [small, unit] });
    cycle(game);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({ ready: true, buff: 1 });
    cast(game, unit);
    expect(game.card(game.id("p1", unit, "board"))).toMatchObject({ ready: false, buff: 0 });
  });
  it("does not consume the hold benefit for an intervening spell or gear", () => {
    const discipline = "ogn-058-298",
      gear = "ogn-032-298";
    const game = holder({ hand: [small, discipline, gear] });
    cycle(game);
    cast(game, discipline, [[game.id("p1", nami, "board")]]);
    cast(game, gear);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({ ready: true, buff: 1 });
  });
  it("does not grant a benefit while Nami is at base", () => {
    const game = setup({ hand: [small], board: [{ cardId: nami }] });
    cycle(game);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({
      ready: false,
      buff: 0,
    });
  });
  it("retains an already-created hold benefit after Nami leaves the board", () => {
    const game = holder({ hand: [small, retreat] });
    cycle(game);
    cast(game, retreat, [[game.id("p1", nami, "board")]]);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({ ready: true, buff: 1 });
  });
  it("expires an unused benefit at end of turn", () => {
    const game = holder({ hand: [small, retreat] });
    cycle(game);
    cast(game, retreat, [[game.id("p1", nami, "board")]]);
    cycle(game);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({
      ready: false,
      buff: 0,
    });
  });
  it("counts a unit token as the next unit played", () => {
    const lillia = "unl-082-219",
      sprite = "unl-t07";
    const game = holder({ hand: [small], board: [{ cardId: lillia }] });
    cycle(game);
    game.playerOne.move([game.id("p1", lillia, "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", sprite, "board"))).toMatchObject({
      ready: true,
      buff: 1,
    });
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({
      ready: false,
      buff: 0,
    });
  });
  it("consumes the benefit even when the played unit leaves before the delayed trigger resolves", () => {
    const game = holder({ hand: [small, unit, retreat] });
    cycle(game);
    start(game, small);
    const target = game.id("p1", small, "board");
    cast(game, retreat, [[target]]);
    expect(game.card(target).zone).toBe("hand");
    cast(game, unit);
    expect(game.card(game.id("p1", unit, "board"))).toMatchObject({ ready: false, buff: 0 });
  });
  it("ignores an opponent's Ambush play before the next friendly unit", () => {
    const rengar = "unl-120-219",
      discipline = "ogn-058-298";
    const game = setup(
      { hand: [small, discipline], board: [{ cardId: nami, location: "battlefield:0" }] },
      { hand: [rengar], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    cycle(game);
    start(game, discipline, [[game.id("p1", nami, "board")]]);
    game.pass();
    const cost = getGameplayCard(rengar).cost;
    game.playerTwo.energy(cost.energy);
    game.playerTwo.power(runes[cost.domains[0]], cost.power);
    game.playerTwo.play(game.id("p2", rengar, "hand"), { location: "battlefield:1" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", rengar, "board")).buff).toBe(0);
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({ ready: true, buff: 1 });
  });
  it("resolves both hold benefits on the same next unit when two Namis hold", () => {
    const leeSin = "ogn-078-298";
    const game = holder({
      hand: [leeSin, small],
      board: [{ cardId: nami, location: "battlefield:1" }],
    });
    cycle(game);
    cast(game, leeSin);
    expect(game.card(game.id("p1", leeSin, "board"))).toMatchObject({
      ready: true,
      buff: 2,
    });
    cast(game, small);
    expect(game.card(game.id("p1", small, "board"))).toMatchObject({
      ready: false,
      buff: 0,
    });
  });
  it("preserves the pending benefit across serialization and suggested plays", () => {
    const game = holder({ hand: [small] });
    cycle(game);
    game.playerOne.energy(2);
    const card = game.id("p1", small, "hand"),
      action = { type: "play" as const, card };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Failed play");
    let restored = result.state;
    for (let i = 0; i < 8 && restored.chain.length; i++) {
      const next = applyAction(restored, restored.priority, { type: "pass" });
      expect(next.ok).toBe(true);
      if (!next.ok) throw new Error("Failed continuation");
      restored = next.state;
    }
    expect(restored.cards[card]).toMatchObject({ ready: true, buff: 1 });
  });
});
