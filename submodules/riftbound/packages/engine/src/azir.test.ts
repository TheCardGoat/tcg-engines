import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const emperor = "sfd-197-221",
  azir = "sfd-177-221",
  soldier = "token:sand-soldier",
  mech = "token:mech";
const fields = ["ogn-278-298", "ogn-280-298"];

function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.chain.length && game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function summon(game: RiftboundTestEngine, legend = emperor) {
  game.playerOne.energy(1);
  game.playerOne.activate(game.id("p1", legend), 0);
  game.settle({ triggerOrder: "listed" });
}
function battle() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogs-011-024", "ogn-104-298"],
        board: [
          ...runeBoard(8),
          { cardId: azir },
          { cardId: soldier, ready: false },
          { cardId: mech, location: "battlefield:1" },
          { cardId: "ogn-271-298", ready: false },
          { cardId: "sfd-t03" },
          { cardId: "ogn-219-298" },
        ],
      },
      p2: {
        hand: ["rad-098-167"],
        board: [
          ...runeBoard(8),
          { cardId: "ogn-088-298", location: "battlefield:0" },
          { cardId: soldier },
        ],
      },
    },
    fields,
  );
}
function attack(game: RiftboundTestEngine) {
  game.playerOne.move([game.id("p1", azir)], "battlefield:0");
  expect(game.state.prompt?.type).toBe("targets");
}

describe("Emperor of the Sands", () => {
  it("owning Equipment and activating Equip do not satisfy its play restriction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          board: [...runeBoard(8), { cardId: "sfd-095-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const action = { type: "activate" as const, card: game.id("p1", emperor), ability: 0 };
    game.playerOne.energy(1);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", "sfd-095-221"), 0, {
      targets: [[game.id("p1", "ogn-219-298")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    expect(suggestedActions(game.state, "p1")).not.toContainEqual(expect.objectContaining(action));
    expect(game.playerOne.state.playedTags).toBeUndefined();
  });
  it.each([emperor, "sfd-247-221"])(
    "%s produces a Sand Soldier with a discounted Weaponmaster trigger after Equipment is played",
    (legend) => {
      const game = new RiftboundTestEngine(
        { p1: { legend, hand: ["sfd-095-221"], board: runeBoard(8) } },
        fields,
      );
      cast(game, "sfd-095-221");
      const gear = game.id("p1", "sfd-095-221", "board");
      expect(game.playerOne.state.playedTags).toContain("Equipment");
      expect(projectGame(game.state, "p2").players.p1.playedTags).toContain("Equipment");
      game.playerOne.energy(1);
      const action = { type: "activate" as const, card: game.id("p1", legend), ability: 0 };
      expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
      game.act("p1", action);
      expect(game.ids("p1", soldier)).toEqual([]);
      expect(game.card(action.card).ready).toBe(false);
      game.settle({ triggerOrder: "listed" });
      const token = game.id("p1", soldier);
      expect(game.card(token)).toMatchObject({
        ready: false,
        location: "p1:base",
        owner: "p1",
        controller: "p1",
      });
      expect(keyword(game.state, game.card(token), "weaponmaster")).toBe(1);
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        trigger: { source: { id: token } },
        candidates: [[gear]],
      });
      game.playerOne.chooseTargets([[gear]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toMatchObject({
        type: "equipPayment",
        options: [{ cost: { energy: 0, power: 0 } }],
      });
      game.playerOne.payEquip({ pay: true, ability: 0 });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(gear).attachedTo?.id).toBe(token);
      game.playerOne.expectFailure(action);
    },
  );
  it("playing ordinary gear does not unlock the Equipment condition", () => {
    const game = new RiftboundTestEngine(
      { p1: { legend: emperor, hand: ["ogn-098-298"], board: runeBoard(8) } },
      fields,
    );
    cast(game, "ogn-098-298");
    game.playerOne.energy(1);
    expect(
      game.attempt("p1", { type: "activate", card: game.id("p1", emperor), ability: 0 }),
    ).toMatchObject({ ok: false, state: game.state });
  });
  it("play history survives loss of the Equipment and resets on the next turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          hand: ["sfd-095-221"],
          board: [...runeBoard(8), { cardId: "ogn-113-298" }],
        },
      },
      fields,
    );
    cast(game, "sfd-095-221");
    const gear = game.id("p1", "sfd-095-221", "board");
    game.playerOne.activate(game.id("p1", "ogn-113-298"), 0, { costs: [[gear]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).zone).toBe("trash");
    summon(game);
    expect(game.ids("p1", soldier, "board")).toHaveLength(1);
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.playedTags).toEqual([]);
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(1);
    expect(game.card(game.id("p1", emperor)).ready).toBe(true);
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", emperor), ability: 0 });
  });
  it("hiding Equipment does not count as playing it, but playing it from Hidden does", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          hand: ["sfd-139-221"],
          board: [...runeBoard(8), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298");
    game.playerOne.power(runes.chaos);
    game.playerOne.hide(gear, "battlefield:0");
    game.playerOne.energy(1);
    const action = { type: "activate" as const, card: game.id("p1", emperor), ability: 0 };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(gear);
    game.playerOne.chooseTargets([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(game.playerOne.state.playedTags).toContain("Equipment");
    summon(game);
    expect(game.ids("p1", soldier, "board")).toHaveLength(1);
    game.playerOne.chooseTargets([], { payCost: false });
  });
  it("another player's Equipment play does not unlock the legend", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { legend: emperor, board: runeBoard(8) },
        p2: { hand: ["sfd-022-221"], board: runeBoard(8) },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, "sfd-022-221", [], "p2");
    expect(game.playerTwo.state.playedTags).toContain("Equipment");
    expect(game.playerOne.state.playedTags).toEqual([]);
  });
  it("grants Weaponmaster only to friendly Sand Soldiers, not other tokens or Shurima units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          board: [
            { cardId: soldier },
            { cardId: mech },
            { cardId: "ogn-271-298" },
            { cardId: "sfd-157-221" },
          ],
        },
        p2: { board: [{ cardId: soldier }] },
      },
      fields,
    );
    for (const [player, id, expected] of [
      ["p1", soldier, 1],
      ["p1", mech, 0],
      ["p1", "ogn-271-298", 0],
      ["p1", "sfd-157-221", 0],
      ["p2", soldier, 0],
    ] as const)
      expect(keyword(game.state, game.card(game.id(player, id)), "weaponmaster")).toBe(expected);
  });
  it("Guards receives the legend's Weaponmaster independently of its paid ready trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          hand: ["sfd-154-221"],
          board: [...runeBoard(8), { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    cast(game, "sfd-154-221");
    game.playerOne.chooseLocation("p1:base");
    game.settle({ triggerOrder: "listed" });
    const token = game.id("p1", soldier),
      gear = game.id("p1", "sfd-095-221");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: token } },
    });
    game.playerOne.chooseTargets([[gear]]);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { cardId: "sfd-154-221" } },
    });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(token);
    expect(game.card(token).ready).toBe(false);
  });
});

describe("Azir, Sovereign", () => {
  it.each([false, true])(
    "Accelerate readies the unit only when its additional cost is paid (%s)",
    (accelerate) => {
      const game = new RiftboundTestEngine({ p1: { hand: [azir], board: runeBoard(8) } }, fields);
      game.playerOne.energy(accelerate ? 5 : 4);
      if (accelerate) game.playerOne.power(runes.order);
      game.playerOne.play(game.id("p1", azir), { accelerate });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(game.id("p1", azir)).ready).toBe(accelerate);
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("moves any chosen friendly token units together from base or another battlefield, preserving readiness", () => {
    const game = battle();
    attack(game);
    const tokens = [game.id("p1", soldier), game.id("p1", mech), game.id("p1", "ogn-271-298")];
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      candidates: [tokens],
      trigger: { eventLocation: "battlefield:0" },
    });
    for (const illegal of [
      game.id("p1", azir),
      game.id("p1", "ogn-219-298"),
      game.id("p1", "sfd-t03"),
      game.id("p2", soldier),
    ])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[illegal]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    expect(suggestedActions(game.state, "p1")).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [tokens] }),
    );
    game.playerOne.chooseTargets([tokens]);
    game.settle({ triggerOrder: "listed" });
    for (const token of tokens)
      expect(game.card(token)).toMatchObject({
        location: "battlefield:0",
        movesThisTurn: 1,
      });
    expect(game.card(tokens[0]).ready).toBe(false);
    expect(game.card(tokens[1]).ready).toBe(true);
    expect(game.card(tokens[2]).ready).toBe(false);
    expect(game.state.showdown?.designated?.attack).toEqual(
      expect.arrayContaining(tokens.map((id) => `${id}:${game.card(id).version}`)),
    );
  });
  it.each([false, true])("may decline or select no tokens (decline = %s)", (decline) => {
    const game = battle();
    attack(game);
    const before = game.card(game.id("p1", soldier));
    game.act("p1", {
      type: "chooseTargets",
      targets: decline ? [] : [[]],
      ...(decline ? { payCost: false } : {}),
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(before.id)).toEqual(before);
  });
  it.each(["ogs-011-024", "ogn-104-298"])(
    "tokens do not move when Azir leaves the battlefield via %s before resolution",
    (response) => {
      const game = battle();
      attack(game);
      const token = game.id("p1", soldier),
        source = game.id("p1", azir);
      game.playerOne.chooseTargets([[token]]);
      cast(game, response, [[source]]);
      expect(game.state.cards[source].location).not.toBe("battlefield:0");
      expect(game.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
    },
  );
  // Vendetta FAQ: Azir checks his current battlefield on resolution, unlike Iascylla.
  it("tokens follow Azir to his new battlefield after an enemy reaction moves him", () => {
    const game = battle();
    attack(game);
    const source = game.id("p1", azir),
      token = game.id("p1", soldier),
      song = "rad-098-167";
    game.act("p1", { type: "chooseTargets", targets: [[token]] });
    game.pass();
    const cost = getGameplayCard(song).cost;
    game.energy("p2", cost.energy);
    if (cost.power) game.power("p2", runes[cost.domains[0]], cost.power);
    const action = {
      type: "play" as const,
      card: game.id("p2", song),
      targets: [[source]],
      destinations: ["battlefield:1" as const],
    };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
    game.act("p2", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[source].location).toBe("battlefield:1");
    expect(game.state.cards[token]).toMatchObject({
      location: "battlefield:1",
      ready: false,
      movesThisTurn: 1,
    });
  });
  it("losing one token target does not prevent another from joining the attack", () => {
    const game = battle();
    attack(game);
    const first = game.id("p1", soldier),
      second = game.id("p1", mech);
    game.playerOne.chooseTargets([[first, second]]);
    cast(game, "ogn-104-298", [[first]]);
    expect(game.card(first).zone).toBe("removed");
    expect(game.card(second).location).toBe("battlefield:0");
  });
  it("does not trigger when conquering an empty battlefield or defending", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: azir }, { cardId: soldier }] },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", azir)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([game.id("p2", "ogn-088-298")], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("serializes the attack location and selected tokens without losing continuation", () => {
    const game = battle();
    attack(game);
    const action = { type: "chooseTargets" as const, targets: [[game.id("p1", soldier)]] };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", soldier)).location).toBe("battlefield:0");
  });
});
