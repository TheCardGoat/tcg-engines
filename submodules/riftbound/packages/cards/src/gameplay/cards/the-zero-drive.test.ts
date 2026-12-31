import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  suggestedActions,
  applyAction,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const drive = "sfd-090-221",
  unit = "ogn-219-298",
  kill = "ogn-229-298",
  recall = "sfd-135-221";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: [kill, kill, kill, ...(p1.hand ?? [])],
        board: [...resources(), { cardId: drive }, { cardId: unit }, ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(
  game: RiftboundTestEngine,
  target = game.id("p1", unit, "board"),
  gear = game.id("p1", drive, "board"),
) {
  game.playerOne.energy(1);
  game.playerOne.power(runes.mind);
  game.playerOne.activate(gear, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
function store(
  game: RiftboundTestEngine,
  target = game.id("p1", unit, "board"),
  gear = game.id("p1", drive, "board"),
) {
  equip(game, target, gear);
  cast(game, kill, [[target]]);
  expect(game.card(target).zone).toBe("banished");
  return target;
}
function activate(
  game: RiftboundTestEngine,
  gear = game.id("p1", drive, "board"),
  player: PlayerId = "p1",
) {
  game.asPlayer(player).energy(3);
  game.asPlayer(player).power(runes.mind);
  game.asPlayer(player).activate(gear, 1, { costs: [[gear]] });
  game.settle({ triggerOrder: "listed" });
}
function finishPlay(game: RiftboundTestEngine, target: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("finalizePlay");
  game.asPlayer(player).play(target);
  game.settle({ triggerOrder: "listed" });
}
describe("The Zero Drive and linked equipment abilities", () => {
  it("pays Equip's Energy and Mind Power, grants +2, and disables gear activations while attached", () => {
    const game = setup(),
      gear = game.id("p1", drive),
      target = game.id("p1", unit, "board");
    equip(game);
    expect(game.might(target)).toBe(6);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
    expect(activatedAbilities(game.state, game.card(gear))).toEqual([]);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 1, costs: [[gear]] });
  });
  it("banishes a dead host, then pays the gear's banishment before playing that unit for free", () => {
    const game = setup(),
      gear = game.id("p1", drive),
      target = store(game);
    expect(game.card(gear)).toMatchObject({ zone: "board", attachedTo: undefined });
    const previous = game.card(target).version;
    game.playerOne.energy(3);
    game.playerOne.power(runes.mind);
    const action = { type: "activate" as const, card: gear, ability: 1, costs: [[gear]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.card(gear).zone).toBe("banished");
    expect(game.card(target).zone).toBe("banished");
    game.settle({ triggerOrder: "listed" });
    finishPlay(game, target);
    expect(game.card(target)).toMatchObject({
      zone: "board",
      ready: false,
      controller: "p1",
      location: "p1:base",
    });
    expect(game.card(target).version).toBeGreaterThan(previous);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("ignores both printed resource costs and still fires the returned unit's play trigger", () => {
    const game = setup({ board: [{ cardId: "ogn-218-298" }] });
    const target = store(game, game.id("p1", "ogn-218-298", "board"));
    activate(game);
    finishPlay(game, target);
    expect(game.card(target).zone).toBe("board");
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.cardId === "ogn-271-298" && c.zone === "board",
      ),
    ).toHaveLength(2);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("accumulates several hosts with the same gear and lets their plays finalize in either order", () => {
    const game = setup({ board: [{ cardId: "ogn-088-298" }] }),
      first = store(game);
    const second = store(game, game.id("p1", "ogn-088-298", "board"));
    activate(game);
    expect(game.state.prompt?.type).toBe("playOrder");
    game.playerOne.expectFailure({ type: "chooseCards", cards: [first, first] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [second, first] });
    const ordered = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "chooseCards",
      cards: [second, first],
    });
    game.playerOne.chooseCards([second, first]);
    expect(ordered.ok).toBe(true);
    if (ordered.ok)
      expect(JSON.parse(JSON.stringify(ordered.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.state.pendingPlays?.map((p) => p.card).sort()).toEqual([first, second].sort());
    finishPlay(game, second);
    finishPlay(game, first);
    expect([first, second].map((id) => game.card(id).zone)).toEqual(["board", "board"]);
  });
  it("keeps different copies' stored units separate", () => {
    const game = setup({ board: [{ cardId: drive }, { cardId: "ogn-088-298" }] }),
      gears = Object.values(game.state.cards)
        .filter((c) => c.cardId === drive)
        .map((c) => c.id);
    const first = store(game, game.id("p1", unit, "board"), gears[0]);
    const second = store(game, game.id("p1", "ogn-088-298", "board"), gears[1]);
    activate(game, gears[0]);
    finishPlay(game, first);
    expect(game.card(second).zone).toBe("banished");
    activate(game, gears[1]);
    finishPlay(game, second);
  });
  it("does not let a returned and replayed gear retrieve its previous incarnation's units", () => {
    const game = setup({ hand: [recall] }),
      target = store(game),
      gear = game.id("p1", drive);
    cast(game, recall, [[gear]]);
    cast(game, drive, []);
    activate(game, gear);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(target).zone).toBe("banished");
  });
  it("can activate with no linked units, including while exhausted", () => {
    const game = new RiftboundTestEngine({
      p1: {
        board: [
          { cardId: drive, ready: false },
          ...Array.from({ length: 5 }, () => ({ cardId: runes.mind })),
        ],
      },
    });
    activate(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", drive)).zone).toBe("banished");
  });
  it("cannot pay the banishment with another gear, skip it, or pay the wrong domain", () => {
    const game = setup({ board: [{ cardId: "sfd-095-221" }] }),
      gear = game.id("p1", drive);
    game.playerOne.energy(3);
    game.playerOne.power(runes.body);
    const snapshot = JSON.stringify(game.state);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 1, costs: [[gear]] });
    expect(JSON.stringify(game.state)).toBe(snapshot);
    game.playerOne.power(runes.mind);
    for (const costs of [[], [[game.id("p1", "sfd-095-221")]]])
      game.playerOne.expectFailure({ type: "activate", card: gear, ability: 1, costs });
  });
  it("does not grant its Deathknell to an unattached gear or a host returned without dying", () => {
    const game = setup({ hand: ["ogn-104-298"] }),
      target = game.id("p1", unit, "board");
    equip(game);
    cast(game, "ogn-104-298", [[target]]);
    expect(game.card(target).zone).toBe("hand");
    expect(game.state.linkedBanishments ?? []).toEqual([]);
    activate(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not preserve a dying token in banishment", () => {
    const game = setup({ board: [{ cardId: "ogn-271-298" }] }),
      target = game.id("p1", "ogn-271-298", "board");
    equip(game, target);
    cast(game, kill, [[target]]);
    expect(game.card(target).zone).toBe("removed");
    activate(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("uses the ability controller to play a stored unit owned by the opponent", () => {
    const game = setup({ board: [{ cardId: "ogn-088-298", owner: "p2" }] }),
      target = store(game, game.id("p1", "ogn-088-298", "board"));
    expect(game.card(target).owner).toBe("p2");
    activate(game);
    finishPlay(game, target);
    expect(game.card(target)).toMatchObject({
      owner: "p2",
      controller: "p1",
      location: "p1:base",
    });
  });
  it("retains mandatory card costs when playing a linked unit for free", () => {
    const game = setup({ board: [{ cardId: "ogn-208-298" }] }),
      target = store(game, game.id("p1", "ogn-208-298", "board"));
    activate(game);
    game.playerOne.expectFailure({ type: "play", card: target });
    const sacrifice = game.id("p1", unit, "board");
    game.playerOne.play(target, { costs: [[sacrifice]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(sacrifice).zone).toBe("trash");
    expect(game.card(target).zone).toBe("board");
  });
  it("serializes the link and resumes the pending activation without private hand disclosure", () => {
    const game = setup(),
      target = store(game),
      gear = game.id("p1", drive);
    game.playerOne.energy(3);
    game.playerOne.power(runes.mind);
    let state = JSON.parse(JSON.stringify(game.state));
    let result = applyAction(state, "p1", {
      type: "activate",
      card: gear,
      ability: 1,
      costs: [[gear]],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    state = result.state;
    for (let i = 0; i < 10 && !state.prompt; i++) {
      result = applyAction(JSON.parse(JSON.stringify(state)), state.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      state = result.state;
    }
    expect(state.prompt?.type).toBe("finalizePlay");
    result = applyAction(state, "p1", { type: "play", card: target });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.cards[target].zone).toBe("board");
    const view = projectGame(result.state, "p2");
    expect(view.linkedBanishments.flatMap((l) => l.cards)).toEqual([]);
    const serialized = JSON.stringify(view);
    for (const id of result.state.players.p1.hand)
      expect(serialized).not.toContain(JSON.stringify(id));
  });
  it("preserves the host's other Deathknell while the granted Deathknell banishes it", () => {
    const game = setup({ board: [{ cardId: "ogn-096-298" }] }),
      hand = game.playerOne.state.hand.length;
    const target = store(game, game.id("p1", "ogn-096-298", "board"));
    expect(game.playerOne.state.hand).toHaveLength(hand);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
    activate(game);
    finishPlay(game, target);
  });
  it("two attached drives do not both remember the same death", () => {
    const game = setup({ board: [{ cardId: drive }] }),
      target = game.id("p1", unit, "board");
    const gears = game.ids("p1", drive, "board");
    equip(game, target, gears[0]);
    equip(game, target, gears[1]);
    cast(game, kill, [[target]]);
    // Trigger finalization follows the declared attachment order; the last finalized resolves first.
    activate(game, gears[0]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(target).zone).toBe("banished");
    activate(game, gears[1]);
    finishPlay(game, target);
  });
  it("allows a unit played first to pay another returned unit's mandatory sacrifice", () => {
    const game = setup({ board: [{ cardId: "ogn-208-298" }] }),
      first = store(game);
    const second = store(game, game.id("p1", "ogn-208-298", "board"));
    activate(game);
    expect(game.state.prompt?.type).toBe("playOrder");
    game.playerOne.chooseCards([first, second]);
    finishPlay(game, first);
    game.playerOne.play(second, { costs: [[first]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second).zone).toBe("board");
  });
  it("leaves an unplayable returned unit banished and continues to the next one", () => {
    const game = setup({ board: [{ cardId: "ogn-208-298" }] }),
      first = store(game);
    const second = store(game, game.id("p1", "ogn-208-298", "board"));
    activate(game);
    game.playerOne.chooseCards([second, first]);
    game.playerOne.cancelPlay();
    expect(game.card(second).zone).toBe("banished");
    game.playerOne.expectFailure({ type: "cancelPlay" });
    finishPlay(game, first);
  });
  it("requires the optional Accelerate payment even when base costs are ignored", () => {
    const game = setup({ board: [{ cardId: "ogn-075-298" }] }),
      target = store(game, game.id("p1", "ogn-075-298", "board"));
    activate(game);
    game.playerOne.expectFailure({ type: "play", card: target, accelerate: true });
    game.playerOne.energy(1);
    game.playerOne.power(runes.calm);
    game.playerOne.play(target, { accelerate: true });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ zone: "board", ready: true });
  });
  it("plays linked units to a controlled battlefield chosen during finalization", () => {
    const game = setup({ board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] }),
      target = store(game);
    activate(game);
    game.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:1" });
    game.playerOne.play(target, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("battlefield:0");
  });
  it("does not use gear ownership to determine the linked units' recipient", () => {
    const game = setup({ board: [{ cardId: drive, owner: "p2" }] }),
      gear = game.ids("p1", drive, "board")[1];
    const target = store(game, game.id("p1", unit, "board"), gear);
    activate(game, gear);
    finishPlay(game, target);
    expect(game.card(gear)).toMatchObject({ owner: "p2", zone: "banished" });
    expect(game.card(target).controller).toBe("p1");
  });
  it("preserves stored units when Akshan steals the gear, and gives their plays to its new controller", () => {
    const akshan = "sfd-109-221",
      angle = "sfd-011-221";
    const game = setup({}, { hand: [akshan, angle] }),
      target = store(game),
      gear = game.id("p1", drive);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.energy(4);
    game.playerTwo.power(runes.body, 2);
    const thief = game.id("p2", akshan, "hand");
    game.playerTwo.play(thief, { payAdditional: true });
    game.settle({ triggerOrder: "listed" });
    while (game.state.prompt?.type === "targets") {
      const prompt = game.state.prompt;
      if (prompt.trigger.ability.effects.some((e) => e.type === "weaponmaster"))
        game.playerTwo.chooseTargets([], { payCost: false });
      else game.playerTwo.chooseTargets([[gear]]);
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.card(gear).controller).toBe("p2");
    cast(game, angle, [[thief], [gear]], "p2");
    game.playerTwo.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo).toBeUndefined();
    activate(game, gear, "p2");
    finishPlay(game, target, "p2");
    expect(game.card(target)).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "p2:base",
    });
  });
});
