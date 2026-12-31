import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
const unit = "ogn-219-298",
  legend = "ogn-247-298",
  recruit = "ogn-271-298";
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
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-280-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(game: RiftboundTestEngine, id: string, targets: string[][] = []) {
  fund(game, id);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function accept(game: RiftboundTestEngine) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets([], { payCost: true });
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine) {
  game.playerOne.move([game.id("p1", unit)], "battlefield:0");
  game.pass();
  game.pass();
}
describe("Spiritforged legend interactions", () => {
  it.each(["p1", "p2"] as const)("Royal Entourage targets and exhausts %s's legend", (player) => {
    const game = setup({ hand: [card(39)], legend }, { legend });
    play(game, card(39));
    const target = game.id(player, legend, "legend");
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p1", card(39))]] });
    game.playerOne.chooseTargets([[target]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(target).ready).toBe(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).ready).toBe(false);
  });
  it("chooses ready or exhaust on resolution after the legend reacts", () => {
    const game = setup({ hand: [card(39)], legend }, { legend });
    play(game, card(39));
    const target = game.id("p2", legend, "legend");
    game.playerOne.chooseTargets([[target]]);
    game.pass();
    game.playerTwo.activate(target, 0);
    expect(game.card(target).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).ready).toBe(true);
  });
  it("does not target a legend in a different zone and drops an unfulfillable play trigger", () => {
    const game = setup({ hand: [card(39)], trash: [legend] });
    play(game, card(39));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("suggests legend targets and preserves the resolution choice across JSON", () => {
    const game = setup({ hand: [card(39)], legend });
    play(game, card(39));
    const target = game.id("p1", legend, "legend");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [[target]] }),
    );
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    const state = game.state,
      action = { type: "chooseOption" as const, option: 1 };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("Hall of Legends selects its controller's legend during resolution without targeting", () => {
    const game = setup({ legend, board: [{ cardId: unit }] }, { legend }, card(210));
    const id = game.id("p1", legend, "legend");
    game.playerOne.activate(id, 0);
    game.playerOne.energy(1);
    conquer(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]], payCost: true });
    accept(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", options: [id] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [game.id("p2", legend, "legend")] });
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Hall of Legends can be declined and only triggers on conquer", () => {
    const game = setup({ legend, board: [{ cardId: unit }] }, {}, card(210));
    conquer(game);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
});
describe("Spiritforged activated gear", () => {
  it("Poro Snax draws on play, then pays Energy, Calm, exhaustion and sacrifice to draw again", () => {
    const game = setup({ hand: [card(46)] });
    play(game, card(46));
    expect(game.playerOne.state.hand).toHaveLength(1);
    const id = game.id("p1", card(46)),
      action = { type: "activate" as const, card: id, ability: 0, costs: [[id]] };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.calm);
    game.act("p1", action);
    expect(game.card(id).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it.each([46, 52, 168])("gear %i uses normal timing and cannot react on a closed chain", (n) => {
    const game = setup({ hand: ["ogn-058-298"], board: [{ cardId: card(n) }, { cardId: unit }] });
    const id = game.id("p1", card(n)),
      target = game.id("p1", unit);
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    fund(game, "ogn-058-298");
    game.playerOne.play(game.id("p1", "ogn-058-298"), { targets: [[target]] });
    const before = game.state;
    game.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 0,
      targets: n === 52 ? [[target]] : [],
      costs: n === 46 ? [[id]] : [],
    });
    expect(game.state).toEqual(before);
  });
  it("countering Heart of Dark Ice's ability does not refund its exhaustion", () => {
    const game = setup(
      { board: [{ cardId: card(52) }] },
      { hand: [card(45)], board: [{ cardId: unit }] },
    );
    const id = game.id("p1", card(52)),
      target = game.id("p2", unit);
    game.playerOne.activate(id, 0, { targets: [[target]] });
    const ability = game.state.chain[0].id;
    game.pass();
    fund(game, card(45), "p2");
    game.playerTwo.play(game.id("p2", card(45)), { targets: [[ability]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(false);
    expect(game.might(target)).toBe(4);
  });
  it("Poro Snax cannot pay its exhaust cost while exhausted", () => {
    const game = setup({ board: [{ cardId: card(46), ready: false }] });
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    const id = game.id("p1", card(46)),
      before = game.state;
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, costs: [[id]] });
    expect(game.state).toEqual(before);
  });
  it.each(["p1", "p2"] as const)(
    "Heart of Dark Ice grants temporary Might to a %s unit",
    (player) => {
      const game = setup(
        { board: [{ cardId: card(52) }, { cardId: unit }] },
        { board: [{ cardId: unit }] },
      );
      const id = game.id("p1", card(52)),
        target = game.id(player, unit);
      game.playerOne.activate(id, 0, { targets: [[target]] });
      expect(game.card(id).ready).toBe(false);
      expect(game.might(target)).toBe(4);
      game.settle({ triggerOrder: "listed" });
      expect(game.might(target)).toBe(7);
      game.playerOne.endTurn();
      expect(game.might(target)).toBe(4);
    },
  );
  it("Heart of Dark Ice cannot modify a target that leaves in response", () => {
    const game = setup({ hand: ["ogn-104-298"], board: [{ cardId: card(52) }, { cardId: unit }] });
    const target = game.id("p1", unit);
    game.playerOne.activate(game.id("p1", card(52)), 0, { targets: [[target]] });
    play(game, "ogn-104-298", [[target]]);
    expect(game.card(target).zone).toBe("hand");
    expect(game.card(target).modifiers).toEqual([]);
  });
  it("Vanguard Armory plays three exhausted Recruits at separately chosen friendly locations", () => {
    const game = setup({
      board: [
        { cardId: card(168) },
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const id = game.id("p1", card(168));
    game.playerOne.activate(id, 0);
    expect(game.card(id).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const) {
      expect(game.state.prompt?.type).toBe("token");
      game.playerOne.chooseLocation(location);
    }
    game.settle({ triggerOrder: "listed" });
    const tokens = game.ids("p1", recruit).map((id) => game.card(id));
    expect(tokens.map((c) => c.location)).toEqual(["p1:base", "battlefield:0", "battlefield:1"]);
    expect(tokens.every((c) => !c.ready)).toBe(true);
  });
  it("Vanguard Armory rejects enemy battlefields without losing a token choice", () => {
    const game = setup(
      { board: [{ cardId: card(168) }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.activate(game.id("p1", card(168)), 0);
    game.settle({ triggerOrder: "listed" });
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    expect(game.state).toEqual(before);
    for (let i = 0; i < 3; i++) game.playerOne.chooseLocation("p1:base");
    expect(game.ids("p1", recruit)).toHaveLength(3);
  });
});
describe("Spiritforged optional play choices and battlefield payments", () => {
  it.each([0, 1])(
    "Buhru Captain accepts its trigger before making choice %i at resolution",
    (option) => {
      const game = setup({ hand: [card(91)] });
      play(game, card(91));
      expect(game.state.prompt?.type).toBe("targets");
      accept(game);
      expect(game.state.prompt?.type).toBe("choice");
      game.playerOne.chooseOption(option);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand).toHaveLength(option === 0 ? 1 : 0);
      expect(game.card(game.id("p1", card(91))).buff).toBe(option === 1 ? 1 : 0);
    },
  );
  it("Buhru Captain may decline the whole trigger", () => {
    const game = setup({ hand: [card(91)] });
    play(game, card(91));
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.card(game.id("p1", card(91))).buff).toBe(0);
  });
  it("Buhru Captain can still draw after its source leaves in response", () => {
    const game = setup({ hand: [card(91), "ogn-104-298"] });
    play(game, card(91));
    game.playerOne.chooseTargets([], { payCost: true });
    const id = game.id("p1", card(91));
    play(game, "ogn-104-298", [[id]]);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
  it("Power Nexus requires four unrestricted Power after holding to score its extra point", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] }, {}, card(214));
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.playerOne.state.points).toBe(1);
    game.playerOne.power(runes.mind, 3);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.playerOne.power(runes.fury);
    accept(game);
    expect(game.playerOne.state.points).toBe(2);
  });
  it("Power Nexus can be declined and does not trigger on conquer", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, card(214));
    conquer(game);
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(2);
  });
  it("Treasure Hoard pays Energy on conquer and plays exhausted Gold at base", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, card(220));
    game.playerOne.energy(1);
    conquer(game);
    accept(game);
    expect(game.card(game.id("p1", "sfd-t03"))).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state.energy).toBe(0);
  });
});
