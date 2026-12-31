import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { runeBoard } from "./test-fixtures.ts";
import { findScoringAttack } from "./bot-scoring-plan.ts";
import { applyAction, inspectActionPayment } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

const forerunner = "sfd-021-221";
const poro = "ogn-210-298";
const soldier = "ogn-219-298";

it("sends both reachable attackers to break a winning hold", () => {
  const game = new RiftboundTestEngine({
    p1: {
      board: [
        { cardId: poro, location: "battlefield:0" },
        { cardId: forerunner },
        { cardId: forerunner },
      ],
    },
    p2: {
      points: 7,
      board: [
        { cardId: forerunner, location: "battlefield:1" },
        { cardId: soldier, location: "battlefield:1" },
      ],
    },
  });
  const result = findScoringAttack(game.state, "p1", applyAction);
  expect(result?.action).toEqual({
    type: "move",
    cards: game.ids("p1", forerunner, "board"),
    destination: "battlefield:1",
  });
  game.playerOne.act(result!.action);
  expect(game.settle({ showdown: true }).reason).toBe("prompt");
  game.playerOne.assignDamage([
    game.id("p2", forerunner, "board"),
    game.id("p2", soldier, "board"),
  ]);
  game.playerTwo.assignDamage(game.ids("p1", forerunner, "board"));
  expect(game.settle({ showdown: true, triggerOrder: "listed" }).reason).toBe("idle");
  expect(game.state.battlefields.map((field) => field.controller)).toEqual(["p1", "p1"]);
});

it("stages spare defenders in base before the opponent wins a split hold race", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        points: 4,
        board: [
          { cardId: forerunner, location: "battlefield:0" },
          { cardId: poro, location: "battlefield:0" },
        ],
      },
      p2: { points: 4, board: [{ cardId: soldier, location: "battlefield:1" }] },
    },
    ["sfd-209-221", "unl-215-219"],
  );
  const result = findScoringAttack(game.state, "p1", applyAction);
  expect(result?.action).toEqual({
    type: "move",
    cards: [game.id("p1", forerunner, "board")],
    destination: "p1:base",
  });
  game.playerOne.act(result!.action);
  expect(game.state.battlefields[0].controller).toBe("p1");
});

it("breaks an uncontested enemy hold with a funded Sky Splitter", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogn-014-298"],
      board: [
        { cardId: forerunner, ready: false, location: "battlefield:0" },
        ...Array.from({ length: 4 }, () => ({ cardId: "ogn-007-298" })),
      ],
    },
    p2: { points: 7, board: [{ cardId: soldier, location: "battlefield:1" }] },
  });
  const result = findScoringAttack(game.state, "p1", (state, player, action) => {
    const { result, shortfall, preferredPowerDomains } = inspectActionPayment(
      state,
      player,
      action,
    );
    return { ...result, shortfall, preferredPowerDomains };
  });
  expect(result?.paymentPlan?.at(-1)?.action.type).toBe("play");
  for (const step of result!.paymentPlan!) game.playerOne.act(step.action);
  expect(game.settle().reason).toBe("idle");
  expect(game.state.battlefields[1].controller).toBeUndefined();
});

it.each([
  { name: "Riven", legend: "rad-149-167", hand: ["unl-147-219"], extra: [] },
  {
    name: "Vex",
    legend: "unl-193-219",
    hand: [],
    extra: [{ cardId: "ven-043-166", ready: false }],
  },
])(
  "takes the winning conquest before $name spends resources on development",
  ({ legend, hand, extra }) => {
    for (const options of [
      { maxNodes: 40 },
      { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
    ]) {
      const student = "ogn-103-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend,
            points: 6,
            hand,
            board: [
              ...runeBoard(5, ["chaos", "calm"]),
              { cardId: student },
              { cardId: student },
              ...extra,
            ],
          },
        },
        ["sfd-217-221", "ogn-297-298"],
      );
      const [first, second] = game.ids("p1", student, "board");
      game.playerOne.move([first!], "battlefield:0");
      game.settle({ showdown: true, triggerOrder: "listed" });
      expect(game.state.players.p1.points).toBe(7);
      const decision = createRiftboundExpert(options)(game.state);
      expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
      expect(decision.action).toEqual({
        type: "move",
        cards: [second],
        destination: "battlefield:1",
      });
      game.playerOne.act(decision.action);
      game.settle({ showdown: true, triggerOrder: "listed" });
      expect(game.state.winner).toBe("p1");
    }
  },
);

it("Vex moves a stunned Heron and keeps enough Energy to counter Rebuke for the winning point", () => {
  const legend = "unl-193-219",
    paws = "ven-043-166",
    heron = "ven-044-166";
  const deckhand = "ogn-176-298",
    abandon = "unl-131-219",
    backOff = "unl-042-219";
  const gust = "ogn-169-298",
    rebuke = "ogn-172-298",
    chaosRune = "ogn-166-298";
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend,
        points: 6,
        hand: [deckhand, abandon],
        board: [...runeBoard(3, ["calm"]), { cardId: paws }, { cardId: heron }],
      },
      p2: { legend, hand: [backOff, gust, rebuke], board: runeBoard(3, ["calm", "chaos"]) },
    },
    ["sfd-217-221", "ogn-288-298"],
  );
  const attacker = game.id("p1", heron, "board");
  game.playerOne.move([paws], "battlefield:0").pass();
  game.playerTwo.energy(3).play(backOff, { targets: [[attacker]] });
  expect(game.settle({ showdown: true, triggerOrder: "listed" }).reason).toBe("idle");
  expect(game.card(attacker)).toMatchObject({ ready: true, stunned: true });
  expect(game.state.players.p1.points).toBe(7);

  const expert = createRiftboundExpert({ maxNodes: 40 });
  const move = expert(game.state).action;
  expect(move).toEqual({ type: "move", cards: [attacker], destination: "battlefield:1" });
  game.playerOne.act(move).pass();
  game.playerTwo
    .energy(2)
    .power(chaosRune, 2)
    .play(rebuke, { targets: [[attacker]] })
    .pass();
  const counter = game.id("p1", abandon, "hand");
  for (const kind of ["rune", "rune", "play"]) {
    const { action } = expert(game.state);
    expect(action.type).toBe(kind);
    if (kind === "play") expect(action).toMatchObject({ card: counter });
    game.playerOne.act(action);
  }
  expect(game.settle({ showdown: true }).reason).toBe("prompt");
  game.playerOne.act(expert(game.state).action); // Abandon's Predict choice.
  expect(game.settle({ showdown: true })).toEqual({ reason: "winner", winner: "p1" });
  expect(game.ids("p1", deckhand, "hand")).toHaveLength(1);
});

it("stages Riven's spare unit from a defended field while leading", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend: "rad-149-167",
        points: 2,
        board: [
          { cardId: "rad-114-167", location: "battlefield:0" },
          { cardId: "sfd-057-221", location: "battlefield:0" },
        ],
      },
      p2: { board: [{ cardId: "unl-150-219" }] },
    },
    ["sfd-209-221", "unl-215-219"],
  );
  const decision = createRiftboundExpert({ maxNodes: 40 })(game.state);
  expect(decision.action).toEqual({
    type: "move",
    cards: [game.id("p1", "sfd-057-221", "board")],
    destination: "p1:base",
  });
  game.playerOne.act(decision.action);
  expect(game.state.battlefields[0].controller).toBe("p1");
});

it("keeps Riven's weak spare defender in place when the enemy already holds the other field", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend: "rad-149-167",
        points: 4,
        board: [
          { cardId: "rad-107-167", location: "battlefield:1" },
          { cardId: "ven-044-166", location: "battlefield:1" },
        ],
      },
      p2: {
        points: 1,
        board: [
          { cardId: "rad-114-167", location: "battlefield:0", ready: false },
          { cardId: "sfd-057-221", ready: false },
        ],
      },
    },
    ["sfd-209-221", "unl-215-219"],
  );
  expect(findScoringAttack(game.state, "p1", applyAction, true)).toBeUndefined();
});

it("counts a Ganking unit only once when Riven must leave it as the sole holder", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend: "rad-149-167",
        points: 4,
        board: [
          { cardId: "rad-114-167", location: "battlefield:1" },
          { cardId: "ogn-112-298", location: "battlefield:1" },
        ],
      },
      p2: {
        points: 3,
        board: [
          { cardId: "ven-044-166", location: "battlefield:0", ready: false },
          { cardId: "ogn-136-298", ready: false },
        ],
      },
    },
    ["sfd-213-221", "rad-165-167"],
  );
  expect(findScoringAttack(game.state, "p1", applyAction, true)).toBeUndefined();
});
