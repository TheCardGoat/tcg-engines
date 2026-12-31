import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const sharp = "sfd-081-221",
  gold = "sfd-t03";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function tokens(game: RiftboundTestEngine, player: PlayerId) {
  return Object.values(game.state.cards).filter(
    (card) => card.cardId === gold && card.zone === "board" && card.controller === player,
  );
}
function choose(game: RiftboundTestEngine, player: PlayerId, accept: boolean) {
  expect(game.state.prompt).toMatchObject({ type: "choice", player });
  game.asPlayer(player).chooseOption(accept ? 0 : 1);
  game.settle({ triggerOrder: "listed" });
}
describe("Card Sharp", () => {
  it.each([
    [true, true, 2, 1],
    [true, false, 1, 0],
    [false, true, 1, 1],
    [false, false, 0, 0],
  ] as const)("independent offers: self %s, opponent %s", (own, opponent, ownCount, enemyCount) => {
    const game = setup({ hand: [sharp] });
    play(game, sharp);
    choose(game, "p1", own);
    expect(tokens(game, "p1")).toHaveLength(own ? 1 : 0);
    expect(tokens(game, "p2")).toHaveLength(0);
    choose(game, "p2", opponent);
    expect(tokens(game, "p1")).toHaveLength(ownCount);
    expect(tokens(game, "p2")).toHaveLength(enemyCount);
    for (const player of ["p1", "p2"] as const) {
      for (const token of tokens(game, player))
        expect(token).toMatchObject({
          owner: player,
          controller: player,
          ready: false,
          location: `${player}:base`,
        });
      expect(game.asPlayer(player).state.energy).toBe(0);
      expect(
        game.state.events.filter(
          (event) =>
            event.type === "played" &&
            event.player === player &&
            event.card &&
            game.card(event.card).cardId === gold,
        ),
      ).toHaveLength(player === "p1" ? ownCount : enemyCount);
    }
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not allow other players, invalid options, or intervening actions during either offer", () => {
    const game = setup({ hand: [sharp] });
    play(game, sharp);
    for (const actor of ["p1", "p2"] as const) {
      const other = actor === "p1" ? "p2" : "p1";
      const before = game.state;
      game.asPlayer(other).expectFailure({ type: "chooseOption", option: 0 });
      for (const option of [-1, 2, 0.5])
        game.asPlayer(actor).expectFailure({ type: "chooseOption", option });
      game.asPlayer(actor).expectFailure({ type: "pass" });
      expect(game.state).toEqual(before);
      choose(game, actor, true);
    }
    expect(tokens(game, "p1")).toHaveLength(2);
    expect(tokens(game, "p2")).toHaveLength(1);
  });
  it("finishes both offers and the bonus after Card Sharp leaves in response", () => {
    const game = setup({ hand: [sharp, "ogn-104-298"] });
    game.playerOne.energy(4);
    const source = game.id("p1", sharp, "hand");
    game.playerOne.play(source);
    game.playerOne.play(game.id("p1", "ogn-104-298", "hand"), { targets: [[source]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("hand");
    choose(game, "p1", false);
    choose(game, "p2", true);
    expect(tokens(game, "p1")).toHaveLength(1);
    expect(tokens(game, "p2")).toHaveLength(1);
  });
  it("does not reuse an earlier opponent's acceptance for the next Card Sharp", () => {
    const game = setup({ hand: [sharp, sharp] });
    play(game, sharp);
    choose(game, "p1", false);
    choose(game, "p2", true);
    play(game, sharp);
    choose(game, "p1", false);
    choose(game, "p2", false);
    expect(tokens(game, "p1")).toHaveLength(1);
    expect(tokens(game, "p2")).toHaveLength(1);
  });
  it("applies the receiving player's Industrialist to their Gold only", () => {
    const game = setup({ hand: [sharp] }, { legend: "sfd-171-221" });
    play(game, sharp);
    choose(game, "p1", true);
    choose(game, "p2", true);
    expect(tokens(game, "p2")[0].ready).toBe(true);
    expect(tokens(game, "p1").every((token) => !token.ready)).toBe(true);
  });
  it("resumes the second offer from JSON without replaying the first token", () => {
    const game = setup({ hand: [sharp] });
    play(game, sharp);
    choose(game, "p1", true);
    const first = tokens(game, "p1")[0].id;
    const action = { type: "chooseOption" as const, option: 0 };
    expect([...suggestedActions(game.state, "p2")]).toContainEqual(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action)).toEqual(
      applyAction(game.state, "p2", action),
    );
    choose(game, "p2", true);
    expect(tokens(game, "p1").filter((token) => token.id === first)).toHaveLength(1);
    expect(tokens(game, "p1")).toHaveLength(2);
  });
  it("on the opponent's turn offers them Gold first and grants the controller's bonus last", () => {
    const mixologist = "sfd-165-221",
      vengeance = "ogn-229-298";
    const game = setup(
      { trash: [sharp], board: [{ cardId: mixologist, location: "battlefield:0" }] },
      { hand: [vengeance] },
    );
    const source = game.id("p1", sharp, "trash");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    play(game, vengeance, [[game.id("p1", mixologist, "board")]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.chooseTargets([[source]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.playerOne.play(source);
    game.settle({ triggerOrder: "listed" });
    choose(game, "p2", true);
    expect(tokens(game, "p2")).toHaveLength(1);
    expect(tokens(game, "p1")).toHaveLength(0);
    choose(game, "p1", false);
    expect(tokens(game, "p1")).toHaveLength(1);
    expect(tokens(game, "p2")).toHaveLength(1);
  });
});
