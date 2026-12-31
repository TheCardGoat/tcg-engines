import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  activatedAbilities,
  suggestedActions,
  projectGame,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const irelia = "sfd-057-221",
  jae = "sfd-142-221",
  wheel = "sfd-144-221",
  dancer = "sfd-195-221",
  explorer = "sfd-199-221";
const unit = "ogn-219-298",
  mech = "ogn-088-298",
  heart = "sfd-052-221",
  stun = "ogn-050-298",
  touch = "sfd-066-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-295-298"],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function strength(game: RiftboundTestEngine, id = game.id("p1", irelia, "board")) {
  return game.might(id);
}
function count(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.asPlayer(player).state.enemyTargetsThisTurn ?? 0;
}
function drawCount(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events.filter((e) => e.type === "draw" && e.player === player).length;
}

describe("Irelia and Jae targeting triggers", () => {
  it("Irelia's own-spell trigger resolves above that spell", () => {
    const game = setup({ hand: ["ogn-095-298"], board: [{ cardId: irelia }] });
    const target = game.id("p1", irelia);
    cast(game, "ogn-095-298", [[target]]);
    expect(game.state.chain.map((i) => i.source.cardId)).toEqual(["ogn-095-298", irelia]);
    expect(strength(game)).toBe(4);
    game.pass();
    game.pass();
    expect(strength(game)).toBe(5);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(4);
    expect(drawCount(game)).toBe(1);
  });
  it.each([true, false])(
    "Irelia triggers for choosing and for an actual ready (initially exhausted=%s)",
    (exhausted) => {
      const game = setup({ hand: ["ogn-146-298"], board: [{ cardId: irelia, ready: !exhausted }] });
      cast(game, "ogn-146-298", [[game.id("p1", irelia)]]);
      game.settle({ triggerOrder: "listed" });
      expect(strength(game)).toBe(exhausted ? 6 : 5);
      expect(game.card(game.id("p1", irelia)).ready).toBe(true);
    },
  );
  it("an opponent choosing or readying Irelia does not trigger her, and Deflect remains payable", () => {
    const game = setup({ board: [{ cardId: irelia, ready: false }] }, { hand: ["ogn-146-298"] });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    fund(game, "ogn-146-298", "p2");
    const action = {
      type: "play" as const,
      card: game.id("p2", "ogn-146-298", "hand"),
      targets: [[game.id("p1", irelia)]],
    };
    game.playerTwo.expectFailure(action);
    game.playerTwo.power(runes.calm);
    game.act("p2", action);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(4);
  });
  it("Irelia counts repeated choices separately even when both choose the same unit", () => {
    const game = setup({ hand: [touch], board: [{ cardId: irelia }] });
    game.playerOne.energy(4);
    const target = game.id("p1", irelia);
    game.playerOne.play(game.id("p1", touch, "hand"), {
      repeat: [0],
      targets: [[target], [target]],
    });
    expect(game.state.prompt?.type).toBe("orderTriggers");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(2);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === target),
    ).toHaveLength(2);
  });
  it("an activated gear ability and a unit play trigger both choose Irelia", () => {
    const game = setup({ hand: ["sfd-101-221"], board: [{ cardId: irelia }, { cardId: heart }] });
    const target = game.id("p1", irelia);
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(8);
    cast(game, "sfd-101-221");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(10);
  });
  it("automatic recipients and selecting a buff cost are not targeting events", () => {
    const game = setup({
      hand: ["ogn-133-298", "ogn-146-298"],
      board: [
        { cardId: irelia, location: "battlefield:0", buff: 1 },
        { cardId: unit, ready: false },
      ],
    });
    cast(game, "ogn-133-298");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(5);
    const target = game.id("p1", irelia),
      other = game.id("p1", unit, "board");
    game.playerOne.play(game.id("p1", "ogn-146-298", "hand"), {
      targets: [[other]],
      costs: [[target]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(4);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === target),
    ).toHaveLength(0);
  });
  it("clears Irelia's turn bonus and triggers again when her controller readies her next turn", () => {
    const game = setup({ hand: [stun], board: [{ cardId: irelia, ready: false }] });
    cast(game, stun, [[game.id("p1", irelia)]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(5);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(4);
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(strength(game)).toBe(5);
    expect(game.card(game.id("p1", irelia)).ready).toBe(true);
  });
  it("Jae draws from each own spell choice before resolution and keeps the draw if countered", () => {
    const game = setup({ hand: [stun], board: [{ cardId: jae }] }, { hand: ["ogn-064-298"] });
    const target = game.id("p1", jae);
    cast(game, stun, [[target]]);
    expect(game.state.chain.map((i) => i.source.cardId)).toEqual([stun, jae]);
    const spell = game.id("p1", stun, "chain");
    cast(game, "ogn-064-298", [[spell]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(1);
    expect(game.card(target).stunned).toBe(false);
  });
  it("Jae ignores friendly abilities and enemy spells", () => {
    const game = setup({ board: [{ cardId: jae }, { cardId: heart }] }, { hand: ["ogn-095-298"] });
    const target = game.id("p1", jae);
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(0);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, "ogn-095-298", [[target]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(0);
  });
  it("Jae's trigger is retained if he leaves after being chosen", () => {
    const game = setup({ hand: [stun, "ogn-104-298"], board: [{ cardId: jae }] });
    const target = game.id("p1", jae);
    cast(game, stun, [[target]]);
    cast(game, "ogn-104-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(2);
    expect(game.card(target).zone).toBe("hand");
  });
  it.each([false, true])(
    "remaking a stolen spell's choices emits a new own-spell choice; keeping them does not (remake=%s)",
    (remake) => {
      const game = setup({ hand: [stun] }, { hand: ["ogn-080-298"], board: [{ cardId: jae }] });
      const target = game.id("p2", jae);
      cast(game, stun, [[target]]);
      const original = game.id("p1", stun, "chain");
      cast(game, "ogn-080-298", [[original]], "p2");
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt?.type).toBe("spellChoices");
      if (remake) game.playerTwo.remakeChoices([[target]]);
      else game.playerTwo.keepChoices();
      game.settle({ triggerOrder: "listed" });
      expect(drawCount(game, "p2")).toBe(remake ? 1 : 0);
      expect(game.card(target).stunned).toBe(true);
    },
  );
  it("failed finalization rolls back targeting triggers, history, and events", () => {
    const game = setup({ hand: [stun], board: [{ cardId: jae }] });
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", stun, "hand"),
      targets: [[game.id("p1", jae)]],
    });
    expect(game.state).toEqual(before);
  });
});
describe("Spirit Wheel and Blade Dancer", () => {
  it.each([true, false])("Spirit Wheel pays or declines its optional cost (pay=%s)", (payCost) => {
    const game = setup({ hand: [stun], board: [{ cardId: wheel }, { cardId: unit }] });
    cast(game, stun, [[game.id("p1", unit, "board")]]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    if (payCost) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
      game.playerOne.energy(1);
    }
    game.playerOne.chooseTargets([], { payCost });
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(payCost ? 1 : 0);
    expect(game.card(game.id("p1", wheel)).ready).toBe(!payCost);
  });
  it("a two-unit choice makes two Wheel triggers, but one exhaust cannot pay for both", () => {
    const game = setup({
      hand: ["sfd-101-221"],
      board: [{ cardId: wheel }, { cardId: unit }, { cardId: mech }],
    });
    cast(game, "sfd-101-221");
    game.playerOne.chooseTargets([[game.id("p1", unit, "board"), game.id("p1", mech)]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(2);
    game.playerOne.chooseTargets([], { payCost: true });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(1);
    expect(game.playerOne.state.energy).toBe(1);
  });
  it("Wheel ignores an opponent's choice and your choice of enemy units", () => {
    const game = setup(
      {
        hand: [stun],
        board: [{ cardId: wheel }, { cardId: "sfd-095-221" }, { cardId: unit }],
      },
      { hand: [stun], board: [{ cardId: mech }] },
    );
    cast(game, stun, [[game.id("p2", mech)]]);
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(0);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, stun, [[game.id("p1", unit, "board")]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(0);
  });
  it("Blade Dancer readies the triggering unit without targeting it again", () => {
    const game = setup({ legend: dancer, hand: [stun], board: [{ cardId: irelia, ready: false }] });
    const target = game.id("p1", irelia);
    cast(game, stun, [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.power(runes.chaos);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ ready: true, stunned: true });
    expect(strength(game)).toBe(6);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === target),
    ).toHaveLength(1);
    expect(game.card(game.id("p1", dancer)).ready).toBe(false);
  });
  it("Blade Dancer can pay its conquer trigger to ready the legend", () => {
    const game = setup({ legend: dancer, hand: [stun], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, stun, [[target]]);
    game.playerOne.power(runes.body);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([target], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.energy(1);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", dancer)).ready).toBe(true);
  });
  it("Blade Dancer cannot ready a subject that has left the board", () => {
    const game = setup({
      legend: dancer,
      hand: [stun, "ogn-104-298"],
      board: [{ cardId: unit, ready: false }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, stun, [[target]]);
    game.playerOne.power(runes.body);
    game.playerOne.chooseTargets([], { payCost: true });
    cast(game, "ogn-104-298", [[target]]); // This second choice has its own optional trigger; decline it.
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "readied" && e.card === target)).toHaveLength(
      0,
    );
  });
});
describe("Prodigal Explorer target history", () => {
  it("two targets of one spell unlock the legend before that spell resolves", () => {
    const game = setup(
      { legend: explorer, hand: ["ogn-029-298"] },
      { board: [{ cardId: mech }, { cardId: mech }] },
    );
    const enemies = game.ids("p2", mech),
      legend = game.id("p1", explorer);
    game.playerOne.expectFailure({ type: "activate", card: legend, ability: 0 });
    cast(
      game,
      "ogn-029-298",
      enemies.map((id) => [id]),
    );
    expect(count(game)).toBe(2);
    expect(projectGame(game.state, "p2").players.p1.enemyTargetsThisTurn).toBe(2);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "activate", card: legend, ability: 0 }),
    );
    game.playerOne.activate(legend, 0);
    expect(drawCount(game)).toBe(0);
    game.pass();
    game.pass();
    expect(drawCount(game)).toBe(1);
    expect(enemies.map((id) => game.card(id).damage)).toEqual([0, 0]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "activate", card: legend, ability: 0 });
  });
  it("Repeat choosing the same enemy twice also unlocks Explorer", () => {
    const game = setup({ legend: explorer, hand: [touch] }, { board: [{ cardId: mech }] });
    const target = game.id("p2", mech);
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", touch, "hand"), {
      repeat: [0],
      targets: [[target], [target]],
    });
    expect(count(game)).toBe(2);
  });
  it("gear abilities do not count, but the same text borrowed by a unit does", () => {
    const game = setup(
      {
        legend: explorer,
        board: [{ cardId: heart }, { cardId: "ogn-111-298" }, { cardId: "ogn-111-298" }],
      },
      { board: [{ cardId: mech }] },
    );
    const target = game.id("p2", mech),
      gear = game.id("p1", heart);
    game.playerOne.activate(gear, 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(count(game)).toBe(0);
    for (const card of game.ids("p1", "ogn-111-298")) {
      const option = activatedAbilities(game.state, game.card(card)).find((a) =>
        String(a.id).includes(gear),
      );
      if (!option) throw new Error("Missing borrowed ability");
      game.playerOne.activate(card, option.id, { targets: [[target]] });
      game.settle({ triggerOrder: "listed" });
    }
    expect(count(game)).toBe(2);
  });
  it("an equipment trigger appended to a unit counts as a unit ability", () => {
    const game = setup(
      { legend: explorer, board: [{ cardId: "sfd-016-221" }, { cardId: unit }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    game.playerOne.power(runes.fury);
    game.playerOne.activate(game.id("p1", "sfd-016-221"), 0, {
      targets: [[game.id("p1", unit, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[game.id("p2", mech)]]);
    expect(count(game)).toBe(1);
  });
  it("enemy gear targeted by spells counts just like enemy units", () => {
    const game = setup(
      { legend: explorer, hand: ["ogn-224-298", "ogn-224-298"] },
      { board: [{ cardId: "sfd-095-221" }, { cardId: "sfd-161-221" }] },
    );
    for (const id of ["sfd-095-221", "sfd-161-221"]) {
      cast(game, "ogn-224-298", [[game.id("p2", id)]]);
      game.settle({ triggerOrder: "listed" });
    }
    expect(count(game)).toBe(2);
  });
  it("an unaffordable unit ability's Deflect payment leaves no target history", () => {
    const game = setup(
      { legend: explorer, board: [{ cardId: heart }, { cardId: "ogn-111-298" }] },
      { board: [{ cardId: "ogn-013-298" }] },
    );
    const card = game.id("p1", "ogn-111-298"),
      gear = game.id("p1", heart),
      target = game.id("p2", "ogn-013-298");
    const option = activatedAbilities(game.state, game.card(card)).find((o) =>
      String(o.id).includes(gear),
    );
    if (!option) throw new Error("Missing borrowed ability");
    const action = { type: "activate" as const, card, ability: option.id, targets: [[target]] },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    expect(count(game)).toBe(0);
    game.playerOne.power(runes.mind);
    game.act("p1", action);
    expect(count(game)).toBe(1);
  });
  it("declining an unaffordable triggered ability does not choose its proposed target", () => {
    const game = setup(
      { legend: explorer, board: [{ cardId: "sfd-016-221" }, { cardId: unit }] },
      { board: [{ cardId: "ogn-013-298", location: "battlefield:0" }] },
    );
    game.playerOne.power(runes.fury);
    game.playerOne.activate(game.id("p1", "sfd-016-221"), 0, {
      targets: [[game.id("p1", unit, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    const targets = [[game.id("p2", "ogn-013-298")]],
      before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets(targets, { payCost: false });
    expect(count(game)).toBe(0);
  });
  it("does not count automatic area damage or friendly targets", () => {
    const game = setup(
      { legend: explorer, hand: ["ogn-133-298", stun], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: mech, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:1" },
        ],
      },
    );
    cast(game, "ogn-133-298");
    game.settle({ triggerOrder: "listed" });
    cast(game, stun, [[game.id("p1", unit, "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(count(game)).toBe(0);
  });
  it("clears history for both players when a new turn begins", () => {
    const game = setup(
      { legend: explorer, hand: ["ogn-029-298"] },
      { board: [{ cardId: mech }, { cardId: mech }] },
    );
    cast(
      game,
      "ogn-029-298",
      game.ids("p2", mech).map((id) => [id]),
    );
    game.settle({ triggerOrder: "listed" });
    expect(count(game)).toBe(2);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(count(game)).toBe(0);
    expect(count(game, "p2")).toBe(0);
  });
  it("retains targeting triggers and history through JSON continuation", () => {
    const game = setup({ hand: [stun], board: [{ cardId: jae }] });
    cast(game, stun, [[game.id("p1", jae)]]);
    const saved = JSON.parse(JSON.stringify(game.state)),
      action = { type: "pass" as const };
    const result = applyAction(saved, game.state.priority, action);
    game.pass();
    expect(result.ok && result.state).toEqual(game.state);
    game.settle({ triggerOrder: "listed" });
    expect(drawCount(game)).toBe(1);
  });
});
