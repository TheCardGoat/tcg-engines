import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const academy = "rad-157-167",
  market = "rad-158-167",
  sanctum = "rad-159-167",
  unit = "ogn-219-298",
  hidden = "ogn-083-298",
  gold = "sfd-t03",
  recruit = "ven-t04",
  vengeance = "ogn-229-298",
  offer = "rad-101-167";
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
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, fields = [academy, "ogn-278-298"]) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(g, id, player);
  g.asPlayer(player).play(g.id(player, id, "hand"), { targets });
  g.settle({ triggerOrder: "listed" });
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
function finishCombat(g: RiftboundTestEngine) {
  for (let i = 0; i < 100 && (g.state.chain.length || g.state.showdown || g.state.prompt); i++) {
    const p = g.state.prompt;
    if (p?.type === "orderTriggers") g.asPlayer(p.player).orderTriggers(p.ids);
    else if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(`Unexpected ${p.type}`);
    else g.pass();
  }
}
describe("Bandle Scouts' Academy", () => {
  it("plays exhausted Gold at base on each successful hide, without granting a same-turn activation", () => {
    const g = setup({
      hand: [hidden, hidden, hidden],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: "rad-108-167", location: "battlefield:0" },
      ],
    });
    const cards = g.ids("p1", hidden, "hand");
    g.playerOne.power(runes.mind, 3);
    for (const card of cards.slice(0, 2)) {
      g.playerOne.hide(card, "battlefield:0");
      g.settle({ triggerOrder: "listed" });
    }
    const tokens = g.ids("p1", gold, "board");
    expect(tokens).toHaveLength(2);
    for (const card of tokens) {
      expect(g.card(card)).toMatchObject({ location: "p1:base", ready: false });
      g.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[card]] });
    }
    const before = g.state;
    g.playerOne.expectFailure({ type: "hide", card: cards[2], location: "battlefield:0" });
    expect(g.state).toEqual(before);
    end(g);
    end(g);
    g.playerOne.activate(tokens[0], 0, { costs: [[tokens[0]]] });
    expect(g.card(tokens[0]).zone).toBe("removed");
    expect(g.playerOne.state.power.universal).toBe(1);
  });
  it("does not reward hiding at another battlefield or playing from hand", () => {
    const g = setup({
      hand: [hidden, hidden],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const [first, second] = g.ids("p1", hidden, "hand");
    g.playerOne.power(runes.mind, 1);
    g.playerOne.hide(first, "battlefield:1");
    g.settle({ triggerOrder: "listed" });
    fund(g, hidden);
    g.playerOne.play(second);
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("awards Gold to the current controller rather than the battlefield owner", () => {
    const g = setup({}, { hand: [hidden], board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    g.playerTwo.power(runes.chaos, 1);
    const action = {
      type: "hide" as const,
      card: g.id("p2", hidden, "hand"),
      location: "battlefield:0" as const,
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
    expect(g.ids("p2", gold, "board")).toHaveLength(1);
    expect(g.card(g.id("p2", gold, "board"))).toMatchObject({
      location: "p2:base",
      ready: false,
    });
  });
});
describe("Black Market", () => {
  it.each(["uncontrolled", "friendly", "enemy"] as const)(
    "allows use while %s, spends any two Power, and locks at finalization",
    (control) => {
      const g = setup(
        control === "friendly" ? { board: [{ cardId: unit, location: "battlefield:0" }] } : {},
        control === "enemy" ? { board: [{ cardId: unit, location: "battlefield:0" }] } : {},
        [market, "ogn-278-298"],
      );
      g.playerOne.power(runes.fury, 1);
      g.playerOne.power(runes.mind, 1);
      const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      const before = g.playerOne.state.hand.length;
      g.act("p1", action);
      expect(g.playerOne.state.hand).toHaveLength(before);
      expect(g.playerOne.state.battlefieldAbilitiesUsed).toEqual(["battlefield:0:0"]);
      expect(g.playerOne.state.power).toMatchObject({ fury: 0, mind: 0 });
      g.playerOne.expectFailure(action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toHaveLength(before + 1);
      g.playerOne.power(runes.fury, 2);
      g.playerOne.expectFailure(action);
      expect([...suggestedActions(g.state, "p1")]).not.toContainEqual(
        expect.objectContaining(action),
      );
    },
  );
  it("does not consume usage on failed payment and permits explicit mixed payment", () => {
    const g = setup({}, {}, [market, "ogn-278-298"]);
    g.playerOne.power(runes.calm, 1);
    const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.playerOne.power(runes.order, 1);
    g.act("p1", { ...action, power: ["calm", "order"] });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("keeps each player's limit separate, rejects off-turn use, and resets for the next own turn", () => {
    const g = setup({}, {}, [market, "ogn-278-298"]);
    const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
    g.playerOne.power(runes.fury, 2);
    g.act("p1", action);
    g.pass();
    g.playerTwo.power(runes.mind, 2);
    const before = g.state;
    g.playerTwo.expectFailure(action);
    expect(g.state).toEqual(before);
    g.settle({ triggerOrder: "listed" });
    end(g);
    g.playerTwo.power(runes.mind, 2);
    g.act("p2", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerTwo.state.battlefieldAbilitiesUsed).toEqual(["battlefield:0:0"]);
    end(g);
    g.playerOne.power(runes.fury, 2);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.battlefieldAbilitiesUsed).toEqual(["battlefield:0:0"]);
  });
  it("counts separate physical battlefields independently", () => {
    const g = setup({}, {}, [market, market]);
    g.playerOne.power(runes.fury, 4);
    for (const card of ["battlefield:0", "battlefield:1"]) {
      g.playerOne.activate(card, 0);
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.playerOne.state.hand).toHaveLength(2);
    expect(g.playerOne.state.battlefieldAbilitiesUsed).toEqual([
      "battlefield:0:0",
      "battlefield:1:0",
    ]);
  });
  it("retains ordinary activation timing rather than allowing a response", () => {
    const g = setup({ hand: [hidden] }, {}, [market, "ogn-278-298"]);
    g.playerOne.power(runes.fury, 2);
    fund(g, hidden);
    g.playerOne.play(g.id("p1", hidden, "hand"));
    const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.settle({ triggerOrder: "listed" });
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(3);
  });
});
describe("Black Rose Sanctum", () => {
  it("triggers only for the first local non-token unit death each turn and resets for either turn", () => {
    const g = setup(
      {
        hand: [vengeance, vengeance],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      { hand: [vengeance] },
      [sanctum, "ogn-278-298"],
    );
    const cards = g.ids("p1", unit, "board");
    for (const card of cards.slice(0, 2)) cast(g, vengeance, [[card]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    end(g);
    cast(g, vengeance, [[cards[2]]], "p2");
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    for (const card of g.ids("p1", recruit, "board"))
      expect(g.card(card)).toMatchObject({ location: "p1:base", ready: false });
  });
  it("grants only one Recruit for simultaneous deaths of several friendly units", () => {
    const g = setup(
      {
        hand: ["unl-180-219"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      [sanctum, "ogn-278-298"],
    );
    cast(g, "unl-180-219");
    expect(g.ids("p1", unit, "trash")).toHaveLength(2);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
  it("keeps both players' simultaneous combat deaths independent of battlefield control", () => {
    const g = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
      [sanctum, "ogn-278-298"],
    );
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    finishCombat(g);
    for (const player of ["p1", "p2"] as const) {
      expect(g.ids(player, recruit, "board")).toHaveLength(1);
      expect(g.ids(player, unit, "trash")).toHaveLength(1);
    }
  });
  it("does not count token, gear, base, or distant deaths before the first qualifying death", () => {
    const g = setup(
      {
        hand: [vengeance, vengeance, vengeance, vengeance, offer],
        board: [
          { cardId: recruit, location: "battlefield:0" },
          { cardId: "rad-150-167", location: "battlefield:0" },
          { cardId: unit },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      [sanctum, "ogn-278-298"],
    );
    cast(g, vengeance, [[g.id("p1", recruit, "board")]]);
    cast(g, offer, [[g.id("p1", "rad-150-167", "board")]]);
    for (const card of g
      .ids("p1", unit, "board")
      .filter((id) => g.card(id).location !== "battlefield:0"))
      cast(g, vengeance, [[card]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(0);
    cast(g, vengeance, [[g.id("p1", unit, "board")]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
  it("uses the dying unit's controller rather than its owner", () => {
    const g = setup(
      { hand: [vengeance], board: [{ cardId: unit, owner: "p2", location: "battlefield:0" }] },
      {},
      [sanctum, "ogn-278-298"],
    );
    const card = g.id("p1", unit, "board");
    cast(g, vengeance, [[card]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    expect(g.ids("p2", recruit, "board")).toHaveLength(0);
    expect(g.playerTwo.state.trash).toContain(card);
  });
  it("keeps the first-death histories separate for different battlefield instances", () => {
    const g = setup(
      {
        hand: ["unl-180-219"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
      {},
      [sanctum, sanctum],
    );
    cast(g, "unl-180-219");
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
  });
  it("does not count a replaced death or consume the later actual death", () => {
    const g = setup(
      {
        hand: [vengeance, vengeance],
        board: [
          { cardId: "ogn-077-298" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      {},
      [sanctum, "ogn-278-298"],
    );
    const [first, second] = g.ids("p1", unit, "board");
    cast(g, vengeance, [[first]]);
    expect(g.card(first)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(g.ids("p1", recruit, "board")).toHaveLength(0);
    cast(g, vengeance, [[second]]);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
  });
});
