import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
const maduli = "unl-144-219",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  wallop = "ogn-146-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
const runes = testRunes;
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = { board: [{ cardId: unit, location: "battlefield:0" }] },
) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: maduli, ready: false }])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function activate(game: RiftboundTestEngine, destination: Location = "battlefield:0") {
  game.playerOne.power(runes.chaos);
  game.playerOne.activate(game.id("p1", maduli, "board"), 0, { destinations: [destination] });
}
function cast(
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
  game.settle({ triggerOrder: "listed" });
}
describe("Maduli the Gatekeeper", () => {
  it("moves exhausted for one Chaos Power when its Might exceeds the enemies' total", () => {
    const game = setup(),
      self = game.id("p1", maduli, "board");
    activate(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.card(self).location).toBe("p1:base");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(self)).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.playerOne.state.power.chaos ?? 0).toBe(0);
  });
  it("does not exhaust a ready Maduli as an activation cost", () => {
    const game = setup({ board: [{ cardId: maduli }] });
    activate(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", maduli, "board")).ready).toBe(true);
  });
  it.each([6, 7])("pays but does not move against total Might %i", (total) => {
    const game = setup(
      {},
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0", buff: total - 6 },
        ],
      },
    );
    activate(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", maduli, "board")).location).toBe("p1:base");
    expect(game.playerOne.state.power.chaos ?? 0).toBe(0);
  });
  it("sums multiple enemies rather than checking only the strongest", () => {
    const game = setup(
      {},
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    activate(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", maduli, "board")).location).toBe("battlefield:0");
  });
  it.each(["p1:base", "battlefield:1"] as const)(
    "rejects %s without an occupied enemy battlefield",
    (destination) => {
      const game = setup();
      game.playerOne.power(runes.chaos);
      expect(
        game.attempt("p1", {
          type: "activate",
          card: game.id("p1", maduli, "board"),
          ability: 0,
          destinations: [destination],
        }),
      ).toMatchObject({ ok: false, state: game.state });
    },
  );
  it("rejects a friendly occupied battlefield", () => {
    const game = setup({
      board: [
        { cardId: maduli, ready: false },
        { cardId: small, location: "battlefield:1" },
      ],
    });
    game.playerOne.power(runes.chaos);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", maduli, "board"),
      ability: 0,
      destinations: ["battlefield:1"],
    });
  });
  it("does not spend a different domain as Chaos Power", () => {
    const game = setup();
    game.playerOne.power(runes.mind);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", maduli, "board"),
      ability: 0,
      destinations: ["battlefield:0"],
    });
  });
  it("rechecks the destination's enemy Might after a response", () => {
    const game = setup(
      {},
      { hand: [discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    activate(game);
    cast(game, discipline, [[game.id("p2", unit, "board")]], "p2");
    expect(game.card(game.id("p1", maduli, "board")).location).toBe("p1:base");
  });
  it("can become strong enough after activation through a response", () => {
    const game = setup(
      { hand: [discipline] },
      { board: [{ cardId: unit, buff: 3, location: "battlefield:0" }] },
    );
    activate(game);
    cast(game, discipline, [[game.id("p1", maduli, "board")]]);
    expect(game.card(game.id("p1", maduli, "board")).location).toBe("battlefield:0");
  });
  it("does not move when the last occupant leaves in response", () => {
    const game = setup(
      {},
      { hand: [retreat], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    activate(game);
    cast(game, retreat, [[game.id("p2", unit, "board")]], "p2");
    expect(game.card(game.id("p1", maduli, "board")).location).toBe("p1:base");
  });
  it("cannot move its departed incarnation", () => {
    const game = setup({ hand: [retreat] }),
      self = game.id("p1", maduli, "board");
    activate(game);
    cast(game, retreat, [[self]]);
    expect(game.card(self).zone).toBe("hand");
  });
  it("does not ready in its Awaken Phase", () => {
    const game = setup({}, {}),
      self = game.id("p1", maduli, "board");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(self).ready).toBe(false);
    expect(game.state.events.some((e) => e.type === "readied" && e.card === self)).toBe(false);
  });
  it("does not ready through a spell and emits no ready event", () => {
    const game = setup({ hand: [wallop] }),
      self = game.id("p1", maduli, "board");
    cast(game, wallop, [[self]]);
    expect(game.card(self).ready).toBe(false);
    expect(game.state.events.some((e) => e.type === "readied" && e.card === self)).toBe(false);
  });
  it("may enter ready through Magma Wurm's replacement", () => {
    const game = setup({ hand: [maduli], board: [{ cardId: "ogn-011-298" }] });
    cast(game, maduli);
    expect(game.card(game.id("p1", maduli, "board")).ready).toBe(true);
  });
  it("a copied Maduli also cannot be readied, despite entering as a ready Reflection", () => {
    const mirror = "unl-200-219",
      game = setup({ hand: [mirror, wallop] });
    cast(game, mirror, [[game.id("p1", maduli, "board")]]);
    const token = game.id("p1", "unl-t06", "board");
    expect(game.card(token).ready).toBe(true);
    game.playerOne.move([token], "battlefield:1");
    cast(game, wallop, [[token]]);
    expect(game.card(token).ready).toBe(false);
  });
  it("has normal timing even though its cost does not exhaust", () => {
    const game = setup({ board: [{ cardId: maduli, ready: false }, { cardId: small }] });
    game.playerOne.move([game.id("p1", small, "board")], "battlefield:1");
    game.playerOne.power(runes.chaos);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", maduli, "board"),
      ability: 0,
      destinations: ["battlefield:0"],
    });
  });
  it("suggests and serializes the occupied-enemy destination", () => {
    const game = setup();
    game.playerOne.power(runes.chaos);
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "activate" && a.card === game.id("p1", maduli, "board"),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    game.act("p1", action!);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", maduli, "board")).location).toBe("battlefield:0");
  });
});
