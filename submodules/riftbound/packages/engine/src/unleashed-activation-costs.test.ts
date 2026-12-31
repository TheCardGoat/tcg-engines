import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, might, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const gauntlets = "unl-188-219",
  bloom = "unl-189-219",
  sprite = "unl-t07",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, gear: string, host: string, energy = 0) {
  game.playerOne.energy(energy);
  game.playerOne.power(runes.calm);
  game.playerOne.activate(gear, 0, { targets: [[host]] });
  game.settle({ triggerOrder: "listed" });
}
function combat(game: RiftboundTestEngine, cards: string[]) {
  game.playerOne.move(cards, "battlefield:0");
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "damage") game.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || (!s.showdown && !s.chain.length)) return;
    else game.pass();
  }
  throw new Error("Unsettled combat");
}

describe("Hextech Gauntlets", () => {
  it.each([
    ["unl-053-219", 3],
    ["ogn-271-298", 2],
    [small, 1],
    [unit, 0],
  ] as const)("reduces Equip Energy by %s's current Might", (cardId, energy) => {
    const game = setup({ board: [{ cardId: gauntlets }, { cardId }] });
    const gear = game.id("p1", gauntlets, "board"),
      host = game.id("p1", cardId, "board"),
      before = game.might(host);
    game.playerOne.power(runes.calm);
    if (energy > 0) {
      game.playerOne.energy(energy - 1);
      game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[host]] });
      game.playerOne.energy(1);
    }
    game.playerOne.activate(gear, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.might(host)).toBe(before + 3);
  });
  it("uses buffs and other Equipment in the chosen unit's current Might", () => {
    const game = setup({
      board: [{ cardId: gauntlets }, { cardId: gauntlets }, { cardId: small, buff: 1 }],
    });
    const host = game.id("p1", small, "board");
    for (const gear of game.ids("p1", gauntlets, "board")) equip(game, gear, host);
    expect(game.might(host)).toBe(9);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("still requires one Power of any domain and a friendly unit", () => {
    const game = setup(
      { board: [{ cardId: gauntlets }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const card = game.id("p1", gauntlets, "board"),
      host = game.id("p1", unit, "board");
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, targets: [[host]] });
    game.playerOne.power(runes.mind);
    game.playerOne.expectFailure({
      type: "activate",
      card,
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
    game.playerOne.activate(card, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
  });
  it("does not recalculate the paid discount after a response lowers Might", () => {
    const frigid = "sfd-066-221";
    const game = setup({ board: [{ cardId: gauntlets }, { cardId: unit }] }, { hand: [frigid] });
    const card = game.id("p1", gauntlets, "board"),
      host = game.id("p1", unit, "board");
    game.playerOne.power(runes.body);
    game.playerOne.activate(card, 0, { targets: [[host]] });
    play(game, frigid, [[host]], "p2");
    expect(game.card(card).attachedTo?.id).toBe(host);
    expect(game.might(host)).toBe(5);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not refund costs when the chosen unit leaves before attachment", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: gauntlets }, { cardId: small }] });
    const card = game.id("p1", gauntlets, "board"),
      host = game.id("p1", small, "board");
    game.playerOne.energy(1);
    game.playerOne.power(runes.body);
    game.playerOne.activate(card, 0, { targets: [[host]] });
    expect(game.playerOne.state.energy).toBe(0);
    play(game, retreat, [[host]]);
    expect(game.card(card).attachedTo).toBeUndefined();
    expect(game.card(host).zone).toBe("hand");
  });
  it.each([0, 1])("draws only at three or more excess damage (defender buff %i)", (buff) => {
    const game = setup(
      { board: [{ cardId: gauntlets }, { cardId: unit }] },
      { board: [{ cardId: unit, buff, location: "battlefield:0" }] },
    );
    const host = game.id("p1", unit, "board");
    equip(game, game.id("p1", gauntlets, "board"), host);
    combat(game, [host]);
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(buff ? 0 : 1);
  });
  it("each attached copy draws, but equipment on a non-conquering unit does not", () => {
    const game = setup(
      {
        board: [
          { cardId: gauntlets },
          { cardId: gauntlets },
          { cardId: gauntlets },
          { cardId: unit },
          { cardId: unit },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const [attacker, base] = game.ids("p1", unit, "board"),
      [first, second, third] = game.ids("p1", gauntlets, "board");
    equip(game, first, attacker);
    equip(game, second, attacker);
    equip(game, third, base);
    combat(game, [attacker]);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(2);
  });
  it("does not draw from conquering an empty battlefield", () => {
    const game = setup({ board: [{ cardId: gauntlets }, { cardId: unit }] });
    const host = game.id("p1", unit, "board");
    equip(game, game.id("p1", gauntlets, "board"), host);
    combat(game, [host]);
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
  });
  it.each([
    ["sfd-099-221", 1],
    ["sfd-008-221", 0],
  ] as const)("Weaponmaster on %s uses its receiving unit's Might", (master, energy) => {
    const game = setup({ hand: [master], board: [{ cardId: gauntlets }] });
    play(game, master);
    const gear = game.id("p1", gauntlets, "board"),
      host = game.id("p1", master, "board");
    game.playerOne.chooseTargets([[gear]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy, power: 0 } }],
    });
    if (energy) {
      game.playerOne.expectFailure({ type: "payEquip", pay: true, ability: 0 });
      game.playerOne.energy(energy);
    }
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(host);
    expect(game.state.events.filter((e) => e.type === "equipped")).toHaveLength(0);
  });
  it("preserves zero-Energy Equip suggestions and JSON continuation", () => {
    const game = setup({ board: [{ cardId: gauntlets }, { cardId: unit }] });
    game.playerOne.power(runes.chaos);
    const action = {
      type: "activate" as const,
      card: game.id("p1", gauntlets, "board"),
      ability: 0,
      targets: [[game.id("p1", unit, "board")]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
  });
  it("Weaponmaster can move attached Gauntlets and discounts using the new holder", () => {
    const master = "sfd-099-221";
    const game = setup({ hand: [master], board: [{ cardId: gauntlets }, { cardId: unit }] });
    const gear = game.id("p1", gauntlets, "board"),
      old = game.id("p1", unit, "board");
    equip(game, gear, old);
    play(game, master);
    game.playerOne.chooseTargets([[gear]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 1, power: 0 } }],
    });
    game.playerOne.energy(1);
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    const host = game.id("p1", master, "board");
    expect(game.card(gear).attachedTo?.id).toBe(host);
    expect(game.might(old)).toBe(4);
    expect(game.might(host)).toBe(5);
  });
});

describe("Bashful Bloom", () => {
  it.each([0, 1, 3, 4, 5])(
    "discounts for %i friendly Temporary units and floors Energy at zero",
    (count) => {
      const game = setup({
        legend: bloom,
        board: Array.from({ length: count }, () => ({ cardId: sprite })),
      });
      const legend = game.id("p1", bloom),
        cost = Math.max(0, 4 - count),
        action = { type: "activate" as const, card: legend, ability: 0 };
      if (cost) {
        game.playerOne.energy(cost - 1);
        game.playerOne.expectFailure(action);
        game.playerOne.energy(1);
      }
      game.act("p1", action);
      expect(game.card(legend).ready).toBe(false);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.ids("p1", sprite, "board")).toHaveLength(count + 1);
      const token = game.card(game.ids("p1", sprite, "board").at(-1)!);
      expect(token).toMatchObject({ ready: true, location: "p1:base" });
      expect(might(game.state, token)).toBe(3);
      expect(keyword(game.state, token, "temporary")).toBe(1);
      game.playerOne.expectFailure(action);
    },
  );
  it("counts non-token Temporary units and excludes enemies and ordinary tokens", () => {
    const game = setup(
      { legend: bloom, board: [{ cardId: "unl-081-219" }, { cardId: "ogn-271-298" }] },
      { board: [{ cardId: sprite }] },
    );
    game.playerOne.energy(2);
    const action = { type: "activate" as const, card: game.id("p1", bloom), ability: 0 };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
  });
  it("still counts Temporary when LeBlanc prevents its trigger", () => {
    const game = setup({
      legend: bloom,
      board: [
        { cardId: "unl-090-219", location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
      ],
    });
    expect(keyword(game.state, game.card(game.id("p1", sprite, "board")), "temporary")).toBe(1);
    game.playerOne.energy(2);
    const action = { type: "activate" as const, card: game.id("p1", bloom), ability: 0 };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("locks its discount before responses remove the Temporary units", () => {
    const game = setup({ legend: bloom, hand: [retreat], board: [{ cardId: sprite }] });
    game.playerOne.energy(3);
    game.playerOne.activate(game.id("p1", bloom), 0);
    play(game, retreat, [[game.id("p1", sprite, "board")]]);
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
    expect(game.card(game.id("p1", bloom)).ready).toBe(false);
  });
  it("kills the created Sprite at its controller's next Beginning before another activation", () => {
    const game = setup({ legend: bloom });
    game.playerOne.energy(4);
    game.playerOne.activate(game.id("p1", bloom), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", sprite, "board")).toHaveLength(0);
    expect(game.card(game.id("p1", bloom)).ready).toBe(true);
    game.playerOne.energy(3);
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", bloom), ability: 0 });
  });
  it("offers the free activation and preserves its result through JSON continuation", () => {
    const game = setup({
      legend: bloom,
      board: Array.from({ length: 4 }, () => ({ cardId: sprite })),
    });
    const action = { type: "activate" as const, card: game.id("p1", bloom), ability: 0 };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
  });
});
