import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const unit = "ogn-219-298",
  sprite = "unl-t07",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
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
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}

const lillia = "unl-082-219",
  guardian = "unl-122-219",
  wallop = "ogn-146-298";

describe("Lillia's movement origin", () => {
  for (const origin of ["p1:base", "battlefield:0"] as const)
    it(`leaves a ready Sprite at ${origin}`, () => {
      const game = setup({
        board: [
          { cardId: lillia, location: origin },
          { cardId: unit, location: "battlefield:0" },
        ],
      });
      const card = game.id("p1", lillia, "board");
      game.playerOne.move([card], origin === "p1:base" ? "battlefield:0" : "p1:base");
      game.settle({ triggerOrder: "listed" });
      expect(game.card(game.id("p1", sprite, "board"))).toMatchObject({
        location: origin,
        ready: true,
      });
      expect(
        game.state.events.filter(
          (e) => e.type === "played" && e.card === game.id("p1", sprite, "board"),
        ),
      ).toHaveLength(1);
    });
  it("keeps the origin when its source returns to hand before resolution", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: lillia }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", lillia, "board");
    game.playerOne.move([card], "battlefield:0");
    cast(game, retreat, [[card]]);
    expect(game.card(card).zone).toBe("hand");
    expect(game.card(game.id("p1", sprite, "board")).location).toBe("p1:base");
  });
  it("retains a separate origin for each move before either trigger resolves", () => {
    const game = setup({
      hand: [flash],
      board: [{ cardId: lillia }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", lillia, "board");
    game.playerOne.move([card], "battlefield:0");
    cast(game, flash, [[card]]);
    expect(
      game
        .ids("p1", sprite, "board")
        .map((id) => game.card(id).location)
        .sort(),
    ).toEqual(["battlefield:0", "p1:base"]);
  });
  it("does not trigger for returning to hand", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: lillia, location: "battlefield:0" }] });
    cast(game, retreat, [[game.id("p1", lillia, "board")]]);
    expect(game.ids("p1", sprite, "board")).toHaveLength(0);
  });
  it("creates its controller's Sprite when an enemy moves it", () => {
    const game = setup(
      { board: [{ cardId: lillia, location: "battlefield:0" }] },
      { hand: ["ogn-043-298"] },
    );
    end(game);
    fund(game, "ogn-043-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-043-298", "hand"), {
      targets: [[game.id("p1", lillia, "board")]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", sprite, "board")).location).toBe("battlefield:0");
    expect(game.ids("p2", sprite, "board")).toHaveLength(0);
  });
  it("kills its Temporary Sprite at its controller's next Beginning", () => {
    const game = setup({
      board: [{ cardId: lillia }, { cardId: unit, location: "battlefield:0" }],
    });
    game.playerOne.move([game.id("p1", lillia, "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    const token = game.id("p1", sprite, "board");
    end(game);
    expect(game.card(token).zone).toBe("board");
    end(game);
    expect(game.card(token).zone).toBe("removed");
  });
  for (const accelerate of [false, true])
    it(`enters ${accelerate ? "ready" : "exhausted"} when Accelerate is ${accelerate ? "paid" : "declined"}`, () => {
      const game = setup({ hand: [lillia] });
      fund(game, lillia);
      if (accelerate) {
        game.playerOne.energy(1);
        game.playerOne.power(runes.mind, 1);
      }
      const card = game.id("p1", lillia, "hand");
      game.playerOne.play(card, { accelerate });
      expect(game.card(card).ready).toBe(accelerate);
      expect(game.ids("p1", sprite, "board")).toHaveLength(0);
    });
});

describe("Crescent Guardian's conditional additional cost", () => {
  for (const paid of [false, true])
    it(`enters ${paid ? "ready" : "exhausted"} after a spell with payment ${paid}`, () => {
      const game = setup({ hand: [guardian, wallop], board: [{ cardId: unit }] });
      cast(game, wallop, [[game.id("p1", unit, "board")]]);
      fund(game, guardian);
      game.playerOne.power(runes.chaos, 1);
      const card = game.id("p1", guardian, "hand");
      const action = { type: "play" as const, card, payAdditional: paid };
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining(action),
      );
      game.act("p1", action);
      expect(game.card(card).ready).toBe(paid);
      expect(game.playerOne.state.power.chaos).toBe(paid ? 0 : 1);
      expect(game.state.events.filter((e) => e.type === "readied" && e.card === card)).toHaveLength(
        0,
      );
      expect(projectGame(game.state, "p1").players.p1.finalizedKinds).toContain("spell");
    });
  it("does not permit payment before a spell, but still allows ordinary exhausted entry", () => {
    const game = setup({ hand: [guardian] });
    fund(game, guardian);
    game.playerOne.power(runes.chaos, 1);
    const card = game.id("p1", guardian, "hand");
    game.playerOne.expectFailure({ type: "play", card, payAdditional: true });
    expect(
      game.playerOne.hasSuggestedAction(
        (a) => a.type === "play" && a.card === card && a.payAdditional,
      ),
    ).toBe(false);
    game.playerOne.play(card);
    expect(game.card(card).ready).toBe(false);
  });
  it("rejects wrong-domain Power without consuming the unit", () => {
    const game = setup({ hand: [guardian, wallop], board: [{ cardId: unit }] });
    cast(game, wallop, [[game.id("p1", unit, "board")]]);
    fund(game, guardian);
    game.playerOne.power(runes.mind, 1);
    const card = game.id("p1", guardian, "hand");
    game.playerOne.expectFailure({ type: "play", card, payAdditional: true });
    expect(game.card(card).zone).toBe("hand");
  });
  it("counts a finalized spell even when the opponent counters it", () => {
    const game = setup(
      { hand: [guardian, wallop], board: [{ cardId: unit }] },
      { hand: ["ogn-064-298"] },
    );
    const spell = game.id("p1", wallop, "hand");
    start(game, wallop, [[game.id("p1", unit, "board")]]);
    cast(game, "ogn-064-298", [[spell]], "p2");
    fund(game, guardian);
    game.playerOne.power(runes.chaos, 1);
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", guardian, "hand"),
        payAdditional: true,
      }).ok,
    ).toBe(true);
    expect(game.playerOne.state.finalizedKinds ?? []).toContain("spell");
    expect(game.playerTwo.state.finalizedKinds).toContain("spell");
    const card = game.id("p1", guardian, "hand");
    game.playerOne.play(card, { payAdditional: true });
    expect(game.card(card).ready).toBe(true);
  });
  it("does not count an opponent's spell during its own turn", () => {
    const game = setup(
      { hand: [guardian], board: [{ cardId: unit }] },
      { hand: ["ogn-058-298"], board: [{ cardId: unit }] },
    );
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-058-298", [[game.id("p2", unit, "board")]], "p2");
    if (game.state.showdown) {
      game.pass();
      game.pass();
    }
    fund(game, guardian);
    game.playerOne.power(runes.chaos, 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", guardian, "hand"),
      payAdditional: true,
    });
    expect(game.playerOne.state.finalizedKinds ?? []).not.toContain("spell");
  });
  it("accepts a declared additional cost discounted to zero", () => {
    const game = setup({ hand: [guardian, wallop], board: [{ cardId: "sfd-149-221" }] });
    cast(game, wallop, [[game.id("p1", "sfd-149-221", "board")]]);
    fund(game, guardian);
    const card = game.id("p1", guardian, "hand");
    game.playerOne.play(card, { payAdditional: true, optionalCostPower: [1] });
    expect(game.card(card).ready).toBe(true);
    expect(game.playerOne.state.power.chaos ?? 0).toBe(0);
  });
  for (const other of [unit, "ogn-032-298"])
    it(`does not count a nonspell play (${other})`, () => {
      const game = setup({ hand: [guardian, other] });
      cast(game, other);
      fund(game, guardian);
      game.playerOne.power(runes.chaos, 1);
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", guardian, "hand"),
        payAdditional: true,
      });
      expect(game.playerOne.state.finalizedKinds).not.toContain("spell");
    });
  it("resets spell-play history for both players at the turn boundary", () => {
    const game = setup({ hand: [guardian, wallop], board: [{ cardId: unit }] });
    cast(game, wallop, [[game.id("p1", unit, "board")]]);
    end(game);
    expect(game.playerOne.state.finalizedKinds).toEqual([]);
    end(game);
    fund(game, guardian);
    game.playerOne.power(runes.chaos, 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", guardian, "hand"),
      payAdditional: true,
    });
  });
});
