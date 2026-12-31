import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, Location } from "./index.ts";
const star = "ven-098-166",
  step = "ven-105-166",
  dredge = "ven-049-166",
  brittle = "ven-003-166",
  small = "ogn-044-298",
  large = "ogn-219-298",
  gear = "unl-138-219",
  runes = { fury: "ogn-007-298", chaos: "ogn-166-298", calm: "ogn-042-298" };
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: star }])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

describe("Stargazer", () => {
  it.each([1, 2, 3])(
    "reduces Flow costs with %i copies but preserves one Energy minimum",
    (copies) => {
      const game = setup({
          trash: [brittle],
          board: [...Array.from({ length: copies }, () => ({ cardId: star })), { cardId: gear }],
        }),
        id = game.id("p1", brittle, "trash");
      game.playerOne.energy(copies === 1 ? 2 : 1);
      game.playerOne.power(runes.fury);
      game.playerOne.play(id, { targets: [[game.id("p1", gear, "board")]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(id).zone).toBe("banished");
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("does not reduce a two-Energy Flow spell to zero", () => {
    const game = setup({ trash: [dredge] }),
      id = game.id("p1", dredge, "trash");
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.energy(1);
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("banished");
  });
  it("does not discount the same spell from hand", () => {
    const game = setup({ hand: [dredge] }),
      id = game.id("p1", dredge, "hand");
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.energy(1);
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
  });
  it("does not use an opponent's Stargazer", () => {
    const game = setup({ trash: [dredge], board: [] }, { board: [{ cardId: star }] }),
      id = game.id("p1", dredge, "trash");
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: id });
  });
  it("discounts Flow granted by Kennen", () => {
    const kennen = "ven-113-166",
      wallop = "ogn-146-298",
      game = setup({
        trash: [wallop],
        board: [{ cardId: star }, { cardId: kennen }, { cardId: small, ready: false }],
      }),
      id = game.id("p1", wallop, "trash");
    game.playerOne.move([game.id("p1", kennen, "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.chooseTargets([[id]]);
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.energy(1);
    game.playerOne.play(id, { targets: [[game.id("p1", small, "board")]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("banished");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not waive Flow's Power requirement", () => {
    const game = setup({ trash: [brittle], board: [{ cardId: star }, { cardId: gear }] }),
      id = game.id("p1", brittle, "trash");
    game.playerOne.energy(2);
    game.playerOne.expectFailure({
      type: "play",
      card: id,
      targets: [[game.id("p1", gear, "board")]],
    });
  });
});
describe("Twilight Step", () => {
  function cast(
    game: RiftboundTestEngine,
    target: string,
    location: Location,
    from: "hand" | "trash" = "hand",
  ) {
    game.playerOne.energy(from === "hand" ? 2 : 4);
    game.playerOne.power(runes.chaos);
    const id = game.id("p1", step, from);
    game.playerOne.play(id, { targets: [[target]], destinations: [location] });
    game.settle({ triggerOrder: "listed" });
    return id;
  }
  it.each(["p1", "p2"] as const)("moves a %s unit from base to a battlefield", (player) => {
    const game = setup(
        { hand: [step], board: player === "p1" ? [{ cardId: small }] : [] },
        { board: player === "p2" ? [{ cardId: small }] : [] },
      ),
      target = game.id(player, small, "board");
    cast(game, target, "battlefield:0");
    expect(game.card(target).location).toBe("battlefield:0");
  });
  it("accepts three Might but rejects four", () => {
    const game = setup({ hand: [step], board: [{ cardId: small, buff: 1 }, { cardId: large }] }),
      target = game.id("p1", small, "board"),
      wrong = game.id("p1", large, "board");
    game.playerOne.energy(2);
    game.playerOne.power(runes.chaos);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", step, "hand"),
      targets: [[wrong]],
      destinations: ["battlefield:0"],
    });
    game.playerOne.play(game.id("p1", step, "hand"), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("battlefield:0");
  });
  it("pays its Flow cost and is banished after movement", () => {
    const game = setup({ trash: [step], board: [{ cardId: small }] }),
      target = game.id("p1", small, "board"),
      id = cast(game, target, "battlefield:1", "trash");
    expect(game.card(id).zone).toBe("banished");
    expect(game.card(target).location).toBe("battlefield:1");
  });
  it("mistargets if a response increases the unit above three Might", () => {
    const discipline = "ogn-058-298",
      game = setup({ hand: [step, discipline], board: [{ cardId: small }] }),
      target = game.id("p1", small, "board");
    game.playerOne.energy(4);
    game.playerOne.power(runes.chaos);
    game.playerOne.play(game.id("p1", step, "hand"), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    game.playerOne.play(game.id("p1", discipline, "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p1:base");
  });
  it("serializes its target and destination", () => {
    const game = setup({ hand: [step], board: [{ cardId: small }] }),
      target = game.id("p1", small, "board");
    game.playerOne.energy(2);
    game.playerOne.power(runes.chaos);
    expect(
      applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
        type: "play",
        card: game.id("p1", step, "hand"),
        targets: [[target]],
        destinations: ["battlefield:0"],
      }).ok,
    ).toBe(true);
  });
});
