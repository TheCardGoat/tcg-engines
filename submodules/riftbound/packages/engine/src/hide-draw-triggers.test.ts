import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const jewel = "unl-074-219",
  katarina = "unl-023-219",
  unit = "ogn-219-298",
  premonition = "sfd-087-221",
  hourglass = "ogn-077-298",
  counterstrike = "sfd-194-221";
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

function hide(game: RiftboundTestEngine, cardId = hourglass, player: PlayerId = "p1") {
  game.asPlayer(player).power(runes.mind, 1);
  game
    .asPlayer(player)
    .hide(game.id(player, cardId, "hand"), player === "p1" ? "battlefield:0" : "battlefield:1");
}
describe("Frigid Jewel and actual draw history", () => {
  it("queues exactly one second-draw trigger during draw three, after the spell finishes", () => {
    const game = setup({ hand: [premonition], board: [{ cardId: jewel }, { cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, premonition);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(3);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, [[target]]);
    expect(game.might(target)).toBe(6);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    end(game);
    expect(game.might(target)).toBe(4);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(0);
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(1);
  });
  it("does not trigger on the first or third draw from separate spells", () => {
    const game = setup({
      hand: [counterstrike, counterstrike, counterstrike],
      board: [{ cardId: jewel }, { cardId: unit }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, counterstrike, [[target]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.might(target)).toBe(4);
    cast(game, counterstrike, [[target]]);
    choose(game, [[target]]);
    cast(game, counterstrike, [[target]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.might(target)).toBe(6);
  });
  it("does not trigger retroactively when played after the second draw", () => {
    const game = setup({ hand: [premonition, jewel, counterstrike], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, premonition);
    cast(game, jewel);
    cast(game, counterstrike, [[target]]);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(4);
    expect(game.state.prompt).toBeUndefined();
    expect(game.might(target)).toBe(4);
  });
  it("counts a draw before Jewel enters and triggers on the next one", () => {
    const game = setup({ hand: [jewel, counterstrike, counterstrike], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, counterstrike, [[target]]);
    cast(game, jewel);
    cast(game, counterstrike, [[target]]);
    choose(game, [[target]]);
    expect(game.might(target)).toBe(6);
  });
  it("counts the ordinary turn draw and can trigger on either player's turn", () => {
    const game = setup(
      { hand: [premonition, counterstrike], board: [{ cardId: jewel }, { cardId: unit }] },
      { hand: [counterstrike], board: [{ cardId: unit }] },
    );
    const target = game.id("p1", unit, "board");
    end(game);
    start(game, counterstrike, [[game.id("p2", unit, "board")]], "p2");
    cast(game, premonition);
    choose(game, [[target]]);
    end(game);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    cast(game, counterstrike, [[target]]);
    choose(game, [[target]]);
    expect(game.might(target)).toBe(6);
  });
  it("ignores the opponent's draws", () => {
    const game = setup({ board: [{ cardId: jewel }, { cardId: unit }] }, { hand: [premonition] });
    end(game);
    cast(game, premonition, [], "p2");
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(4);
    expect(game.state.prompt).toBeUndefined();
  });
  it("each copy triggers independently and cannot target an enemy", () => {
    const game = setup(
      { hand: [premonition], board: [{ cardId: jewel }, { cardId: jewel }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    cast(game, premonition);
    const enemy = game.id("p2", unit, "board"),
      target = game.id("p1", unit, "board");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    choose(game, [[target]]);
    choose(game, [[target]]);
    expect(game.might(target)).toBe(8);
  });
  it("does not count a returned unit as a draw", () => {
    const game = setup({
      hand: ["ogn-104-298", counterstrike],
      board: [{ cardId: jewel }, { cardId: unit }, { cardId: katarina }],
    });
    cast(game, "ogn-104-298", [[game.id("p1", katarina, "board")]]);
    cast(game, counterstrike, [[game.id("p1", unit, "board")]]);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(game.state.prompt).toBeUndefined();
  });
  it("survives JSON serialization and exposes only the public draw count", () => {
    const game = setup({
      hand: [premonition],
      deck: [hourglass, hourglass, hourglass],
      board: [{ cardId: jewel }, { cardId: unit }],
    });
    cast(game, premonition);
    const state = JSON.parse(JSON.stringify(game.state));
    const target = game.id("p1", unit, "board");
    expect(applyAction(state, "p1", { type: "chooseTargets", targets: [[target]] }).ok).toBe(true);
    const view = projectGame(state, "p2");
    expect(view.players.p1.cardsDrawnThisTurn).toBe(3);
    expect(JSON.stringify(view)).not.toContain(hourglass);
    for (const id of state.players.p1.hand)
      expect(JSON.stringify(view)).not.toContain(JSON.stringify(id));
  });
  it("counts a selected inspection card as a draw and recycles the rest before triggering", () => {
    const game = setup({
      hand: [counterstrike, "sfd-058-221"],
      deck: [unit, hourglass, unit, unit, unit],
      board: [{ cardId: jewel }, { cardId: unit }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, counterstrike, [[target]]);
    const selected = game.playerOne.state.deck[0];
    cast(game, "sfd-058-221");
    game.playerOne.chooseCards([selected]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(selected).zone).toBe("hand");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(2);
    expect(game.state.resolution).toBeUndefined();
    choose(game, [[target]]);
    expect(game.might(target)).toBe(6);
  });
  it("does not count looked-at or recycled cards when inspection is declined", () => {
    const game = setup({
      hand: ["sfd-058-221"],
      deck: [hourglass, unit],
      board: [{ cardId: jewel }],
    });
    cast(game, "sfd-058-221");
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("counts each unchosen Void Rush card as an individual draw", () => {
    const game = setup({
      hand: ["sfd-188-221"],
      deck: [unit, unit],
      board: [{ cardId: jewel }, { cardId: unit }],
    });
    cast(game, "sfd-188-221");
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(2);
    choose(game, [[game.id("p1", unit, "board")]]);
  });
  it("does not count cards from a countered draw spell", () => {
    const game = setup(
      { hand: [premonition], board: [{ cardId: jewel }, { cardId: unit }] },
      { hand: ["ogn-064-298"] },
    );
    const spell = game.id("p1", premonition, "hand");
    start(game, premonition);
    cast(game, "ogn-064-298", [[spell]], "p2");
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("finishes without a target if there are no friendly units", () => {
    const game = setup({ hand: [premonition], board: [{ cardId: jewel }] });
    cast(game, premonition);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(3);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("continues counting through burnout", () => {
    const game = setup({
      hand: [premonition],
      deck: [unit],
      trash: [unit, unit],
      board: [{ cardId: jewel }, { cardId: unit }],
    });
    cast(game, premonition);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(3);
    expect(game.state.events.some((e) => e.type === "burnout")).toBe(true);
    choose(game, [[game.id("p1", unit, "board")]]);
  });
});
describe("Katarina hide and face-down play triggers", () => {
  it("readies after a successful hide without revealing the card", () => {
    const game = setup({
      hand: [hourglass],
      board: [
        { cardId: katarina, ready: false },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const hidden = game.id("p1", hourglass, "hand"),
      kat = game.id("p1", katarina, "board");
    hide(game);
    expect(game.card(kat).ready).toBe(false);
    const view = JSON.stringify(projectGame(game.state, "p2"));
    expect(view).not.toContain(hourglass);
    expect(view).not.toContain(JSON.stringify(hidden));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(kat).ready).toBe(true);
  });
  it("does not ready for an opponent's hide", () => {
    const game = setup(
      { board: [{ cardId: katarina }] },
      { hand: [hourglass], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    game.playerOne.move([game.id("p1", katarina, "board")], "battlefield:0");
    one(game);
    game.settle({ triggerOrder: "listed" });
    end(game);
    hide(game, hourglass, "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", katarina, "board")).ready).toBe(false);
  });
  it("does not emit a trigger when hiding fails", () => {
    const game = setup({ hand: [hourglass], board: [{ cardId: katarina, ready: false }] });
    const before = game.state;
    const result = game.attempt("p1", {
      type: "hide",
      card: game.id("p1", hourglass, "hand"),
      location: "battlefield:0",
    });
    expect(result.ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("damages an enemy anywhere after a hidden gear resolves", () => {
    const game = setup(
      {
        hand: [hourglass],
        board: [{ cardId: katarina }, { cardId: unit, location: "battlefield:0" }],
      },
      { board: [{ cardId: unit }] },
    );
    hide(game);
    game.settle({ triggerOrder: "listed" });
    end(game);
    end(game);
    game.playerOne.play(game.id("p1", hourglass, "hidden"));
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    const enemy = game.id("p2", unit, "board");
    choose(game, [[enemy]]);
    expect(game.card(enemy).damage).toBe(2);
  });
  for (const countered of [false, true])
    it(`a hidden spell ${countered ? "countered does not trigger" : "resolving triggers"} Katarina`, () => {
      const trap = "unl-013-219";
      const game = setup(
        {
          hand: [trap],
          board: [{ cardId: katarina }, { cardId: unit, location: "battlefield:0" }],
        },
        { hand: ["ogn-064-298"], board: [{ cardId: unit }] },
      );
      hide(game, trap);
      game.settle({ triggerOrder: "listed" });
      end(game);
      end(game);
      const spell = game.id("p1", trap, "hidden");
      game.playerOne.play(spell, { targets: [[game.id("p1", unit, "board")]] });
      if (countered) cast(game, "ogn-064-298", [[spell]], "p2");
      else game.settle({ triggerOrder: "listed" });
      const enemy = game.id("p2", unit, "board");
      if (!countered) choose(game, [[enemy]]);
      expect(game.card(enemy).damage).toBe(countered ? 0 : 2);
      expect(game.state.prompt).toBeUndefined();
    });
  it("does not damage an enemy for the same card played from hand", () => {
    const game = setup(
      { hand: [hourglass], board: [{ cardId: katarina }] },
      { board: [{ cardId: unit }] },
    );
    cast(game, hourglass);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p2", unit, "board")).damage).toBe(0);
  });
});
