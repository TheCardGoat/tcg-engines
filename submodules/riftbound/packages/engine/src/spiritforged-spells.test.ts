import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, effectiveMight, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const strike = "sfd-107-221",
  grip = "sfd-163-221",
  detonate = "sfd-005-221",
  recall = "sfd-135-221";
const blade = "sfd-095-221",
  unitId = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  if (game.state.chain.length && game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  const cost = getGameplayCard(game.card(gear).cardId).behavior!.activated![0].cost!;
  game.playerOne.energy(cost.energy);
  game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function setup(hand: string[], extra: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        board: [
          ...runeBoard(8),
          { cardId: unitId, location: "battlefield:0" },
          { cardId: small },
          { cardId: blade },
          { cardId: "sfd-161-221" },
          ...extra.map((cardId) => ({ cardId })),
        ],
      },
      p2: {
        hand: ["ogn-104-298"],
        board: [...runeBoard(8), { cardId: big }, { cardId: blade }, { cardId: "sfd-t03" }],
      },
    },
    fields,
  );
}
function startStrike(game: RiftboundTestEngine) {
  const unit = game.id("p1", unitId),
    gear = game.id("p1", blade),
    enemy = game.id("p2", big);
  equip(game, gear, unit);
  fund(game, strike);
  game.playerOne.play(game.id("p1", strike), { targets: [[unit], [enemy], [gear]] });
  return { unit, gear, enemy };
}

describe("Strike Down", () => {
  it("deals damage from the equipped unit using current Might before detaching its chosen Equipment", () => {
    const game = setup([strike]);
    const { unit, gear, enemy } = startStrike(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(6);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: enemy, amount: 6, source: unit }),
    );
    expect(game.card(gear)).toMatchObject({ location: "p1:base", attachedTo: undefined });
    expect(game.might(unit)).toBe(4);
    expect(game.card(unit).location).toBe("battlefield:0");
  });
  it("rejects an unequipped unit or Equipment attached to a different unit atomically", () => {
    const game = setup([strike]),
      unit = game.id("p1", unitId),
      gear = game.id("p1", blade),
      other = game.id("p1", small),
      enemy = game.id("p2", big);
    fund(game, strike);
    const action = {
      type: "play" as const,
      card: game.id("p1", strike),
      targets: [[unit], [enemy], [gear]],
    };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    equip(game, gear, other);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    equip(game, game.id("p1", "sfd-161-221"), unit);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    action.targets[2] = [game.id("p1", "sfd-161-221")];
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
  });
  it("losing the last Equipment in response invalidates the Might reference and prevents damage", () => {
    const game = setup([strike, "sfd-011-221"]),
      { unit, gear, enemy } = startStrike(game);
    cast(game, "sfd-011-221", [[unit], [gear]]);
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(0);
    expect(game.card(gear).attachedTo).toBeUndefined();
  });
  it("a different remaining Equipment keeps the damage valid when the chosen one is detached", () => {
    const game = setup([strike, "sfd-011-221"]),
      unit = game.id("p1", unitId),
      remaining = game.id("p1", "sfd-161-221");
    equip(game, remaining, unit);
    const { gear, enemy } = startStrike(game);
    cast(game, "sfd-011-221", [[unit], [gear]]);
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(7);
    expect(game.card(remaining).attachedTo?.id).toBe(unit);
  });
  it("responding with a Might increase changes the damage and credits a unit kill", () => {
    const game = setup([strike, "sfd-034-221"]),
      { unit, enemy } = startStrike(game);
    cast(game, "sfd-034-221", [[unit]]);
    expect(game.card(enemy).zone).toBe("trash");
    expect(game.state.events).toContainEqual(
      expect.objectContaining({
        type: "killed",
        card: enemy,
        actor: "p1",
        source: unit,
        spell: false,
      }),
    );
  });
  it("still detaches Equipment when only the enemy target leaves in response", () => {
    const game = setup([strike]),
      { gear, enemy } = startStrike(game);
    cast(game, "ogn-104-298", [[enemy]], "p2");
    expect(game.card(enemy).zone).toBe("hand");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(gear).location).toBe("p1:base");
  });
});

describe("Deathgrip", () => {
  it("kills on resolution, transfers pre-death Might including Equipment, and draws independently", () => {
    const game = setup([grip]),
      first = game.id("p1", unitId),
      second = game.id("p1", small);
    equip(game, game.id("p1", blade), first);
    const deck = game.playerOne.state.deck.length;
    fund(game, grip);
    game.playerOne.play(game.id("p1", grip), { targets: [[first], [second]] });
    expect(game.card(first).zone).toBe("board");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.might(second)).toBe(8);
    expect(game.playerOne.state.deck).toHaveLength(deck - 1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(second)).toBe(2);
  });
  it("does not grant Might when Hourglass replaces the kill, but still draws", () => {
    const game = setup([grip], ["ogn-077-298"]),
      first = game.id("p1", unitId),
      second = game.id("p1", small),
      deck = game.playerOne.state.deck.length;
    cast(game, grip, [[first], [second]]);
    expect(game.card(first)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(game.id("p1", "ogn-077-298")).zone).toBe("trash");
    expect(game.might(second)).toBe(2);
    expect(game.playerOne.state.deck).toHaveLength(deck - 1);
  });
  it.each([0, 1])("a returned target (%s) does not prevent the independent draw", (index) => {
    const game = setup([grip, "ogn-104-298"]),
      targets = [game.id("p1", unitId), game.id("p1", small)],
      deck = game.playerOne.state.deck.length;
    fund(game, grip);
    game.playerOne.play(game.id("p1", grip), { targets: targets.map((id) => [id]) });
    cast(game, "ogn-104-298", [[targets[index]]]);
    expect(game.playerOne.state.deck).toHaveLength(deck - 1);
    expect(game.card(targets[0]).zone).toBe(index === 0 ? "hand" : "trash");
    if (index === 0) expect(game.might(targets[1])).toBe(2);
  });
  it("cannot choose the same friendly unit for both instructions", () => {
    const game = setup([grip]),
      unit = game.id("p1", unitId);
    fund(game, grip);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", grip), targets: [[unit], [unit]] }),
    ).toMatchObject({ ok: false, state: game.state });
  });
  it("Repeat does not reuse a previous execution's killed Might when its victim is gone", () => {
    const game = setup([grip], ["sfd-078-221"]),
      first = game.id("p1", unitId),
      second = game.id("p1", small);
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    const deck = game.playerOne.state.deck.length;
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", grip), {
      repeat: [0],
      targets: [[first], [second], [first], [second]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(second)).toBe(6);
    expect(game.playerOne.state.deck).toHaveLength(deck - 2);
  });
});

describe("Detonate and Factory Recall", () => {
  it.each(["p1", "p2"] as const)(
    "Detonate makes the destroyed gear's controller %s draw two",
    (player) => {
      const game = setup([detonate]),
        gear = game.id(player, blade),
        ownDeck = game.playerOne.state.deck.length,
        otherDeck = game.playerTwo.state.deck.length;
      cast(game, detonate, [[gear]]);
      expect(game.card(gear).zone).toBe("trash");
      expect(game.playerOne.state.deck).toHaveLength(ownDeck - (player === "p1" ? 2 : 0));
      expect(game.playerTwo.state.deck).toHaveLength(otherDeck - (player === "p2" ? 2 : 0));
    },
  );
  it("Detonate snapshots controller rather than owner before a stolen gear goes to trash", () => {
    const game = new RiftboundTestEngine(
        { p1: { hand: [detonate], board: [...runeBoard(8), { cardId: blade, owner: "p2" }] } },
        fields,
      ),
      gear = game.id("p1", blade),
      deck = game.playerOne.state.deck.length;
    cast(game, detonate, [[gear]]);
    expect(game.playerTwo.state.trash).toContain(gear);
    expect(game.playerOne.state.deck).toHaveLength(deck - 2);
  });
  it("Detonate does not draw when a Gold target sacrifices itself in response", () => {
    const game = setup([detonate]),
      gold = game.id("p2", "sfd-t03"),
      deck = game.playerTwo.state.deck.length;
    fund(game, detonate);
    game.playerOne.play(game.id("p1", detonate), { targets: [[gold]] });
    game.pass();
    game.playerTwo.activate(gold, 0, { costs: [[gold]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gold).zone).toBe("removed");
    expect(game.playerTwo.state.deck).toHaveLength(deck);
  });
  it("Factory Recall detaches a stolen Equipment and returns it to its owner", () => {
    const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [recall],
            board: [
              ...runeBoard(8),
              { cardId: blade, owner: "p2" },
              { cardId: unitId, location: "battlefield:0" },
            ],
          },
        },
        fields,
      ),
      gear = game.id("p1", blade),
      unit = game.id("p1", unitId);
    equip(game, gear, unit);
    cast(game, recall, [[gear]]);
    expect(game.playerTwo.state.hand).toContain(gear);
    expect(game.card(gear)).toMatchObject({
      zone: "hand",
      controller: "p2",
      attachedTo: undefined,
    });
    expect(game.might(unit)).toBe(4);
  });
  it("Factory Recall removes a gear token and rejects a unit target", () => {
    const game = setup([recall]),
      gold = game.id("p2", "sfd-t03"),
      hand = game.playerTwo.state.hand.length;
    fund(game, recall);
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", recall),
        targets: [[game.id("p1", unitId)]],
      }),
    ).toMatchObject({ ok: false, state: game.state });
    game.playerOne.play(game.id("p1", recall), { targets: [[gold]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gold).zone).toBe("removed");
    expect(game.playerTwo.state.hand).toHaveLength(hand);
  });
});

describe("Spiritforged draw, Might, and ready spells", () => {
  it("Premonition draws three at Reaction timing while another spell waits", () => {
    const game = setup(["sfd-087-221", "sfd-097-221"]),
      unit = game.id("p1", unitId),
      deck = game.playerOne.state.deck.length;
    fund(game, "sfd-097-221");
    game.playerOne.play(game.id("p1", "sfd-097-221"), { targets: [[unit]] });
    cast(game, "sfd-087-221");
    expect(game.playerOne.state.deck).toHaveLength(deck - 3);
    expect(game.might(unit)).toBe(9);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(unit)).toBe(4);
  });
  it("Show of Strength counts current friendly Mighty units, including Equipment bonuses", () => {
    const game = setup(["sfd-106-221", "sfd-034-221"]),
      unit = game.id("p1", unitId),
      second = game.id("p1", small);
    equip(game, game.id("p1", blade), unit);
    equip(game, game.id("p1", "sfd-161-221"), second);
    const deck = game.playerOne.state.deck.length;
    cast(game, "sfd-106-221");
    expect(game.playerOne.state.deck).toHaveLength(deck - 2);
  });
  it("Show of Strength recalculates Mighty after a response removes the unit", () => {
    const game = setup(["sfd-106-221", "ogn-104-298"]),
      unit = game.id("p1", unitId);
    equip(game, game.id("p1", blade), unit);
    const deck = game.playerOne.state.deck.length;
    fund(game, "sfd-106-221");
    game.playerOne.play(game.id("p1", "sfd-106-221"));
    cast(game, "ogn-104-298", [[unit]]);
    expect(game.playerOne.state.deck).toHaveLength(deck);
  });
  it("Defiant Dance requires different units and allows negative Might without killing an undamaged unit", () => {
    const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-196-221"],
            board: [...runeBoard(8), { cardId: unitId }, { cardId: "ogn-096-298" }],
          },
        },
        fields,
      ),
      first = game.id("p1", unitId),
      second = game.id("p1", "ogn-096-298");
    fund(game, "sfd-196-221");
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", "sfd-196-221"),
        targets: [[first], [first]],
      }),
    ).toMatchObject({ ok: false, state: game.state });
    game.playerOne.play(game.id("p1", "sfd-196-221"), { targets: [[first], [second]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(first)).toBe(6);
    expect(effectiveMight(game.state, game.card(second))).toBe(-1);
    expect(game.card(second).zone).toBe("board");
  });
  it("On the Hunt readies friendly units everywhere without readying gear or enemies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-204-221"],
          board: [
            ...runeBoard(8),
            { cardId: unitId, ready: false },
            { cardId: small, ready: false, location: "battlefield:0" },
            { cardId: blade, ready: false },
          ],
        },
        p2: { board: [{ cardId: unitId, ready: false }] },
      },
      fields,
    );
    cast(game, "sfd-204-221");
    for (const id of [unitId, small]) expect(game.card(game.id("p1", id)).ready).toBe(true);
    expect(game.card(game.id("p1", blade)).ready).toBe(false);
    expect(game.card(game.id("p2", unitId)).ready).toBe(false);
  });
  it("a pending Strike Down retains linked targets through JSON serialization", () => {
    const game = setup([strike]);
    startStrike(game);
    const action = { type: "pass" as const };
    const restored = applyAction(
      JSON.parse(JSON.stringify(game.state)),
      game.state.priority,
      action,
    );
    game.pass();
    expect(restored.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", big)).damage).toBe(6);
  });
});
