import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  repeated = false,
) {
  const card = getGameplayCard(cardId),
    extra = repeated ? card.behavior?.repeat?.[0].cost : undefined;
  game.asPlayer(player).energy(card.cost.energy + (extra?.energy ?? 0));
  if (card.cost.power) game.asPlayer(player).power(runes[card.cost.domains[0]], card.cost.power);
  if (extra?.power) game.asPlayer(player).power(runes[extra.domains[0] ?? "body"], extra.power);
}
function bargain(repeated = false) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["sfd-034-221", "ogn-064-298"],
        board: [
          ...runeBoard(8),
          { cardId: "ogn-219-298" },
          { cardId: "ogn-098-298" },
          { cardId: "ogn-098-298" },
          { cardId: "ogs-014-024" },
          { cardId: "ogn-113-298" },
        ],
      },
      p2: { hand: ["sfd-136-221"], board: runeBoard(8) },
    },
    fields,
  );
  const original = game.id("p1", "sfd-034-221"),
    unit = game.id("p1", "ogn-219-298", "board"),
    counter = game.id("p2", "sfd-136-221");
  fund(game, "sfd-034-221");
  game.playerOne.play(original, { targets: [[unit]] });
  game.pass();
  fund(game, "sfd-136-221", "p2", repeated);
  game.playerTwo.play(counter, {
    targets: repeated ? [[original], [original]] : [[original]],
    repeat: repeated ? [0] : [],
  });
  game.settle({ triggerOrder: "listed" });
  return { game, original, unit, counter };
}

describe("Hard Bargain and payments during resolution", () => {
  it("offers its target's controller the payment, and declining counters the spell", () => {
    const { game, original, unit } = bargain();
    expect(game.state.prompt).toMatchObject({
      type: "effectPayment",
      player: "p1",
      cost: { energy: 2, power: 0 },
    });
    expect(projectGame(game.state, "p1").prompt).toMatchObject({
      type: "effectPayment",
      cost: { energy: 2 },
    });
    expect(game.attempt("p2", { type: "payEffect", pay: false })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual({ type: "payEffect", pay: false });
    game.playerOne.payEffect(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(original).zone).toBe("trash");
    expect(game.might(unit)).toBe(4);
    expect(game.playerOne.state.played).toBe(0);
  });

  it("permits runes and immediate Add reactions, then continues the original spell", () => {
    const { game, original, unit } = bargain();
    const item = game.state.resolution!.item.id;
    expect(game.attempt("p1", { type: "payEffect", pay: true })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.energy(1);
    game.playerOne.activate(game.id("p1", "ogn-098-298"), 0);
    expect(game.state.prompt?.type).toBe("effectPayment");
    expect(game.state.resolution!.item.id).toBe(item);
    expect(suggestedActions(game.state, "p1")).toContainEqual({ type: "payEffect", pay: true });
    game.playerOne.payEffect(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(original).zone).toBe("trash");
    expect(game.might(unit)).toBe(6);
    expect(game.playerOne.state.played).toBe(1);
  });

  it("does not allow ordinary reactions, passing, or Action Add abilities during payment", () => {
    const { game, counter, unit } = bargain();
    for (const action of [
      { type: "pass" as const },
      { type: "play" as const, card: game.id("p1", "ogn-064-298"), targets: [[counter]] },
      {
        type: "activate" as const,
        card: game.id("p1", "ogn-113-298"),
        ability: 0,
        costs: [[unit]],
      },
    ])
      expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
  });

  it("spell-only Energy cannot pay a cost inside resolving instructions", () => {
    const { game } = bargain();
    game.playerOne.activate(game.id("p1", "ogs-014-024"), 0);
    expect(game.playerOne.state.spellEnergy).toBe(2);
    expect(game.attempt("p1", { type: "payEffect", pay: true })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.energy(2);
    game.playerOne.payEffect(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.spellEnergy).toBe(2);
  });

  it.each([false, true])(
    "a repeated Hard Bargain requires another payment after the first (second paid = %s)",
    (second) => {
      const { game, unit } = bargain(true);
      game.playerOne.energy(4);
      game.playerOne.payEffect(true);
      expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p1" });
      expect(game.playerOne.state.energy).toBe(2);
      game.playerOne.payEffect(second);
      game.settle({ triggerOrder: "listed" });
      expect(game.might(unit)).toBe(second ? 6 : 4);
      expect(game.playerOne.state.energy).toBe(second ? 0 : 2);
    },
  );

  it("countering on the first execution does not ask for a second payment on a missing spell", () => {
    const { game, original } = bargain(true);
    game.playerOne.payEffect(false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(original).zone).toBe("trash");
    expect(game.state.events.filter((event) => event.type === "effectPayment")).toHaveLength(1);
  });

  it("different repeated targets can require different players to pay", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-034-221"], board: [...runeBoard(8), { cardId: "ogn-219-298" }] },
        p2: {
          hand: ["sfd-034-221", "sfd-136-221"],
          board: [...runeBoard(8), { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const a = game.id("p1", "sfd-034-221"),
      b = game.id("p2", "sfd-034-221");
    fund(game, "sfd-034-221");
    game.playerOne.play(a, { targets: [[game.id("p1", "ogn-219-298", "board")]] });
    game.pass();
    fund(game, "sfd-034-221", "p2");
    game.playerTwo.play(b, { targets: [[game.id("p2", "ogn-219-298", "board")]] });
    fund(game, "sfd-136-221", "p2", true);
    game.playerTwo.play(game.id("p2", "sfd-136-221"), { repeat: [0], targets: [[a], [b]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.player).toBe("p1");
    game.playerOne.payEffect(false);
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.energy(2);
    game.playerTwo.payEffect(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(game.id("p1", "ogn-219-298", "board"))).toBe(4);
    expect(game.might(game.id("p2", "ogn-219-298", "board"))).toBe(6);
  });

  it("serializes the payment window and resumes exactly", () => {
    const { game } = bargain(true);
    game.playerOne.energy(2);
    const before = game.state,
      action = { type: "payEffect" as const, pay: true };
    const replay = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    expect(game.state.prompt?.type).toBe("effectPayment");
  });
});

describe("Temptation movement restrictions", () => {
  it("requires a unit with the moved unit's controller at the destination", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-129-221"],
          board: [...runeBoard(8), { cardId: "ogn-219-298", location: "battlefield:1" }],
        },
        p2: {
          board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const [unit] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-129-221");
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-129-221"),
      targets: [[unit]],
      destinations: ["battlefield:0" as const],
    };
    expect(game.attempt("p1", { ...action, destinations: ["battlefield:1"] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "moved", actor: "p1", player: "p2", card: unit }),
    );
  });

  it("an empty base is not an eligible destination", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-129-221"], board: runeBoard(8) },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fund(game, "sfd-129-221");
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", "sfd-129-221"),
        targets: [[game.id("p2", "ogn-219-298", "board")]],
        destinations: ["p2:base"],
      }),
    ).toMatchObject({ ok: false, state: game.state });
  });

  it("allows a base occupied by a friendly unit of the moved unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-129-221"], board: runeBoard(8) },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0", ready: false },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const [unit] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-129-221");
    game.playerOne.play(game.id("p1", "sfd-129-221"), {
      targets: [[unit]],
      destinations: ["p2:base"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ location: "p2:base", ready: false });
  });

  it("negates movement if the required destination occupant leaves in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-129-221"], board: runeBoard(8) },
        p2: {
          hand: ["ogn-104-298"],
          board: [
            ...runeBoard(8),
            { cardId: "ogn-219-298", location: "battlefield:1" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [unit, anchor] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-129-221");
    game.playerOne.play(game.id("p1", "sfd-129-221"), {
      targets: [[unit]],
      destinations: ["battlefield:0"],
    });
    game.pass();
    fund(game, "ogn-104-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-104-298"), { targets: [[anchor]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(anchor).zone).toBe("hand");
    expect(game.card(unit).location).toBe("battlefield:1");
    expect(game.state.events.some((event) => event.type === "moved" && event.card === unit)).toBe(
      false,
    );
  });

  it("Repeated movement uses independent preselected destinations", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-129-221"], board: runeBoard(8) },
        p2: {
          board: [
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const [unit] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-129-221", "p1", true);
    game.playerOne.play(game.id("p1", "sfd-129-221"), {
      repeat: [0],
      targets: [[unit], [unit]],
      destinations: ["battlefield:0", "battlefield:1"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).location).toBe("battlefield:1");
    expect(
      game.state.events
        .filter((event) => event.type === "moved" && event.card === unit)
        .map((event) => event.location),
    ).toEqual(["battlefield:0", "battlefield:1"]);
  });
});

describe("Thwonk attacking-unit targets", () => {
  it("rejects units outside combat and defenders, but can stun the caster's own attackers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-040-221"],
          board: [
            ...runeBoard(8),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const [a, b, outside] = game.ids("p1", "ogn-219-298", "board"),
      defender = game.id("p2", "ogn-088-298");
    fund(game, "sfd-040-221", "p1", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-040-221"),
      repeat: [0],
      targets: [[a], [b]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.move([a, b], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    for (const target of [outside, defender])
      expect(game.attempt("p1", { ...action, targets: [[a], [target]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(a).stunned).toBe(true);
    expect(game.card(b).stunned).toBe(true);
    expect(game.card(defender).stunned).toBe(false);
  });

  it("a unit that leaves combat before resolution is no longer a legal stun target", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-040-221", "ogs-011-024"],
          board: [...runeBoard(8), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([unit], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    fund(game, "sfd-040-221");
    game.playerOne.play(game.id("p1", "sfd-040-221"), { targets: [[unit]] });
    fund(game, "ogs-011-024");
    game.playerOne.play(game.id("p1", "ogs-011-024"), { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ location: "p1:base", stunned: false });
  });
});
