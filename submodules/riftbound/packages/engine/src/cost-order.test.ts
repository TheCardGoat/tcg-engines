import { describe, expect, it } from "vitest";
import type { CardCost, Trigger } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Action, GameState, PlayerId, PlayerFixture, CostPaymentStep } from "./index.ts";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  rune = "ogn-126-298",
  spell = "ogn-029-298";
function fixture(
  costs: readonly CardCost[],
  extra: Partial<Trigger> = {},
  board: PlayerFixture["board"] = [],
  victimDamage = 0,
) {
  const game = new RiftboundTestEngine({
    p1: {
      hand: [unit, spell],
      board: [
        { cardId: unit },
        { cardId: small, buff: 1 },
        ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ...board,
      ],
    },
  });
  game.playerOne.energy(4);
  let state = game.state;
  const host = game.id("p1", unit, "board"),
    victim = game.id("p1", small, "board"),
    discard = game.id("p1", spell, "hand");
  state.cards[victim].damage = victimDamage;
  state.cards[host].grantedTriggers = [
    {
      event: "play",
      scope: "friendly",
      cardCosts: costs,
      effects: [{ type: "draw", amount: 1 }],
      ...extra,
    },
  ];
  const act = (action: Action, player: PlayerId = state.prompt?.player ?? state.priority) => {
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  };
  const settle = () => {
    for (let i = 0; i < 100; i++) {
      if (state.prompt?.type === "orderTriggers")
        act({ type: "orderTriggers", ids: state.prompt.ids });
      else if (state.prompt || !state.chain.length) return;
      else act({ type: "pass" });
    }
    throw new Error("Unsettled fixture");
  };
  act({ type: "play", card: game.id("p1", unit, "hand") });
  settle();
  return {
    host,
    victim,
    discard,
    get state() {
      return state;
    },
    act,
    settle,
    restore: (saved: GameState) => {
      state = saved;
    },
  };
}
const returned: CardCost = { type: "return", amount: 1, kinds: ["unit"], other: true };
const discarded: CardCost = { type: "discard", amount: 1 };
const killed: CardCost = { type: "kill", amount: 1, kinds: ["unit"], other: true };
const recycled: CardCost = { type: "recycle", amount: 1, kinds: ["unit"] };
describe("ordered non-resource costs", () => {
  // Finalization is atomic: cleanup waits for all costs, then precedes priority.
  // https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
  it("can spend a damaged unit's buff and return it before any lethal cleanup", () => {
    const game = fixture([{ type: "spendBuff", amount: 1 }, returned], {}, [], 2);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [game.victim]],
      costOrder: [0, 1],
    });
    expect(game.state.cards[game.victim]).toMatchObject({ zone: "hand", buff: 0, damage: 0 });
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === game.victim)).toEqual(
      [],
    );
    expect(game.state.chain).toHaveLength(1);
  });
  it("can spend the buff before paying a kill cost with the now-lethal unit", () => {
    const game = fixture([{ type: "spendBuff", amount: 1 }, killed], {}, [], 2);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [game.victim]],
      costOrder: [0, 1],
    });
    expect(game.state.cards[game.victim].zone).toBe("trash");
    expect(
      game.state.events.filter((e) => e.type === "killed" && e.card === game.victim),
    ).toHaveLength(1);
    expect(game.state.chain).toHaveLength(1);
  });
  it("rolls back the whole finalization when a later cost cannot be paid", () => {
    const game = fixture([{ type: "spendBuff", amount: 1 }, returned], {}, [], 2),
      before = game.state;
    expect(
      applyAction(before, "p1", {
        type: "chooseTargets",
        targets: [],
        costs: [[game.victim], [game.victim]],
        costOrder: [1, 0],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    expect(game.state.cards[game.victim]).toMatchObject({ zone: "board", damage: 2, buff: 1 });
  });
  it("runs lethal cleanup after all trigger costs but before its draw can resolve", () => {
    const game = fixture([{ type: "spendBuff", amount: 1 }], {}, [], 2);
    game.act({ type: "chooseTargets", targets: [], costs: [[game.victim]] });
    expect(game.state.cards[game.victim].zone).toBe("trash");
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "draw")).toEqual([]);
    game.settle();
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("suspends a replacement inside finalization without cleaning up another lethal cost object", () => {
    const game = fixture(
        [{ type: "spendBuff", amount: 1 }, killed, returned],
        {},
        [{ cardId: "ogn-068-298" }, { cardId: "ogn-077-298" }, { cardId: "sfd-173-221" }],
        2,
      ),
      other = Object.values(game.state.cards).find(
        (card) => card.zone === "board" && card.cardId === "ogn-068-298",
      )!;
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [other.id], [game.victim]],
      costOrder: [0, 1, 2],
    });
    expect(game.state.prompt?.type).toBe("deathReplacement");
    expect(game.state.cards[game.victim]).toMatchObject({ zone: "board", damage: 2, buff: 0 });
    const saved = JSON.parse(JSON.stringify(game.state)),
      prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Missing replacement choice");
    expect(applyAction(game.state, "p1", { type: "pass" }).ok).toBe(false);
    const action = {
      type: "chooseDeathReplacement" as const,
      unit: other.id,
      replacement: prompt.options[0].id,
    };
    const resumed = applyAction(saved, "p1", action);
    game.act(action);
    expect(resumed.state).toEqual(game.state);
    expect(game.state.cards[game.victim]).toMatchObject({ zone: "hand", damage: 0, buff: 0 });
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === game.victim)).toEqual(
      [],
    );
  });
  it.each([undefined, [0, 1], [1, 0]] as (CostPaymentStep[] | undefined)[])(
    "pays independent kill/discard costs in the requested order %j",
    (costOrder) => {
      const game = fixture([killed, discarded]);
      game.act({
        type: "chooseTargets",
        targets: [],
        costs: [[game.victim], [game.discard]],
        costOrder,
      });
      expect(
        game.state.events
          .filter((e) => ["killed", "discarded"].includes(e.type))
          .map((e) => e.type),
      ).toEqual(costOrder?.[0] === 1 ? ["discarded", "killed"] : ["killed", "discarded"]);
      game.settle();
      expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
    },
  );
  it("can return a unit before discarding that newly returned card", () => {
    const game = fixture([discarded, returned]),
      action: Action = {
        type: "chooseTargets",
        targets: [],
        costs: [[game.victim], [game.victim]],
        costOrder: [1, 0],
      };
    expect(applyAction(game.state, "p1", { ...action, costOrder: [0, 1] }).ok).toBe(false);
    game.act(action);
    game.settle();
    expect(game.state.cards[game.victim].zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "discarded").map((e) => e.card)).toEqual([
      game.victim,
    ]);
  });
  it("can return an ability source, then discard its new hand incarnation", () => {
    const game = fixture([discarded, { type: "return", amount: 1, self: true }]);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.host], [game.host]],
      costOrder: [1, 0],
    });
    game.settle();
    expect(game.state.cards[game.host].zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("can kill a unit before recycling it from the trash", () => {
    const game = fixture([recycled, killed]);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [game.victim]],
      costOrder: [1, 0],
    });
    expect(game.state.cards[game.victim].zone).toBe("deck");
    game.settle();
  });
  it("suggests a sequence that needs an earlier payment to make the next card eligible", () => {
    const game = fixture([discarded, returned]);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "chooseTargets",
        costs: [[game.victim], [game.victim]],
        costOrder: [1, 0],
      }),
    );
  });
  it("rejects missing, duplicate, fractional, and unknown payment steps atomically", () => {
    const game = fixture([killed, discarded]),
      before = game.state;
    for (const costOrder of [
      [],
      [0],
      [0, 0],
      [0, 1, 2],
      [0, 1.5],
      [0, "exhaust"],
    ] as CostPaymentStep[][]) {
      const result = applyAction(before, "p1", {
        type: "chooseTargets",
        targets: [],
        costs: [[game.victim], [game.discard]],
        costOrder,
      });
      expect(result.ok).toBe(false);
      expect(result.state).toEqual(before);
    }
  });
  it("does not spend the same buff twice across separate costs", () => {
    const buff: CardCost = { type: "spendBuff", amount: 1 };
    const game = fixture([buff, buff]),
      before = game.state;
    for (const costOrder of [
      [0, 1],
      [1, 0],
    ])
      expect(
        applyAction(before, "p1", {
          type: "chooseTargets",
          targets: [],
          costs: [[game.victim], [game.victim]],
          costOrder,
        }).ok,
      ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("snapshots Might at the selected payment point", () => {
    const game = fixture(
      [
        { type: "spendBuff", amount: 1 },
        { ...killed, rememberMight: "paid" },
      ],
      { effects: [{ type: "add", energy: { paidMight: "paid" } }] },
    );
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [game.victim]],
      costOrder: [0, 1],
    });
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.players.p1.energy).toBe(2);
  });
  it("counts a replaced kill cost as paid before returning the surviving unit", () => {
    const game = fixture([returned, killed], {}, [{ cardId: "ogn-077-298" }]);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [game.victim]],
      costOrder: [1, 0],
    });
    game.settle();
    expect(game.state.cards[game.victim].zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "deathReplaced")).toHaveLength(1);
  });
  it("preserves payment order through a replacement choice and JSON continuation", () => {
    const game = fixture([returned, killed], {}, [
      { cardId: "ogn-077-298" },
      { cardId: "sfd-173-221" },
    ]);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.victim], [game.victim]],
      costOrder: [1, 0],
    });
    expect(game.state.prompt?.type).toBe("deathReplacement");
    game.restore(JSON.parse(JSON.stringify(game.state)));
    const prompt = game.state.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement");
    game.act({
      type: "chooseDeathReplacement",
      unit: game.victim,
      replacement: prompt.options[0].id,
    });
    game.settle();
    expect(game.state.cards[game.victim].zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("source exhaustion is an explicit step and cannot exhaust a departed incarnation", () => {
    const game = fixture([{ type: "kill", amount: 1, self: true }], { exhaust: true }),
      before = game.state;
    expect(
      applyAction(before, "p1", {
        type: "chooseTargets",
        targets: [],
        costs: [[game.host]],
        costOrder: [0, "exhaust"],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.act({
      type: "chooseTargets",
      targets: [],
      costs: [[game.host]],
      costOrder: ["exhaust", 0],
    });
    game.settle();
    expect(game.state.cards[game.host].zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("does not omit an optional cost slot from an explicit permutation", () => {
    const game = fixture([{ ...discarded, optional: true }, returned]);
    expect(
      applyAction(game.state, "p1", {
        type: "chooseTargets",
        targets: [],
        costs: [[], [game.victim]],
        costOrder: [1],
      }).ok,
    ).toBe(false);
    game.act({ type: "chooseTargets", targets: [], costs: [[], [game.victim]], costOrder: [1, 0] });
    game.settle();
    expect(game.state.cards[game.victim].zone).toBe("hand");
  });
});
it("Malzahar can exhaust before sacrificing himself, but not afterward", () => {
  const id = "ogn-113-298",
    game = new RiftboundTestEngine({ p1: { board: [{ cardId: id }] } }),
    source = game.id("p1", id);
  game.playerOne.expectFailure({
    type: "activate",
    card: source,
    ability: 0,
    costs: [[source]],
    costOrder: [0, "exhaust"],
  });
  game.playerOne.activate(source, 0, { costs: [[source]], costOrder: ["exhaust", 0] });
  game.resolveChain();
  expect(game.card(source).zone).toBe("trash");
  expect(game.playerOne.state.power.universal).toBe(2);
});

it("normal card plays validate the explicit non-resource payment order", () => {
  const patron = "ogn-208-298",
    game = new RiftboundTestEngine({
      p1: {
        hand: [patron],
        board: [{ cardId: unit }, ...Array.from({ length: 4 }, () => ({ cardId: rune }))],
      },
    }),
    victim = game.id("p1", unit);
  game.playerOne.energy(4);
  const card = game.id("p1", patron, "hand");
  game.playerOne.expectFailure({ type: "play", card, costs: [[victim]], costOrder: [] });
  game.playerOne.play(card, { costs: [[victim]], costOrder: [0] });
  expect(game.card(victim).zone).toBe("trash");
  expect(game.card(card).zone).toBe("board");
});
