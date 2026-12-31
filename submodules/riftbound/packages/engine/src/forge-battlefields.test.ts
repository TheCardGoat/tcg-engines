import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const fluft = "sfd-208-221",
  ornn = "sfd-213-221",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  blade = "sfd-095-221",
  legend = "ogn-247-298";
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
function setup(
  field: string,
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  second = "ogn-278-298",
) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, second],
  );
}

function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  game.asPlayer(player).move([id], "battlefield:0");
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function grants(game: RiftboundTestEngine, player: PlayerId = "p1") {
  const id = game.id(player, legend, "legend");
  return activatedAbilities(game.state, game.card(id)).filter((option) =>
    String(option.id).startsWith("battlefield:"),
  );
}
function forgeAction(
  game: RiftboundTestEngine,
  gear = game.id("p1", blade),
  host = game.id("p1", unit, "board"),
) {
  const ability = grants(game)[0]?.id;
  if (ability === undefined) throw new Error("Missing Forge grant");
  return {
    type: "activate" as const,
    card: game.id("p1", legend, "legend"),
    ability,
    targets: [[gear], [host]],
  };
}
describe("Forge of the Fluft grants a normal exhaust ability to controlled legends", () => {
  it("attaches without an Equip payment and preserves the legend's native ability", () => {
    const game = setup(fluft, {
      legend,
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: blade }],
    });
    const action = forgeAction(game);
    expect(activatedAbilities(game.state, game.card(action.card)).some((a) => a.id === 0)).toBe(
      true,
    );
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.card(action.card).ready).toBe(false);
    expect(game.card(action.targets[0][0]).attachedTo).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(action.targets[0][0]).attachedTo?.id).toBe(action.targets[1][0]);
    expect(game.playerOne.state.power).toEqual({});
    expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
    game.playerOne.expectFailure(action);
  });
  it.each([undefined, "p2"] as const)(
    "does not grant to the battlefield owner without control (%s)",
    (controller) => {
      const game = setup(
        fluft,
        { legend, board: [{ cardId: unit }, { cardId: blade }] },
        controller ? { legend, board: [{ cardId: unit, location: "battlefield:0" }] } : { legend },
      );
      expect(grants(game)).toEqual([]);
      expect(grants(game, "p2")).toHaveLength(controller ? 1 : 0);
    },
  );
  it("adds and removes the grant as battlefield control changes", () => {
    const game = setup(
      fluft,
      { legend, hand: ["ogn-146-298"], board: [{ cardId: unit }, { cardId: blade }] },
      { legend, board: [{ cardId: big }] },
    );
    const holder = game.id("p1", unit, "board");
    expect(grants(game)).toEqual([]);
    conquer(game, holder);
    const old = forgeAction(game);
    expect(grants(game)).toHaveLength(1);
    cast(game, "ogn-146-298", [[holder]]);
    game.playerOne.move([holder], "p1:base");
    expect(grants(game)).toEqual([]);
    game.playerOne.expectFailure(old);
    nextTurn(game);
    conquer(game, game.id("p2", big, "board"), "p2");
    expect(grants(game, "p2")).toHaveLength(1);
    expect(grants(game)).toEqual([]);
  });
  it("rejects enemy gear, non-Equipment gear, and enemy units without exhausting the legend", () => {
    const game = setup(
      fluft,
      {
        legend,
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: blade },
          { cardId: "sfd-t03" },
        ],
      },
      { board: [{ cardId: blade }, { cardId: unit }] },
    );
    const action = forgeAction(game),
      before = game.state;
    for (const targets of [
      [[game.id("p2", blade)], [game.id("p1", unit, "board")]],
      [[game.id("p1", "sfd-t03")], [game.id("p1", unit, "board")]],
      [[game.id("p1", blade)], [game.id("p2", unit, "board")]],
    ])
      game.playerOne.expectFailure({ ...action, targets });
    expect(game.state).toEqual(before);
  });
  it("reattaches already attached Equipment to another friendly unit", () => {
    const game = setup(fluft, {
      legend,
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }, { cardId: blade }],
    });
    const gear = game.id("p1", blade),
      first = game.id("p1", unit, "board"),
      second = game.id("p1", big);
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[first]] });
    game.settle({ triggerOrder: "listed" });
    game.act("p1", forgeAction(game, gear, second));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(second);
  });
  it("ignores a unit that leaves before resolution but retains the exhaustion cost", () => {
    const game = setup(fluft, {
      legend,
      hand: ["ogn-104-298"],
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }, { cardId: blade }],
    });
    const gear = game.id("p1", blade),
      host = game.id("p1", big),
      action = forgeAction(game, gear, host);
    game.act("p1", action);
    cast(game, "ogn-104-298", [[host]]);
    expect(game.card(host).zone).toBe("hand");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(action.card).ready).toBe(false);
  });
  it("is unavailable as a Reaction during a showdown", () => {
    const game = setup(
      fluft,
      { legend, board: [{ cardId: unit, location: "battlefield:0" }, { cardId: blade }] },
      { board: [{ cardId: big }] },
    );
    const action = forgeAction(game);
    nextTurn(game);
    game.playerTwo.move([game.id("p2", big, "board")], "battlefield:0");
    game.pass();
    expect(game.state.priority).toBe("p1");
    game.playerOne.expectFailure(action);
  });
  it("makes the granted exhaust ability available to Heimerdinger", () => {
    const game = setup(fluft, {
      legend,
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: blade },
        { cardId: "ogn-111-298" },
      ],
    });
    const heimer = game.id("p1", "ogn-111-298"),
      grant = activatedAbilities(game.state, game.card(heimer)).find((a) =>
        String(a.id).includes("battlefield:"),
      );
    expect(grant).toBeDefined();
    game.playerOne.activate(heimer, grant!.id, {
      targets: [[game.id("p1", blade)], [game.id("p1", unit, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(heimer).ready).toBe(false);
    expect(game.card(game.id("p1", legend, "legend")).ready).toBe(true);
  });
  it("keeps each controlled battlefield's grant distinct", () => {
    const game = setup(
      fluft,
      {
        legend,
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
          { cardId: blade },
        ],
      },
      {},
      fluft,
    );
    expect(grants(game)).toHaveLength(2);
    expect(new Set(grants(game).map((a) => a.id)).size).toBe(2);
  });
  it("projects granted abilities and can resume an activation from JSON", () => {
    const game = setup(fluft, {
      legend,
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: blade }],
    });
    const action = forgeAction(game),
      state = game.state;
    expect(projectGame(state).cards.find((c) => c.id === action.card)?.activatedAbilities).toEqual(
      activatedAbilities(state, state.cards[action.card]),
    );
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(action.targets[0][0]).attachedTo).toBeDefined();
  });
});

describe("Ornn's Forge discounts the first non-token gear play of the turn", () => {
  it("reduces only the first gear, with failed plays preserving eligibility", () => {
    const game = setup(ornn, {
      hand: [blade, blade],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", blade, "hand");
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.energy(1);
    game.playerOne.play(id);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn).toBe(1);
    const second = game.id("p1", blade, "hand");
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: second });
    game.playerOne.energy(1);
    game.playerOne.play(second);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn).toBe(2);
  });
  it.each([undefined, "p2"] as const)(
    "requires current control, not ownership (%s)",
    (controller) => {
      const game = setup(
        ornn,
        { hand: [blade] },
        controller ? { board: [{ cardId: unit, location: "battlefield:0" }] } : {},
      );
      game.playerOne.energy(1);
      const id = game.id("p1", blade, "hand");
      game.playerOne.expectFailure({ type: "play", card: id });
      game.playerOne.energy(1);
      game.playerOne.play(id);
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("does not discount Power or waive required Power on Quick-Draw gear", () => {
    const game = setup(ornn, {
      hand: ["sfd-022-221"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", "sfd-022-221", "hand");
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.power(runes.fury);
    game.playerOne.play(id);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury ?? 0).toBe(0);
  });
  it("records a free printed-zero gear as the first play", () => {
    const game = setup(ornn, {
      hand: ["ogn-040-298", blade],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    game.playerOne.power(runes.fury);
    game.playerOne.play(game.id("p1", "ogn-040-298", "hand"));
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", blade, "hand") });
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn).toBe(1);
  });
  it("can reduce a one-Energy gear to zero", () => {
    const game = setup(ornn, {
      hand: ["sfd-063-221"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    game.playerOne.play(game.id("p1", "sfd-063-221", "hand"));
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not count Gold tokens or a unit play", () => {
    const game = setup(ornn, {
      hand: ["sfd-174-221", blade],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    cast(game, "sfd-174-221");
    expect(
      Object.values(game.state.cards).filter((c) => c.cardId === "sfd-t03" && c.zone === "board"),
    ).toHaveLength(4);
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn ?? 0).toBe(0);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", blade, "hand"));
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("remembers gear played before control was gained", () => {
    const game = setup(ornn, { hand: [blade, blade], board: [{ cardId: unit }] });
    cast(game, blade);
    conquer(game, game.id("p1", unit, "board"));
    game.playerOne.energy(1);
    const id = game.id("p1", blade, "hand");
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.energy(1);
    game.playerOne.play(id);
  });
  it("does not reset eligibility when a played gear returns to hand", () => {
    const game = setup(ornn, {
      hand: [blade, "sfd-044-221"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", blade, "hand");
    game.playerOne.energy(1);
    game.playerOne.play(id);
    game.playerOne.energy(3);
    game.playerOne.play(game.id("p1", "sfd-044-221", "hand"), { costs: [[id]] });
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.energy(1);
    game.playerOne.play(id);
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn).toBe(2);
  });
  it("stacks two controlled copies, with a zero floor", () => {
    const game = setup(
      ornn,
      {
        hand: [blade],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
        ],
      },
      {},
      ornn,
    );
    game.playerOne.play(game.id("p1", blade, "hand"));
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("hiding is not a play, but a free face-up Hidden gear consumes the discount", () => {
    const game = setup(ornn, {
      hand: ["ogn-077-298", blade],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const hidden = game.id("p1", "ogn-077-298", "hand");
    game.playerOne.power(runes.calm);
    game.playerOne.hide(hidden, "battlefield:0");
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn ?? 0).toBe(0);
    nextTurn(game);
    nextTurn(game);
    game.playerOne.play(hidden);
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn).toBe(1);
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", blade, "hand") });
  });
  it("resets the public history for both players each turn and preserves it through JSON", () => {
    const game = setup(ornn, {
      hand: [blade, blade],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", blade, "hand"));
    expect(projectGame(game.state).players.p1.nonTokenGearPlayedThisTurn).toBe(1);
    const state = game.state,
      action = { type: "endTurn" as const },
      replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.playerOne.state.nonTokenGearPlayedThisTurn).toBe(0);
    nextTurn(game);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", blade, "hand"));
  });
});
