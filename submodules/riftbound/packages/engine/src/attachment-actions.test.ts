import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, cardId: string, unit: string) {
  const cost = getGameplayCard(cardId).behavior!.activated![0].cost!;
  game.playerOne.energy(cost.energy);
  game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.activate(game.id("p1", cardId), 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function decline(game: RiftboundTestEngine) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([], { payCost: false });
  game.settle({ triggerOrder: "listed" });
}
function shot(
  game: RiftboundTestEngine,
  unit: string,
  gear: string,
  option: number,
  player: PlayerId = "p1",
) {
  play(game, "sfd-011-221", [[unit], [gear]], player);
  expect(game.state.prompt?.type).toBe("choice");
  game.asPlayer(player).chooseOption(option);
  game.settle({ triggerOrder: "listed" });
}

describe("attachment actions and abilities", () => {
  it("Jax's Weaponmaster attachment offers a separate paid draw trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-119a-221"], board: [...runeBoard(10), { cardId: "sfd-095-221" }] } },
      fields,
    );
    play(game, "sfd-119a-221");
    const jax = game.id("p1", "sfd-119a-221"),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.chooseTargets([[gear]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: jax }, ability: { cost: { energy: 1 } } },
    });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [], payCost: true })).toMatchObject(
      { ok: false, state: game.state },
    );
    game.playerOne.energy(1);
    const hand = game.playerOne.state.hand.length;
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.playerOne.state.hand).toHaveLength(hand);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(hand + 1);
    expect(game.card(gear).attachedTo?.id).toBe(jax);
  });

  it("Jax may decline an Equip draw and later accept one from Quick-Draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-022-221"],
          board: [...runeBoard(10), { cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-119-221"),
      hand = game.playerOne.state.hand.length;
    equip(game, "sfd-095-221", jax);
    decline(game);
    expect(game.playerOne.state.hand).toHaveLength(hand);
    play(game, "sfd-022-221");
    game.playerOne.chooseTargets([[jax]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(1);
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(hand);
  });

  it("reattaching the same Equipment and following unit movement do not trigger Jax again", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [...runeBoard(10), { cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-119-221"),
      gear = game.id("p1", "sfd-095-221");
    equip(game, "sfd-095-221", jax);
    decline(game);
    shot(game, jax, gear, 0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "attached")).toHaveLength(1);
    game.playerOne.move([jax], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(gear).location).toBe("battlefield:0");
    expect(game.state.events.filter((e) => e.type === "attached")).toHaveLength(1);
  });

  it("an opponent's Angle Shot attaching your gear to your Jax does not satisfy 'you attach'", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }] },
        p2: { hand: ["sfd-011-221"], board: runeBoard(10) },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-119-221"),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    shot(game, jax, gear, 0, "p2");
    expect(game.card(gear).attachedTo?.id).toBe(jax);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "attached", player: "p2", card: gear, source: jax }),
    );
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });

  it("Jax's paid draw remains independent of Jax after finalization", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(10), { cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-119-221");
    equip(game, "sfd-095-221", jax);
    game.playerOne.energy(1);
    game.playerOne.chooseTargets([]);
    play(game, "ogn-104-298", [[jax]]);
    expect(game.card(jax).zone).toBe("hand");
    expect(game.playerOne.state.hand).toHaveLength(2); // Returned Jax plus the independent draw.
  });

  it("Angle Shot rejects different controllers and non-Equipment, but ownership does not restrict its pair", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298" },
            { cardId: "sfd-095-221", owner: "p2" },
            { cardId: "sfd-t03" },
          ],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    fund(game, "sfd-011-221");
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221"),
      spell = game.id("p1", "sfd-011-221");
    for (const invalid of [game.id("p2", "sfd-161-221"), game.id("p1", "sfd-t03")])
      expect(
        game.attempt("p1", { type: "play", card: spell, targets: [[unit], [invalid]] }),
      ).toMatchObject({ ok: false, state: game.state });
    game.playerOne.play(spell, { targets: [[unit], [gear]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear)).toMatchObject({
      controller: "p1",
      owner: "p2",
      attachedTo: { id: unit },
    });
  });

  it("Angle Shot detaches only from its chosen unit and draws even when that detach does nothing", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221", "sfd-011-221"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "sfd-095-221" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", "sfd-095-221");
    equip(game, "sfd-095-221", unit);
    shot(game, other, gear, 1);
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(game.playerOne.state.hand).toHaveLength(2);
    shot(game, unit, gear, 1);
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.might(unit)).toBe(4);
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it("detaching at a battlefield recalls the gear and removes enough Might for lethal cleanup", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221", "ogn-024-298"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "sfd-095-221", ready: false },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221");
    equip(game, "sfd-095-221", unit);
    play(game, "ogn-024-298", [[unit]]);
    expect(game.card(unit)).toMatchObject({ zone: "board", damage: 4 });
    shot(game, unit, gear, 1);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events.some((e) => e.type === "move" && e.card === gear)).toBe(false);
  });

  it("Angle Shot still draws if a chosen unit leaves in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221", "ogn-104-298"],
          board: [...runeBoard(10), { cardId: "ogn-219-298" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221");
    fund(game, "sfd-011-221");
    game.playerOne.play(game.id("p1", "sfd-011-221"), { targets: [[unit], [gear]] });
    play(game, "ogn-104-298", [[unit]]);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it("Grandmaster pays Energy for detached Equipment, then can transfer attached Equipment with only exhaust", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-245-221",
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "sfd-095-221" },
          ],
        },
      },
      fields,
    );
    const legend = game.id("p1", "sfd-245-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.expectFailure({
      type: "activate",
      card: legend,
      ability: 1,
      targets: [[gear], [unit]],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card: legend,
      ability: 0,
      targets: [[gear], [unit]],
    });
    game.playerOne.energy(1);
    game.playerOne.activate(legend, 0, { targets: [[gear], [unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(legend).ready).toBe(false);
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({
      type: "activate",
      card: legend,
      ability: 0,
      targets: [[gear], [other]],
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "activate",
        card: legend,
        ability: 1,
        targets: [[gear], [other]],
      }),
    );
    game.playerOne.activate(legend, 1, { targets: [[gear], [other]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(gear).attachedTo?.id).toBe(other);
  });

  it("Grandmaster's target must still have the specified attachment state on resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-193-221",
          hand: ["sfd-011-221"],
          board: [
            ...runeBoard(10),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "sfd-095-221" },
          ],
        },
      },
      fields,
    );
    const legend = game.id("p1", "sfd-193-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.energy(1);
    game.playerOne.activate(legend, 0, { targets: [[gear], [unit]] });
    shot(game, other, gear, 0);
    expect(game.card(gear).attachedTo?.id).toBe(other);
    expect(game.card(legend).ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "attached")).toHaveLength(1);
  });

  it("Gearhead doubles only printed Equipment Might Bonuses, not appended Brutalizer text", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-068-221" },
            { cardId: "sfd-161-221" },
            { cardId: "sfd-042-221" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "sfd-068-221"),
      sword = game.id("p1", "sfd-161-221");
    equip(game, "sfd-161-221", unit);
    expect(game.might(unit)).toBe(9);
    equip(game, "sfd-042-221", unit);
    expect(game.might(unit)).toBe(13);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(unit)).toBe(11);
    shot(game, unit, sword, 1);
    expect(game.might(unit)).toBe(5);
  });

  it("Gearhead's Accelerate payment uses Mind and enters ready", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-068-221"], board: runeBoard(10) } },
      fields,
    );
    fund(game, "sfd-068-221");
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    game.playerOne.play(game.id("p1", "sfd-068-221"), { accelerate: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", "sfd-068-221")).ready).toBe(true);
  });

  it("serialized attachment choice creates Jax's trigger exactly once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [...runeBoard(10), { cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "sfd-119-221"),
      gear = game.id("p1", "sfd-095-221");
    play(game, "sfd-011-221", [[unit], [gear]]);
    const action = { type: "chooseOption" as const, option: 0 };
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.state.triggers).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "attached")).toHaveLength(1);
  });
});
