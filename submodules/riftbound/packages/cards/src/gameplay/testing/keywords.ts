import { expect } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

/** Require combat damage to be assigned to the Tank before another unit. */
export function expectTankAssignment(cardId: string): void {
  const attacker = "ogn-088-298";
  const other = "ogn-044-298";
  const game = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: attacker }] },
      p2: {
        board: [
          { cardId, location: "battlefield:0" },
          { cardId: other, location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  game.playerOne.move([game.id("p1", attacker, "board")], "battlefield:0");
  for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
  expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
  const tank = game.id("p2", cardId, "board");
  const ally = game.id("p2", other, "board");
  game.playerOne.expectFailure({ type: "assignDamage", order: [ally, tank] });
  game.playerOne.assignDamage([tank, ally]);
  expect(game.state.showdown?.assignments.p1?.[tank]).toBeGreaterThan(0);
}

/** Require other units to be assigned combat damage before the Backline unit. */
export function expectBacklineAssignment(cardId: string): void {
  const attacker = "ogn-088-298";
  const other = "ogn-044-298";
  const game = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: attacker }] },
      p2: {
        board: [
          { cardId, location: "battlefield:0" },
          { cardId: other, location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  game.playerOne.move([game.id("p1", attacker, "board")], "battlefield:0");
  for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
  expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1" });
  const backline = game.id("p2", cardId, "board");
  const ally = game.id("p2", other, "board");
  game.playerOne.expectFailure({ type: "assignDamage", order: [backline, ally] });
  game.playerOne.assignDamage([ally, backline]);
  expect(game.state.showdown?.assignments.p1?.[ally]).toBeGreaterThan(0);
}

/** Exercise the keyword in an actual combat on both the attacking and defending side. */
export function expectCombatMightKeyword(
  cardId: string,
  keyword: "assault" | "shield",
  amount: number,
): void {
  expectCombatMightBonuses(
    cardId,
    keyword === "assault" ? amount : 0,
    keyword === "shield" ? amount : 0,
  );
}

/** Check both combat roles when a card has Assault and Shield together. */
export function expectCombatMightBonuses(cardId: string, assault: number, shield: number): void {
  const enemy = "ogn-088-298";
  for (const attacking of [false, true]) {
    const game = new RiftboundTestEngine(
      attacking
        ? {
            p1: { board: [{ cardId }] },
            p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
          }
        : {
            p1: { board: [{ cardId: enemy }] },
            p2: { board: [{ cardId, location: "battlefield:0" }] },
          },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = game.id(attacking ? "p1" : "p2", cardId, "board");
    const before = might(game.state, game.state.cards[source]);
    game.playerOne.move([game.id("p1", attacking ? cardId : enemy, "board")], "battlefield:0");
    for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
    expect(game.state.prompt?.type).toBe("damage");
    expect(might(game.state, game.state.cards[source])).toBe(
      before + (attacking ? assault : shield),
    );
  }
}

/** Pay and resolve a real enemy spell, checking the additional Deflect payment. */
export function expectDeflectPayment(cardId: string, amount = 1, xp = 0): void {
  const spell = "ogn-058-298";
  const rune = "ogn-042-298";
  const game = new RiftboundTestEngine({
    p1: { hand: [spell], board: Array.from({ length: 2 + amount }, () => ({ cardId: rune })) },
    p2: { xp, board: [{ cardId }] },
  });
  const target = game.id("p2", cardId, "board");
  const before = might(game.state, game.state.cards[target]);
  game.energy("p1", 2);
  const cast = { type: "play" as const, card: game.id("p1", spell, "hand"), targets: [[target]] };
  if (amount > 1) game.power("p1", rune, amount - 1);
  game.playerOne.expectFailure(cast);
  game.power("p1", rune);
  game.act("p1", cast);
  game.resolveChain();
  expect(might(game.state, game.state.cards[target])).toBe(before + 2);
}

/** Pay the printed play cost with and without the optional Accelerate cost. */
export function expectAccelerate(
  cardId: string,
  baseEnergy: number,
  rune = "ogn-007-298",
  basePower = 0,
): void {
  for (const accelerate of [false, true]) {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [cardId],
        board: Array.from({ length: baseEnergy + basePower + 2 }, () => ({ cardId: rune })),
      },
    });
    const card = game.id("p1", cardId, "hand");
    game.energy("p1", baseEnergy + (accelerate ? 1 : 0));
    if (basePower) game.power("p1", rune, basePower);
    if (accelerate) {
      game.playerOne.expectFailure({ type: "play", card, accelerate: true });
      game.power("p1", rune);
    }
    game.playerOne.play(card, { accelerate });
    game.resolveChain();
    expect(game.state.cards[card]).toMatchObject({ zone: "board", ready: accelerate });
  }
}

/** Use and observe Deploy through play and the opponent's hold. */
export function expectDeploy(cardId: string, energy: number): void {
  const rune = "ogn-126-298";
  const unit = "ogn-219-298";
  const played = new RiftboundTestEngine(
    {
      p1: {
        hand: [cardId],
        board: Array.from({ length: energy }, () => ({ cardId: rune })),
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const card = played.id("p1", cardId, "hand");
  played.energy("p1", energy);
  played.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
  played.playerOne.play(card, { location: "battlefield:0" });
  played.resolveChain();
  expect(played.state.cards[card].location).toBe("battlefield:0");

  const held = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId, location: "battlefield:0" }] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const deployed = held.id("p1", cardId, "board");
  held.playerOne.endTurn();
  held.resolveChain();
  expect(held.state.cards[deployed].zone).toBe("trash");
}

/** Attack, choose an enemy, and verify the reduction made by Disarm. */
export function expectDisarm(cardId: string, amount: number): void {
  const enemy = "ogn-219-298";
  const game = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId }] },
      p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const target = game.id("p2", enemy, "board");
  const before = might(game.state, game.state.cards[target]);
  game.playerOne.move([game.id("p1", cardId, "board")], "battlefield:0");
  game.resolveChain();
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[target]]);
  game.resolveChain();
  expect(might(game.state, game.state.cards[target])).toBe(before - amount);
}
