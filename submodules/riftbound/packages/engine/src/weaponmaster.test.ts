import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  keyword,
  projectGame,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(game: RiftboundTestEngine, cardId: string) {
  fund(game, cardId);
  game.playerOne.play(game.id("p1", cardId, "hand"));
}
function chooseGear(game: RiftboundTestEngine, gear: string) {
  game.playerOne.chooseTargets([[gear]]);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt?.type).toBe("equipPayment");
}
function payEquip(game: RiftboundTestEngine, costs?: string[][]) {
  game.playerOne.payEquip({ pay: true, ability: 0, costs });
  game.settle({ triggerOrder: "listed" });
}

describe("Weaponmaster", () => {
  it.each(["sfd-002-221", "sfd-008-221", "sfd-092-221", "sfd-099-221", "sfd-127-221"])(
    "%s attaches equipment for one Power less without activating Equip",
    (cardId) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: [cardId], board: [...runeBoard(10), { cardId: "sfd-095-221" }] } },
        fields,
      );
      play(game, cardId);
      const unit = game.id("p1", cardId),
        gear = game.id("p1", "sfd-095-221");
      expect(game.card(unit).ready).toBe(false);
      expect(game.card(gear).attachedTo).toBeUndefined();
      chooseGear(game, gear);
      expect(game.state.prompt).toMatchObject({
        options: [{ ability: 0, cost: { energy: 0, power: 0 } }],
      });
      expect(game.state.chain).toHaveLength(0);
      payEquip(game);
      expect(game.card(gear).attachedTo).toMatchObject({
        id: unit,
        version: game.card(unit).version,
      });
      expect(game.might(unit)).toBe(getGameplayCard(cardId).might! + 2);
      expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
      expect(game.state.chain).toHaveLength(0);
    },
  );

  it("Armed Assailant can pay Accelerate independently of Weaponmaster", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-002-221"], board: [...runeBoard(10), { cardId: "sfd-095-221" }] } },
      fields,
    );
    fund(game, "sfd-002-221");
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury);
    game.playerOne.play(game.id("p1", "sfd-002-221"), { accelerate: true });
    chooseGear(game, game.id("p1", "sfd-095-221"));
    payEquip(game);
    expect(game.card(game.id("p1", "sfd-002-221")).ready).toBe(true);
  });

  it("the optional trigger can be declined and has no target when no equipment exists", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221", "sfd-099-221"],
          board: [...runeBoard(10), { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    play(game, "sfd-008-221");
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", "sfd-095-221")).attachedTo).toBeUndefined();
    const empty = new RiftboundTestEngine(
      { p1: { hand: ["sfd-099-221"], board: [...runeBoard(10), { cardId: "sfd-t03" }] } },
      fields,
    );
    play(empty, "sfd-099-221");
    expect(empty.state.prompt).toBeUndefined();
    expect(empty.state.chain).toHaveLength(0);
  });

  it("target selection rejects enemy equipment and friendly gear without the Equipment tag", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221"],
          board: [...runeBoard(10), { cardId: "sfd-095-221" }, { cardId: "sfd-t03" }],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    play(game, "sfd-008-221");
    for (const gear of [game.id("p2", "sfd-161-221"), game.id("p1", "sfd-t03")])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[gear]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    chooseGear(game, game.id("p1", "sfd-095-221"));
    game.playerOne.payEquip({ pay: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", "sfd-095-221")).attachedTo).toBeUndefined();
  });

  it("attached equipment may transfer from another unit despite its inactive Equip ability", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-095-221", ready: false },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-095-221"),
      old = game.id("p1", "ogn-219-298", "board");
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[old]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(old)).toBe(6);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[old]] });
    play(game, "sfd-008-221");
    chooseGear(game, gear);
    payEquip(game);
    expect(game.card(gear)).toMatchObject({
      ready: false,
      location: "p1:base",
      attachedTo: { id: game.id("p1", "sfd-008-221") },
    });
    expect(game.might(old)).toBe(4);
    expect(game.state.events.filter((e) => e.type === "detached" && e.card === gear)).toHaveLength(
      1,
    );
  });

  it("Boneshiver's remaining Energy cost is paid during resolution, allowing rune inputs but no reactions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221", "ogn-095-298"],
          board: [...runeBoard(10), { cardId: "sfd-118-221" }],
        },
      },
      fields,
    );
    play(game, "sfd-008-221");
    chooseGear(game, game.id("p1", "sfd-118-221"));
    expect(game.state.prompt).toMatchObject({ options: [{ cost: { energy: 1, power: 0 } }] });
    expect(game.attempt("p1", { type: "payEquip", pay: true, ability: 0 })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-095-298"),
      targets: [[game.id("p1", "sfd-008-221")]],
    });
    game.playerOne.expectFailure({ type: "pass" });
    game.playerTwo.expectFailure({ type: "payEquip", pay: false });
    game.playerOne.energy(1);
    payEquip(game);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(game.id("p1", "sfd-118-221")).attachedTo?.id).toBe(
      game.id("p1", "sfd-008-221"),
    );
  });

  it("Reaction Add remains available within the Equip payment and preserves the suspended resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221"],
          board: [...runeBoard(10), { cardId: "sfd-118-221" }, { cardId: "sfd-t03" }],
        },
      },
      fields,
    );
    play(game, "sfd-008-221");
    chooseGear(game, game.id("p1", "sfd-118-221"));
    const token = game.id("p1", "sfd-t03");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "activate", card: token, costs: [[token]] }),
    );
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.state.prompt?.type).toBe("equipPayment");
    expect(game.playerOne.state.power.universal).toBe(1);
    game.playerOne.energy(1);
    payEquip(game);
    expect(game.card(token).zone).toBe("removed");
    expect(game.playerOne.state.power.universal).toBe(1); // The remaining cost is Energy, not Power.
  });

  it("Blade of the Ruined King retains its sacrifice cost and creates the sacrificed unit's Deathknell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221"],
          board: [...runeBoard(10), { cardId: "sfd-178-221" }, { cardId: "ogn-096-298" }],
        },
      },
      fields,
    );
    play(game, "sfd-008-221");
    chooseGear(game, game.id("p1", "sfd-178-221"));
    expect(game.attempt("p1", { type: "payEquip", pay: true, ability: 0 })).toMatchObject({
      ok: false,
      state: game.state,
    });
    const sacrifice = game.id("p1", "ogn-096-298"),
      hand = game.playerOne.state.hand.length;
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({
      type: "payEquip",
      pay: true,
      ability: 0,
      costs: [[sacrifice]],
    });
    payEquip(game, [[sacrifice]]);
    expect(game.card(sacrifice).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(hand + 1);
    expect(game.card(game.id("p1", "sfd-178-221")).attachedTo?.id).toBe(
      game.id("p1", "sfd-008-221"),
    );
  });

  it("sacrificing the Weaponmaster itself pays the cost but cannot attach to its departed incarnation", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-008-221"], board: [...runeBoard(10), { cardId: "sfd-178-221" }] } },
      fields,
    );
    play(game, "sfd-008-221");
    const unit = game.id("p1", "sfd-008-221"),
      gear = game.id("p1", "sfd-178-221");
    chooseGear(game, gear);
    payEquip(game, [[unit]]);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "equipCostPaid", card: gear }),
    );
  });

  it("returning the Weaponmaster in response leaves its chosen equipment in place without a payment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221", "ogn-104-298"],
          board: [...runeBoard(10), { cardId: "sfd-118-221" }],
        },
      },
      fields,
    );
    play(game, "sfd-008-221");
    const unit = game.id("p1", "sfd-008-221"),
      gear = game.id("p1", "sfd-118-221");
    game.playerOne.chooseTargets([[gear]]);
    fund(game, "ogn-104-298");
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.events.some((e) => e.type === "equipCostPaid")).toBe(false);
  });

  it("a sacrifice replacement resumes an Equip payment exactly once after JSON serialization", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-008-221"],
          board: [
            ...runeBoard(10),
            { cardId: "sfd-178-221" },
            { cardId: "ogn-077-298" },
            { cardId: "ogn-077-298" },
          ],
        },
      },
      fields,
    );
    play(game, "sfd-008-221");
    const unit = game.id("p1", "sfd-008-221"),
      gear = game.id("p1", "sfd-178-221");
    chooseGear(game, gear);
    game.playerOne.payEquip({ pay: true, ability: 0, costs: [[unit]] });
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("deathReplacement");
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
    const action = {
      type: "chooseDeathReplacement" as const,
      unit,
      replacement: prompt.options[0].id,
    };
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("board");
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(game.state.events.filter((e) => e.type === "equipCostPaid")).toHaveLength(1);
    expect(game.ids("p1", "ogn-077-298", "trash")).toHaveLength(1);
  });

  it("Ornn counts all friendly gear, including attachments and Gold, and never targets itself for Weaponmaster", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-085a-221"],
          board: [...runeBoard(10), { cardId: "sfd-095-221" }, { cardId: "sfd-t03" }],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    const unit = game.id("p1", "sfd-085a-221");
    expect(game.might(unit)).toBe(4);
    play(game, "sfd-085a-221");
    expect(game.might(unit)).toBe(6);
    expect(keyword(game.state, game.card(unit), "deflect")).toBe(2);
    chooseGear(game, game.id("p1", "sfd-095-221"));
    expect(projectGame(game.state, "p1").prompt).toMatchObject({
      type: "equipPayment",
      unit: { id: unit },
    });
    expect(projectGame(game.state, "p2").prompt).toEqual({ type: "equipPayment", player: "p1" });
    const action = { type: "payEquip" as const, pay: true as const, ability: 0 };
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.might(unit)).toBe(8);
    const token = game.id("p1", "sfd-t03");
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.might(unit)).toBe(7);
  });
});
