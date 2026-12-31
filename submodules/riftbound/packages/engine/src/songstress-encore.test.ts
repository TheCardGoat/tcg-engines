import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const song = "rad-151-167",
  encore = "rad-152-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  recruit = "ven-t04";
const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 10 }, () => ({ cardId })),
          ),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function id(g: RiftboundTestEngine, printing = song) {
  const source = g.id("p1", printing, "legend");
  return `${source}:${g.card(source).version}:playDiscount:native`;
}
function discountAction(g: RiftboundTestEngine, paid: string[], printing = song) {
  const key = id(g, printing);
  return {
    type: "play" as const,
    card: g.id("p1", encore, "hand"),
    modes: [0, 2],
    targets: [[g.id("p2", big, "board")], []],
    playDiscounts: [key],
    playDiscountPayments: { [key]: paid },
  };
}
function fund(g: RiftboundTestEngine, cardId: string) {
  const c = getGameplayCard(cardId).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0]], c.power);
}
describe("Starry-Eyed Songstress", () => {
  it.each([song, "rad-174-167"])(
    "pays the legend and three units once, reducing Energy by two: %s",
    (printing) => {
      const g = setup(
        {
          legend: printing,
          hand: [encore],
          board: Array.from({ length: 3 }, () => ({ cardId: unit })),
        },
        { board: [{ cardId: big }] },
      );
      const paid = g.ids("p1", unit, "board"),
        action = discountAction(g, paid, printing);
      g.playerOne.energy(1);
      g.playerOne.power(runes.mind);
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      for (const card of [...paid, g.id("p1", printing, "legend")])
        expect(g.card(card).ready).toBe(false);
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.playerOne.state.power.mind).toBe(0);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(g.id("p2", big, "board")).damage).toBe(2);
    },
  );
  it("can decline the additional cost and pay the full spell cost", () => {
    const g = setup(
      { legend: song, hand: [encore], board: Array.from({ length: 3 }, () => ({ cardId: unit })) },
      { board: [{ cardId: big }] },
    );
    fund(g, encore);
    const action = discountAction(g, []);
    g.playerOne.play(action.card, { modes: action.modes, targets: action.targets });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", song, "legend")).ready).toBe(true);
    expect(g.ids("p1", unit, "board").every((card) => g.card(card).ready)).toBe(true);
  });
  it("rejects incorrect, duplicate, enemy, or non-unit payments atomically", () => {
    const g = setup(
      { legend: song, hand: [encore], board: Array.from({ length: 4 }, () => ({ cardId: unit })) },
      { board: [{ cardId: big }] },
    );
    const paid = g.ids("p1", unit, "board"),
      source = g.id("p1", song, "legend");
    g.playerOne.energy(1);
    g.playerOne.power(runes.mind);
    for (const cards of [
      paid.slice(0, 2),
      paid,
      [paid[0], paid[0], paid[1]],
      [paid[0], paid[1], source],
      [paid[0], paid[1], g.id("p2", big, "board")],
    ])
      g.playerOne.expectFailure(discountAction(g, cards));
    expect(g.card(source).ready).toBe(true);
    expect(g.playerOne.state.energy).toBe(1);
  });
  it("floors Energy at zero while retaining all exhaustion costs", () => {
    const retreat = "ogn-104-298",
      g = setup({
        legend: song,
        hand: [retreat],
        board: Array.from({ length: 3 }, () => ({ cardId: unit })),
      });
    const paid = g.ids("p1", unit, "board"),
      key = id(g);
    g.playerOne.play(g.id("p1", retreat, "hand"), {
      targets: [[paid[0]]],
      playDiscounts: [key],
      playDiscountPayments: { [key]: paid },
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.card(paid[0]).zone).toBe("hand");
    expect(paid.slice(1).every((card) => !g.card(card).ready)).toBe(true);
  });
  it("exhausts the three units simultaneously and finalizes their trigger above the spell", () => {
    const inspiring = "rad-065-167",
      g = setup(
        {
          legend: song,
          hand: [encore],
          board: [{ cardId: inspiring }, { cardId: unit }, { cardId: unit }],
        },
        { board: [{ cardId: big }] },
      );
    const source = g.id("p1", inspiring, "board"),
      paid = [source, ...g.ids("p1", unit, "board")];
    g.playerOne.energy(1);
    g.playerOne.power(runes.mind);
    g.act("p1", discountAction(g, paid));
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: source } } });
    g.playerOne.chooseTargets([]);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("can use the cost again in the same turn after the legend is readied", () => {
    const royal = "sfd-039-221",
      g = setup(
        {
          legend: song,
          hand: [encore, encore, royal],
          board: Array.from({ length: 6 }, () => ({ cardId: unit })),
        },
        { board: [{ cardId: big }] },
      );
    const paid = g.ids("p1", unit, "board");
    g.playerOne.energy(1);
    g.playerOne.power(runes.mind);
    g.act("p1", discountAction(g, paid.slice(0, 3)));
    g.settle({ triggerOrder: "listed" });
    fund(g, royal);
    g.playerOne.play(g.id("p1", royal, "hand"));
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[g.id("p1", song, "legend")]]);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseOption(0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(1);
    g.playerOne.power(runes.mind);
    g.act("p1", discountAction(g, paid.slice(3)));
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", encore, "trash")).toHaveLength(2);
    expect(paid.every((card) => !g.card(card).ready)).toBe(true);
  });
});
describe("Encore", () => {
  it.each([
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ])(
    "executes the distinct pair %s,%s in printed order with independent targets and choices",
    (first, second) => {
      const modes = [first, second],
        g = setup(
          {
            hand: [encore],
            deck: [unit, "rad-123-167", unit],
            board: [{ cardId: unit, location: "battlefield:0" }],
          },
          { board: [{ cardId: big }] },
        );
      const friend = g.id("p1", unit, "board"),
        enemy = g.id("p2", big, "board"),
        top = g.playerOne.state.deck[0],
        third = g.playerOne.state.deck[2];
      const targets = modes.flatMap((mode) =>
        mode === 0 ? [[enemy]] : mode === 2 ? [[friend, enemy]] : [],
      );
      fund(g, encore);
      g.playerOne.play(g.id("p1", encore, "hand"), { modes, targets });
      g.settle({ triggerOrder: "listed" });
      let tokens = 0;
      for (let i = 0; i < 10 && g.state.prompt; i++) {
        const prompt = g.state.prompt;
        if (prompt.type === "token") {
          g.playerOne.chooseLocation(tokens++ === 0 ? "p1:base" : "battlefield:0");
        } else if (prompt.type === "inspectDeck") {
          const action = { type: "chooseCards" as const, cards: [top] };
          expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
          g.act("p1", action);
        } else throw new Error(`Unexpected ${prompt.type}`);
        g.settle({ triggerOrder: "listed" });
      }
      expect(g.card(enemy).damage).toBe(modes.includes(0) ? 2 : 0);
      expect(g.ids("p1", recruit, "board")).toHaveLength(modes.includes(1) ? 2 : 0);
      expect(g.might(friend)).toBe(modes.includes(2) ? 5 : 4);
      if (modes.includes(3)) {
        expect(g.card(top).zone).toBe("hand");
        expect(g.playerOne.state.deck[0]).toBe(third);
      }
      expect(g.state.prompt).toBeUndefined();
    },
  );
  it("requires exactly two different modes in printed order", () => {
    const g = setup({ hand: [encore] }, { board: [{ cardId: big }] });
    fund(g, encore);
    for (const modes of [[0], [0, 0], [2, 0], [0, 4], [0, 1, 2]])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", encore, "hand"),
        modes,
        targets: [[g.id("p2", big, "board")], []],
      });
  });
  it("repeats the full pair with independent targets while paying Songstress only once", () => {
    const repeater = "sfd-078-221",
      g = setup(
        {
          legend: song,
          hand: [encore],
          board: [{ cardId: repeater }, ...Array.from({ length: 3 }, () => ({ cardId: unit }))],
        },
        { board: [{ cardId: big }] },
      );
    g.playerOne.power(runes.order);
    g.playerOne.activate(g.id("p1", repeater, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    const paid = g.ids("p1", unit, "board"),
      enemy = g.id("p2", big, "board");
    g.playerOne.energy(4);
    g.playerOne.power(runes.mind, 2);
    const action = {
      ...discountAction(g, paid),
      repeat: [0],
      modes: [0, 2, 0, 2],
      targets: [[enemy], [paid[0]], [enemy], [paid[0]]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).damage).toBe(4);
    expect(g.might(paid[0])).toBe(6);
    expect(g.playerOne.state.energy).toBe(0);
    expect(paid.every((card) => !g.card(card).ready)).toBe(true);
  });
});
