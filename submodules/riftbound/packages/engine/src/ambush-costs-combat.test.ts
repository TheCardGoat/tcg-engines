import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const wolf = "unl-166-219",
  vilemaw = "unl-060-219",
  khazix = "unl-143-219",
  bird = "unl-t02",
  poro = "ogn-013-298",
  cat = "ogn-135-298",
  dog = "ogn-159-298",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  hourglass = "ogn-077-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  inferna = "unl-002-219";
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
    [field, "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function priority(game: RiftboundTestEngine, player: PlayerId) {
  if (game.state.priority !== player) game.pass();
}

function fight(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 30 && game.state.showdown; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    else if (prompt) throw new Error(`Unexpected ${prompt.type}`);
    else game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.showdown).toBeUndefined();
}
function attack(game: RiftboundTestEngine, ids: string[]) {
  game.playerOne.move(ids, "battlefield:0");
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  priority(game, player);
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
describe("Stalking Wolf's additional cost", () => {
  it.each([bird, poro, cat, dog])("accepts the friendly animal %s", (cardId) => {
    const game = setup({ hand: [wolf], board: [{ cardId }] });
    fund(game, wolf);
    const victim = game.id("p1", cardId, "board"),
      id = game.id("p1", wolf);
    game.playerOne.play(id, { costs: [[victim]] });
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(victim).zone).toBe(cardId === bird ? "removed" : "trash");
  });
  it("kills the last attacker and retains permission to enter its contested battlefield", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: bird }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, wolf);
    const victim = game.id("p1", bird),
      id = game.id("p1", wolf);
    attack(game, [victim]);
    priority(game, "p1");
    expect(game.state.battlefields[0].controller).toBe("p2");
    const action = {
      type: "play" as const,
      card: id,
      location: "battlefield:0" as const,
      costs: [[victim]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const replayed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(replayed.ok).toBe(true);
    game.act("p1", action);
    expect(game.card(victim).zone).toBe("removed");
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    fight(game);
    expect(game.card(id).zone).toBe("board");
  });
  it("preserves the payment location when Hourglass replaces the sacrifice with recall", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: poro }, { cardId: hourglass }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, wolf);
    const victim = game.id("p1", poro),
      id = game.id("p1", wolf);
    attack(game, [victim]);
    priority(game, "p1");
    game.playerOne.play(id, { location: "battlefield:0", costs: [[victim]] });
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.card(game.id("p1", hourglass)).zone).toBe("trash");
    expect(game.card(id)).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  for (const invalid of ["missing", "wrongTag", "enemy", "hand", "two"] as const)
    it(`rejects ${invalid} payment atomically`, () => {
      const game = setup(
        { hand: [wolf, poro], board: [{ cardId: poro }, { cardId: small }, { cardId: cat }] },
        { board: [{ cardId: bird }] },
      );
      fund(game, wolf);
      const costs =
        invalid === "missing"
          ? []
          : invalid === "wrongTag"
            ? [[game.id("p1", small)]]
            : invalid === "enemy"
              ? [[game.id("p2", bird)]]
              : invalid === "hand"
                ? [[game.id("p1", poro, "hand")]]
                : [[game.id("p1", poro, "board"), game.id("p1", cat)]];
      const before = game.state;
      game.playerOne.expectFailure({ type: "play", card: game.id("p1", wolf), costs });
      expect(game.state).toEqual(before);
    });
  it("can sacrifice at base while Ambushing to a different occupied battlefield", () => {
    const game = setup({
      hand: [wolf],
      board: [{ cardId: poro }, { cardId: small, location: "battlefield:0" }],
    });
    fund(game, wolf);
    game.playerOne.play(game.id("p1", wolf), {
      costs: [[game.id("p1", poro)]],
      location: "battlefield:0",
    });
    expect(game.card(game.id("p1", wolf)).location).toBe("battlefield:0");
  });
  it("does not extend permission to an empty field different from the sacrifice", () => {
    const game = setup({ hand: [wolf], board: [{ cardId: poro, location: "battlefield:0" }] });
    fund(game, wolf);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", wolf),
      costs: [[game.id("p1", poro)]],
      location: "battlefield:1",
    });
  });
  it("does not override Rockfall Path", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: poro, location: "battlefield:0" }] },
      {},
      "sfd-216-221",
    );
    fund(game, wolf);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", wolf),
      costs: [[game.id("p1", poro)]],
      location: "battlefield:0",
    });
  });
  it("retains its sacrifice requirement during an effect-driven play", () => {
    const rush = "sfd-188-221";
    const game = setup({
      hand: [rush],
      deck: [wolf, unit],
      board: [{ cardId: poro, location: "battlefield:0" }],
    });
    const id = game.playerOne.state.deck[0];
    cast(game, rush, []);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([id]);
    game.playerOne.energy(2);
    game.playerOne.power(runes.order);
    game.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:0" });
    game.playerOne.play(id, { location: "battlefield:0", costs: [[game.id("p1", poro)]] });
    expect(game.card(id)).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  it("Ambushes on an opponent's closed chain after sacrificing the last friendly unit there", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: poro, location: "battlefield:0" }] },
      { hand: [discipline], board: [{ cardId: unit }] },
    );
    const victim = game.id("p1", poro, "board"),
      id = game.id("p1", wolf, "hand"),
      enemy = game.id("p2", unit, "board");
    game.act("p1", { type: "endTurn" });
    game.settle({ triggerOrder: "listed" });
    cast(game, discipline, [[enemy]], "p2");
    priority(game, "p1");
    fund(game, wolf);
    const before = game.state;
    for (const location of ["p1:base", "battlefield:1"] as const)
      expect(game.attempt("p1", { type: "play", card: id, location, costs: [[victim]] }).ok).toBe(
        false,
      );
    expect(game.state).toEqual(before);
    const action = {
      type: "play" as const,
      card: id,
      location: "battlefield:0" as const,
      costs: [[victim]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(resumed.ok).toBe(true);
    game.act("p1", action);
    if (resumed.ok)
      expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.chain).toHaveLength(1);
    expect(game.might(enemy)).toBe(4);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(enemy)).toBe(6);
  });
});
describe("Vilemaw", () => {
  for (const enemyMight of [7, 8, 9])
    it(`compares current Might strictly against an enemy with ${enemyMight} Might`, () => {
      const game = setup(
        { board: [{ cardId: vilemaw }] },
        { board: [{ cardId: unit, buff: enemyMight - 4, location: "battlefield:0" }] },
      );
      const id = game.id("p1", vilemaw),
        enemy = game.id("p2", unit, "board");
      attack(game, [id]);
      fight(game);
      expect(game.card(id).zone).toBe(enemyMight < 8 ? "board" : "trash");
      expect(game.card(enemy).zone).toBe(enemyMight > 8 ? "board" : "trash");
    });
  it("keeps suppressing weaker enemies when stunned", () => {
    const prison = "ogn-050-298";
    const game = setup(
      { board: [{ cardId: vilemaw }] },
      { hand: [prison], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      enemy = game.id("p2", unit, "board");
    attack(game, [id]);
    cast(game, prison, [[id]], "p2");
    game.settle({ triggerOrder: "listed" });
    fight(game);
    expect(game.card(id).zone).toBe("board");
    expect(game.card(enemy).zone).toBe("board");
  });
  it("does not suppress units at another battlefield", () => {
    const game = setup(
      { board: [{ cardId: vilemaw, location: "battlefield:1" }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", small);
    attack(game, [id]);
    fight(game);
    expect(game.card(id).zone).toBe("trash");
  });
  it("recalculates suppression when an enemy's response raises its Might", () => {
    const game = setup(
      { board: [{ cardId: vilemaw }] },
      { hand: [discipline], board: [{ cardId: unit, buff: 3, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      enemy = game.id("p2", unit, "board");
    attack(game, [id]);
    cast(game, discipline, [[enemy]], "p2");
    game.settle({ triggerOrder: "listed" });
    fight(game);
    expect(game.card(id).zone).toBe("trash");
    expect(game.card(enemy).zone).toBe("board");
  });
  it("stops suppressing immediately after leaving the battlefield", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: vilemaw }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      ally = game.id("p1", small);
    attack(game, [id, ally]);
    cast(game, retreat, [[id]]);
    game.settle({ triggerOrder: "listed" });
    fight(game);
    expect(game.card(id).zone).toBe("hand");
    expect(game.card(ally).zone).toBe("trash");
  });
  it("does not prevent fight damage outside combat", () => {
    const clash = "unl-110-219";
    const game = setup(
      { hand: [clash], board: [{ cardId: vilemaw }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vilemaw),
      enemy = game.id("p2", unit, "board");
    cast(game, clash, [[id], [enemy]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: id, amount: 4, source: enemy }),
    );
  });
  it("draws for holding, but not conquering", () => {
    const game = setup({ board: [{ cardId: vilemaw }] });
    attack(game, [game.id("p1", vilemaw)]);
    fight(game);
    expect(game.playerOne.state.hand).toHaveLength(0);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
});
describe("Kha'Zix, Mutating Horror", () => {
  it("triggers while attacking a lone enemy even with another friendly attacker", () => {
    const game = setup(
      { board: [{ cardId: khazix }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", khazix);
    attack(game, [id, game.id("p1", small)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(2);
    expect(game.might(id)).toBe(6);
  });
  it("triggers while defending against one attacker", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: khazix, location: "battlefield:0" }] },
    );
    attack(game, [game.id("p1", unit, "board")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.xp).toBe(2);
    const id = game.id("p2", khazix);
    expect(game.might(id)).toBe(6);
  });
  it.each([0, 2])("does not trigger against %i enemies", (count) => {
    const game = setup(
      { board: [{ cardId: khazix }] },
      {
        board: Array.from({ length: count }, () => ({
          cardId: unit,
          location: "battlefield:0" as const,
        })),
      },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp ?? 0).toBe(0);
    expect(game.might(id)).toBe(4);
  });
  it("does not recheck the trigger condition after a second enemy Ambushes in response", () => {
    const game = setup(
      { board: [{ cardId: khazix }] },
      { hand: [inferna], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    expect(game.state.chain.length).toBeGreaterThan(0);
    priority(game, "p2");
    fund(game, inferna, "p2");
    game.playerTwo.play(game.id("p2", inferna), { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(2);
    expect(game.might(id)).toBe(6);
  });
  it("still gains XP when its source leaves before resolution", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: khazix }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    cast(game, retreat, [[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("triggers when Ambushing in and gaining Attacker for the first time", () => {
    const game = setup(
      { hand: [khazix], board: [{ cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    fund(game, khazix);
    attack(game, [game.id("p1", small)]);
    priority(game, "p1");
    game.playerOne.play(game.id("p1", khazix), { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(2);
    const id = game.id("p1", khazix);
    expect(game.might(id)).toBe(6);
  });
});

describe("Ambush continuation and trigger boundaries", () => {
  it("restores the paid battlefield after serializing a suspended sacrifice replacement", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: poro }, { cardId: hourglass }, { cardId: hourglass }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, wolf);
    const victim = game.id("p1", poro),
      id = game.id("p1", wolf);
    attack(game, [victim]);
    priority(game, "p1");
    game.playerOne.play(id, { location: "battlefield:0", costs: [[victim]] });
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
    const action = {
      type: "chooseDeathReplacement" as const,
      unit: victim,
      replacement: prompt.options[1].id,
    };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(restored.ok).toBe(true);
    if (!restored.ok) throw new Error(restored.error);
    expect(restored.state.cards[id]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(restored.state.cards[victim]).toMatchObject({ zone: "board", location: "p1:base" });
    expect(restored.state.players.p1.energy).toBe(0);
    expect(restored.state.suspendedAction).toBeUndefined();
  });
  it("does not create a missed Kha'Zix trigger when a second enemy later leaves", () => {
    const game = setup(
      { board: [{ cardId: khazix }] },
      {
        hand: [retreat],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    game.settle({ triggerOrder: "listed" });
    cast(game, retreat, [[game.id("p2", small)]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp ?? 0).toBe(0);
    expect(game.might(id)).toBe(4);
  });
  it("gains Defender and triggers when Kha'Zix Ambushes during combat", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [khazix], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    attack(game, [game.id("p1", unit, "board")]);
    priority(game, "p2");
    fund(game, khazix, "p2");
    const id = game.id("p2", khazix);
    game.playerTwo.play(id, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.xp).toBe(2);
    expect(game.might(id)).toBe(6);
  });
});
