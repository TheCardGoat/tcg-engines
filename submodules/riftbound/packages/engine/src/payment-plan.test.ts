import { expect, it } from "vitest";
import { RiftboundTestEngine } from "./test-engine.ts";
import { planRunePayment } from "./payment-plan.ts";
import { applyAction } from "./reducer.ts";
import type { Action, GameState } from "./types.ts";

function replay(state: GameState, actions: Action[]) {
  for (const action of actions) {
    const result = applyAction(state, "p1", action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  }
  return state;
}
function opening() {
  return new RiftboundTestEngine({
    p1: {
      hand: ["ogn-136-298"],
      board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }],
    },
  });
}

it("funds the selected play with native actions and preserves the input", () => {
  const game = opening();
  const before = game.state;
  const preserved = structuredClone(before);
  const action: Action = { type: "play", card: game.id("p1", "ogn-136-298"), location: "p1:base" };
  const plan = planRunePayment(before, "p1", action);
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions.map((step) => step.type)).toEqual(["rune", "rune", "play"]);
  expect(plan.state.players.p1.energy).toBe(0);
  expect(replay(before, plan.actions)).toEqual(plan.state);
  expect(before).toEqual(preserved);
});

it("uses existing resources without tapping extra runes", () => {
  const game = opening();
  game.playerOne.energy(2);
  const action: Action = { type: "play", card: game.id("p1", "ogn-136-298"), location: "p1:base" };
  const plan = planRunePayment(game.state, "p1", action);
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions).toEqual([action]);
});

it.each([false, true])(
  "funds matching-domain activation Power with explicit selection %s",
  (explicit) => {
    const game = new RiftboundTestEngine({
      p1: {
        board: [
          { cardId: "ogn-219-298" },
          { cardId: "unl-096-219" },
          { cardId: "ogn-126-298", ready: false },
        ],
      },
    });
    const plan = planRunePayment(game.state, "p1", {
      type: "activate",
      power: explicit ? ["body"] : undefined,
      card: game.id("p1", "unl-096-219"),
      ability: 0,
      targets: [[game.id("p1", "ogn-219-298")]],
    });
    expect(plan.status).toBe("ready");
    if (plan.status !== "ready") throw new Error(plan.reason);
    expect(plan.actions).toHaveLength(2);
    expect(plan.actions[0]).toMatchObject({ type: "rune", mode: "power" });
    expect(replay(game.state, plan.actions)).toEqual(plan.state);
  },
);

it("does not claim an incomplete funding search proves unaffordability", () => {
  const game = opening();
  expect(
    planRunePayment(
      game.state,
      "p1",
      {
        type: "play",
        card: game.id("p1", "ogn-136-298"),
        location: "p1:base",
      },
      1,
    ),
  ).toMatchObject({ status: "incomplete", probes: 1 });
});

it("rejects non-resource illegality without spending runes", () => {
  const game = opening();
  const plan = planRunePayment(game.state, "p1", { type: "play", card: "missing" });
  expect(plan).toMatchObject({ status: "unavailable", probes: 1 });
});

it("uses native spell-only Energy but does not spend it on a unit", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-058-298", "ogn-136-298"],
      board: [{ cardId: "ogs-014-024" }, { cardId: "ogn-042-298" }, { cardId: "ogn-042-298" }],
    },
  });
  game.playerOne.activate(game.id("p1", "ogs-014-024"), 0);
  game.settle({ triggerOrder: "listed" });
  expect(game.playerOne.state.spellEnergy).toBe(2);
  const spell = planRunePayment(game.state, "p1", {
    type: "play",
    card: game.id("p1", "ogn-058-298"),
    targets: [[game.id("p1", "ogs-014-024")]],
  });
  expect(spell.status).toBe("ready");
  if (spell.status !== "ready") throw new Error(spell.reason);
  expect(spell.actions.some((step) => step.type === "rune" && step.mode === "energy")).toBe(false);
  const unit = planRunePayment(game.state, "p1", {
    type: "play",
    card: game.id("p1", "ogn-136-298"),
    location: "p1:base",
  });
  expect(unit.status).toBe("ready");
  if (unit.status !== "ready") throw new Error(unit.reason);
  expect(
    unit.actions.filter((step) => step.type === "rune" && step.mode === "energy"),
  ).toHaveLength(2);
  expect(unit.state.players.p1.spellEnergy).toBe(2);
});

it("uses a resolved native discount without funding the printed cost", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-058-298", "ogn-136-298"],
      board: [
        { cardId: "ven-044-166", location: "battlefield:0" },
        ...Array.from({ length: 4 }, () => ({ cardId: "ogn-042-298" })),
      ],
    },
  });
  game.playerOne.energy(2);
  game.playerOne.play(game.id("p1", "ogn-058-298"), { targets: [[game.id("p1", "ven-044-166")]] });
  game.settle({ triggerOrder: "listed" });
  expect(game.playerOne.state.nextCardDiscounts).toEqual([
    expect.objectContaining({ energy: 2, power: 2 }),
  ]);
  const action: Action = { type: "play", card: game.id("p1", "ogn-136-298"), location: "p1:base" };
  const plan = planRunePayment(game.state, "p1", action);
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions).toEqual([action]);
});

it("does not recycle an unrelated rune before the required Power domain", () => {
  const game = new RiftboundTestEngine({
    p1: {
      board: [
        { cardId: "ogn-219-298" },
        { cardId: "unl-096-219" },
        { cardId: "ogn-042-298", ready: false },
        { cardId: "ogn-126-298", ready: false },
      ],
    },
  });
  const calm = game.id("p1", "ogn-042-298");
  const body = game.id("p1", "ogn-126-298");
  const plan = planRunePayment(game.state, "p1", {
    type: "activate",
    card: game.id("p1", "unl-096-219"),
    ability: 0,
    targets: [[game.id("p1", "ogn-219-298")]],
  });
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions.slice(0, -1)).toEqual([{ type: "rune", card: body, mode: "power" }]);
  expect(plan.state.cards[calm].zone).toBe("board");
  expect(plan.state.players.p1.power.calm ?? 0).toBe(0);
});

it("does not offer an unrefined payment when the probe budget is exhausted", () => {
  const game = opening();
  const plan = planRunePayment(
    game.state,
    "p1",
    {
      type: "play",
      card: game.id("p1", "ogn-136-298"),
      location: "p1:base",
    },
    5,
  );
  expect(plan).toMatchObject({ status: "incomplete", probes: 5 });
  expect("actions" in plan).toBe(false);
});

it("does not fund Bullet Time's deferred Power before its resolution choice", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-268-298"],
      board: Array.from({ length: 8 }, () => ({ cardId: "ogn-126-298" })),
    },
    p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
  });
  const plan = planRunePayment(game.state, "p1", {
    type: "play",
    card: game.id("p1", "ogn-268-298"),
    targets: [["battlefield:0"]],
  });
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions.some((step) => step.type === "rune" && step.mode === "power")).toBe(false);
  expect(plan.state.players.p1.power).toEqual({});
  expect(plan.state.prompt).toBeUndefined();
  let state = replay(game.state, plan.actions);
  for (let i = 0; i < 4 && !state.prompt; i++) {
    const passed = applyAction(state, state.priority, { type: "pass" });
    if (!passed.ok) throw new Error(passed.error);
    state = passed.state;
  }
  expect(state.prompt).toMatchObject({ type: "payPower", player: "p1" });
  expect(state.players.p1.power).toEqual({});
});

it.each(["ogn-229-298", "ogn-233-298"])(
  "funds matching Order Power after six Body runes for %s within the normal budget",
  (card) => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [card],
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: "ogn-126-298" })),
          ...Array.from({ length: 6 }, () => ({ cardId: "ogn-214-298" })),
        ],
      },
      p2: { board: [{ cardId: "ogn-088-298" }] },
    });
    const before = game.state;
    const preserved = structuredClone(before);
    const action: Action = {
      type: "play",
      card: game.id("p1", card),
      location: "p1:base",
      ...(card === "ogn-229-298" ? { targets: [[game.id("p2", "ogn-088-298")]] } : {}),
    };
    const plan = planRunePayment(before, "p1", action);
    expect(plan.status).toBe("ready");
    if (plan.status !== "ready") throw new Error(plan.reason);
    const recycled = plan.actions.filter((step) => step.type === "rune" && step.mode === "power");
    expect(recycled).toHaveLength(card === "ogn-229-298" ? 2 : 3);
    for (const step of recycled)
      if (step.type === "rune") expect(before.cards[step.card].cardId).toBe("ogn-214-298");
    expect(replay(before, plan.actions)).toEqual(plan.state);
    expect(before).toEqual(preserved);
  },
);

it("recycles an edge rune instead of an exhausted interior rune", () => {
  const game = new RiftboundTestEngine({
    p1: {
      board: [
        { cardId: "ogn-219-298" },
        { cardId: "unl-096-219" },
        { cardId: "ogn-126-298" },
        { cardId: "ogn-126-298", ready: false },
        { cardId: "ogn-126-298" },
      ],
    },
  });
  const runes = Object.values(game.state.cards).filter((card) => card.cardId === "ogn-126-298");
  const plan = planRunePayment(game.state, "p1", {
    type: "activate",
    card: game.id("p1", "unl-096-219"),
    ability: 0,
    targets: [[game.id("p1", "ogn-219-298")]],
  });
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions.find((step) => step.type === "rune" && step.mode === "power")).toMatchObject({
    card: runes[0]!.id,
  });
  expect(replay(game.state, plan.actions)).toEqual(plan.state);
});

it("funds Cleave during Rek'Sai's play prompt while the opponent has priority", () => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: "sfd-187-221",
      board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-007-298" }],
      deck: ["ogn-004-298", "ogn-050-298"],
    },
  });
  const unit = game.id("p1", "ogn-219-298", "board");
  game.playerOne.move([unit], "battlefield:0");
  game.pass();
  game.pass();
  game.playerOne.chooseTargets([], { payCost: true });
  game.pass();
  game.pass();
  const inspect = game.state.prompt;
  if (inspect?.type !== "inspectDeck") throw Error("Expected Rek'Sai inspection");
  const card = inspect.options[0]!;
  game.playerOne.chooseCards([card]);
  const before = game.state;
  expect(before).toMatchObject({ priority: "p2", prompt: { type: "finalizePlay", player: "p1" } });
  const plan = planRunePayment(before, "p1", { type: "play", card, targets: [[unit]] });
  if (plan.status !== "ready") throw Error(plan.reason);
  expect(plan.actions.map((step) => step.type)).toEqual(["rune", "play"]);
  expect(replay(before, plan.actions)).toEqual(plan.state);
});
