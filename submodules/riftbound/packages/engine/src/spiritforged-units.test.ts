import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, effectiveMight } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gear = "sfd-095-221",
  gold = "sfd-t03";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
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
function playUnit(
  game: RiftboundTestEngine,
  n: number,
  additional = false,
  location: Location = "p1:base",
) {
  const id = game.id("p1", card(n), "hand");
  fund(game, card(n));
  if (additional) {
    const extra = getGameplayCard(card(n)).behavior!.additionalCost!;
    game.playerOne.energy(extra.energy ?? 0);
    if (extra.power) game.playerOne.power(runes[getGameplayCard(card(n)).domains[0]], extra.power);
  }
  game.playerOne.play(id, { payAdditional: additional, location });
  game.settle({ triggerOrder: "listed" });
  return id;
}
function choose(game: RiftboundTestEngine, targets: string[][]) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets);
  game.settle({ triggerOrder: "listed" });
}
function close(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.showdown).toBeUndefined();
}
describe("Spiritforged entry conditions and keywords", () => {
  it("Eager Drakehound enters ready and can immediately move", () => {
    const game = setup({ hand: [card(6)] });
    const id = playUnit(game, 6);
    expect(game.card(id).ready).toBe(true);
    game.playerOne.move([id], "battlefield:0");
    expect(game.card(id).location).toBe("battlefield:0");
  });
  it.each([0, 1, 2, 3])(
    "Dunebreaker checks the %i remaining cards after leaving hand",
    (remaining) => {
      const game = setup({ hand: [card(27), ...Array<string>(remaining).fill(unit)] });
      const id = playUnit(game, 27);
      expect(game.playerOne.state.hand).toHaveLength(remaining);
      expect(game.card(id).ready).toBe(remaining <= 2);
    },
  );
  it("Dunebreaker draws two when holding, in addition to the turn's draw", () => {
    const game = setup({ board: [{ cardId: card(27), location: "battlefield:0" }] });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(3);
    expect(
      game.state.events.filter((e) => e.type === "draw" && e.player === "p1").map((e) => e.amount),
    ).toEqual([1, 1, 1]);
  });
  it("Void Drone pays its full hand cost and combines an outside-hand discount with Void Rush", () => {
    const fromHand = setup({ hand: [card(10)] });
    const id = fromHand.id("p1", card(10));
    fromHand.playerOne.energy(1);
    fromHand.playerOne.expectFailure({ type: "play", card: id });
    fromHand.playerOne.energy(2);
    fromHand.playerOne.play(id);
    expect(fromHand.playerOne.state.energy).toBe(0);
    const game = setup({ hand: [card(188)], deck: [card(10), unit] });
    cast(game, card(188));
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const drone = game.id("p1", card(10), "deck");
    game.playerOne.chooseCards([drone]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(drone);
    expect(game.card(drone).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Navori Scout requires an extra unrestricted Power for enemy choices", () => {
    const game = setup({ hand: ["ogn-058-298"] }, { board: [{ cardId: card(37) }] });
    const id = game.id("p2", card(37));
    fund(game, "ogn-058-298");
    const action = { type: "play" as const, card: game.id("p1", "ogn-058-298"), targets: [[id]] };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(6);
  });
  it("Dauntless Vanguard may play to an occupied enemy battlefield but not an open one", () => {
    const game = setup(
      { hand: [card(93)] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    fund(game, card(93));
    const id = game.id("p1", card(93));
    game.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:1" });
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.card(id)).toMatchObject({ ready: false, location: "battlefield:0" });
    expect(game.state.showdown?.combat).toBe(true);
  });
  it("Laurent Bladekeeper can make a standard battlefield-to-battlefield move", () => {
    const game = setup({ board: [{ cardId: card(96), location: "battlefield:0" }] });
    const id = game.id("p1", card(96));
    game.playerOne.move([id], "battlefield:1");
    expect(game.card(id)).toMatchObject({ location: "battlefield:1", ready: false });
  });
  it("Laurent Duelist gains two Might only as an attacker", () => {
    const game = setup(
      { board: [{ cardId: card(156) }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", card(156));
    expect(game.might(id)).toBe(3);
    game.playerOne.move([id], "battlefield:0");
    expect(game.might(id)).toBe(5);
  });
});
describe("Spiritforged additional play costs", () => {
  it.each([13, 67, 98])("does not trigger card %i without its optional additional payment", (n) => {
    const game = setup(
      { hand: [card(n)] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = playUnit(game, n);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.card(id).buff).toBe(0);
    expect(game.card(game.id("p2", unit)).damage).toBe(0);
  });
  it("Blast Corps Cadet pays additional Energy and Fury, then targets a battlefield unit", () => {
    const game = setup(
      { hand: [card(13)] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }] },
    );
    fund(game, card(13));
    const id = game.id("p1", card(13));
    const action = { type: "play" as const, card: id, payAdditional: true };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.mind);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    game.act("p1", action);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", big)]] });
    const target = game.id("p2", unit);
    choose(game, [[target]]);
    expect(game.card(target).damage).toBe(2);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("a paid play trigger survives its source leaving in response", () => {
    const game = setup(
      { hand: [card(13), "ogn-104-298"] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = playUnit(game, 13, true),
      target = game.id("p2", unit);
    game.playerOne.chooseTargets([[target]]);
    cast(game, "ogn-104-298", [[id]]);
    expect(game.card(id).zone).toBe("hand");
    expect(game.card(target).damage).toBe(2);
  });
  it("Frostcoat Cub applies a signed -2 modifier without a Might floor", () => {
    const game = setup({ hand: [card(67)] }, { board: [{ cardId: "ogn-271-298" }] });
    playUnit(game, 67, true);
    const target = game.id("p2", "ogn-271-298");
    choose(game, [[target]]);
    expect(effectiveMight(game.state, game.card(target))).toBe(-1);
    expect(game.card(target).zone).toBe("board");
    game.playerOne.endTurn();
    expect(effectiveMight(game.state, game.card(target))).toBe(1);
  });
  it("Sea Monkey's optional Energy payment produces a respondable buff trigger", () => {
    const game = setup({ hand: [card(98)] });
    fund(game, card(98));
    game.playerOne.energy(1);
    const id = game.id("p1", card(98));
    game.playerOne.play(id, { payAdditional: true });
    expect(game.card(id).buff).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).buff).toBe(1);
  });
});
describe("Spiritforged movement and buff triggers", () => {
  it("Gem Jammer can grant another unit Ganking until the turn ends", () => {
    const game = setup({ hand: [card(7)], board: [{ cardId: unit, location: "battlefield:0" }] });
    playUnit(game, 7);
    const target = game.id("p1", unit);
    choose(game, [[target]]);
    expect(keyword(game.state, game.card(target), "ganking")).toBe(1);
    game.playerOne.move([target], "battlefield:1");
    close(game);
    game.playerOne.endTurn();
    expect(keyword(game.state, game.card(target), "ganking")).toBe(0);
  });
  it("Gem Jammer may target itself or an enemy unit", () => {
    const game = setup({ hand: [card(7)] }, { board: [{ cardId: unit }] });
    const id = playUnit(game, 7);
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[id]] }).ok).toBe(true);
    const target = game.id("p2", unit);
    choose(game, [[target]]);
    expect(keyword(game.state, game.card(target), "ganking")).toBe(1);
  });
  it("Ribbon Dancer's battlefield move boosts another friendly unit anywhere, not itself", () => {
    const game = setup(
      { hand: ["ogn-146-298"], board: [{ cardId: card(38) }, { cardId: unit }] },
      { board: [{ cardId: big }] },
    );
    const id = game.id("p1", card(38)),
      target = game.id("p1", unit);
    game.playerOne.move([id], "battlefield:0");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", big)]] });
    choose(game, [[target]]);
    expect(game.might(target)).toBe(5);
    close(game);
    cast(game, "ogn-146-298", [[id]]);
    game.playerOne.move([id], "p1:base");
    expect(game.state.chain).toEqual([]);
    game.playerOne.endTurn();
    expect(game.might(target)).toBe(4);
  });
  it("Stellacorn Herder draws when moving to a battlefield and back to base", () => {
    const game = setup({ hand: ["ogn-146-298"], board: [{ cardId: card(48) }] });
    const id = game.id("p1", card(48));
    game.playerOne.move([id], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
    close(game);
    cast(game, "ogn-146-298", [[id]]);
    game.playerOne.move([id], "p1:base");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
  it("Simian Ancestor readies only when a new buff is actually placed", () => {
    const game = setup({
      hand: ["ogn-053-298", "ogn-053-298"],
      board: [{ cardId: card(47), ready: false }],
    });
    const id = game.id("p1", card(47));
    cast(game, "ogn-053-298", [[id]]);
    expect(game.card(id)).toMatchObject({ buff: 1, ready: true });
    game.playerOne.move([id], "battlefield:0");
    close(game);
    cast(game, "ogn-053-298", [[id]]);
    expect(game.card(id).ready).toBe(false);
  });
});
describe("Spiritforged gear and trash interactions", () => {
  it.each([true, false])(
    "Disarming Rake may kill either player's gear, or decline (accept: %s)",
    (accept) => {
      const game = setup(
        { hand: [card(32)], board: [{ cardId: gear }] },
        { board: [{ cardId: "sfd-161-221" }] },
      );
      playUnit(game, 32);
      expect(
        game.attempt("p1", { type: "chooseTargets", targets: [[game.id("p1", gear)]] }).ok,
      ).toBe(true);
      const target = game.id("p2", "sfd-161-221");
      if (accept) choose(game, [[target]]);
      else {
        game.playerOne.chooseTargets([], { payCost: false });
        game.settle({ triggerOrder: "listed" });
      }
      expect(game.card(target).zone).toBe(accept ? "trash" : "board");
    },
  );
  it.each([small, gear])(
    "Guardian of the Passage can recover %s on hold but cannot recover a spell",
    (recover) => {
      const game = setup(
        {
          board: [{ cardId: card(35), location: "battlefield:0" }],
          trash: [small, gear, "ogn-058-298"],
        },
        { trash: [gear] },
      );
      game.playerOne.endTurn();
      game.playerTwo.endTurn();
      expect(game.state.prompt?.type).toBe("targets");
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[game.id("p1", "ogn-058-298", "trash")]],
      });
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[game.id("p2", gear, "trash")]],
      });
      const id = game.id("p1", recover, "trash");
      choose(game, [[id]]);
      expect(game.card(id).zone).toBe("hand");
      expect(game.playerOne.state.hand).toHaveLength(2);
    },
  );
  it("Aspiring Engineer returns only its controller's gear from trash", () => {
    const game = setup({ hand: [card(61)], trash: [gear, small] }, { trash: [gear] });
    playUnit(game, 61);
    for (const id of [game.id("p1", small, "trash"), game.id("p2", gear, "trash")])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    const target = game.id("p1", gear, "trash");
    choose(game, [[target]]);
    expect(game.card(target).zone).toBe("hand");
  });
  it("Pickpocket can kill Gold and creates its own exhausted Gold only after an actual kill", () => {
    const game = setup(
      { hand: [card(74)] },
      { board: [{ cardId: gold }, { cardId: "sfd-161-221" }] },
    );
    playUnit(game, 74);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", "sfd-161-221")]],
    });
    const target = game.id("p2", gold);
    choose(game, [[target]]);
    expect(game.card(target).zone).toBe("removed");
    expect(game.card(game.id("p1", gold))).toMatchObject({ zone: "board", ready: false });
  });
  it("Pickpocket produces no Gold if the targeted Gold is sacrificed in response", () => {
    const game = setup({ hand: [card(74)] }, { board: [{ cardId: gold }] });
    playUnit(game, 74);
    const target = game.id("p2", gold);
    game.playerOne.chooseTargets([[target]]);
    game.pass();
    game.playerTwo.activate(target, 0, { costs: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold)).toEqual([]);
    expect(game.card(target).zone).toBe("removed");
  });
});
describe("Spiritforged targeted removal", () => {
  it("Beast Below chooses another friendly unit and an enemy, returning both to their owners", () => {
    const game = setup(
      { hand: [card(132)], board: [{ cardId: small, owner: "p2" }] },
      { board: [{ cardId: unit }] },
    );
    const id = playUnit(game, 132),
      a = game.id("p1", small),
      b = game.id("p2", unit);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id], [b]] });
    choose(game, [[a], [b]]);
    expect(game.card(a)).toMatchObject({ owner: "p2", controller: "p2", zone: "hand" });
    expect(game.card(b).zone).toBe("hand");
    expect(game.card(id).zone).toBe("board");
  });
  it("Beast Below still returns its enemy target if the friendly one leaves in response", () => {
    const game = setup(
      { hand: [card(132), "ogn-104-298"], board: [{ cardId: small }] },
      { board: [{ cardId: unit }] },
    );
    playUnit(game, 132);
    const a = game.id("p1", small),
      b = game.id("p2", unit);
    game.playerOne.chooseTargets([[a], [b]]);
    cast(game, "ogn-104-298", [[a]]);
    expect(game.card(b).zone).toBe("hand");
  });
  it("Windsinger chooses any other battlefield unit of Might 3 or less", () => {
    const game = setup(
      { hand: [card(138)], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: small }, { cardId: unit, location: "battlefield:1" }] },
    );
    const id = playUnit(game, 138),
      target = game.id("p1", small);
    for (const target of [id, game.id("p2", small), game.id("p2", unit)])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    choose(game, [[target]]);
    expect(game.card(target).zone).toBe("hand");
  });
  it("Windsinger rechecks Might after a response and preserves JSON continuation", () => {
    const game = setup(
      { hand: [card(138)] },
      { hand: ["ogn-058-298"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    playUnit(game, 138);
    const target = game.id("p2", small);
    game.playerOne.chooseTargets([[target]]);
    start(game, "ogn-058-298", [[target]], "p2");
    const state = game.state,
      action = { type: "pass" as const };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), state.priority, action);
    game.pass();
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("board");
  });
  it("Windsinger's Hidden play effect is restricted to that battlefield", () => {
    const game = setup(
      { hand: [card(138)], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-271-298" }, { cardId: small, location: "battlefield:1" }] },
    );
    const id = game.id("p1", card(138));
    game.playerOne.power(runes.chaos);
    game.playerOne.hide(id, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p2", "ogn-271-298");
    game.playerTwo.move([target], "battlefield:0");
    game.pass();
    game.playerOne.play(id);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", small)]] });
    choose(game, [[target]]);
    expect(game.card(target).zone).toBe("removed");
  });
  it("Sandshifter kills an enemy at base, but cannot choose a friendly or larger unit", () => {
    const game = setup(
      { hand: [card(158)], board: [{ cardId: small }] },
      { board: [{ cardId: small }, { cardId: unit }] },
    );
    playUnit(game, 158);
    for (const target of [game.id("p1", small), game.id("p2", unit)])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    const target = game.id("p2", small);
    choose(game, [[target]]);
    expect(game.card(target).zone).toBe("trash");
  });
  it("Sandshifter remains playable when there is no legal play-effect target", () => {
    const game = setup({ hand: [card(158)] }, { board: [{ cardId: big }] });
    const id = playUnit(game, 158);
    expect(game.card(id).zone).toBe("board");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
});
