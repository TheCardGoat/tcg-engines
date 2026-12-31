import { describe, expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import { paymentChoices } from "../procedures/activation/payment-choices.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  decodeGrandArchiveCommand,
  type GrandArchiveCommand,
  type GrandArchiveCostSelection,
} from "./commands.ts";
import { previewGrandArchiveCardActivation } from "./card-activation-preview.ts";
import { previewGrandArchiveAbilityActivation } from "./ability-activation-preview.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" | "activate-ability" }>;
function fixture(kind: "card" | "ability", singleObject = false) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const cost: GrandArchiveAbilityCost = {
    kind: "select-and-remove-counters",
    player: "controller",
    counter: "static",
    count: { kind: "exactly", amount: { kind: "variable", symbol: "X" } },
    ...(singleObject ? { singleObject: true } : {}),
    bindResultAs: "paid-counters",
  };
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "counter-payment-preview",
    slug: "counter-payment-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "counter-payment-preview:face:default",
        catalogId: "counter-payment-preview",
        cost: { kind: "reserve", amount: 0 },
        ...(kind === "ability"
          ? {
              speed: "slow" as const,
              typeLine: { ...fireball.layout.face.typeLine, types: ["ITEM"] as const },
            }
          : {}),
        abilities: [
          {
            id: "counterPaymentPreview-a1",
            text: "Remove X static counters: put that many paid counters on your champion.",
            ...(kind === "ability"
              ? { kind: "activated" as const, activation: "ability" as const, cost }
              : { kind: "card-resolution" as const, additionalCost: cost }),
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
            effect: {
              kind: "add-counter",
              subject: { kind: "champion", player: "controller" },
              counter: { named: "paid" },
              amount: { kind: "binding-count", binding: "paid-counters" },
            },
          },
        ],
      },
    },
  };
  const base = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        hand: kind === "card" ? [source] : [],
        field: [...(kind === "ability" ? [source] : []), woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [woodlandSquirrels] } },
  });
  const allies = base
    .player("p1")
    .cards(woodlandSquirrels)
    .map(({ objectId }) => objectId);
  const foreign = base.player("p2").card(woodlandSquirrels).objectId;
  const state = {
    ...base.state,
    objects: Object.fromEntries(
      Object.entries(base.state.objects).map(([id, object]) => [
        id,
        {
          ...object,
          counters: {
            ...object.counters,
            static: object.definitionId === woodlandSquirrels.canonicalId ? 40 : 0,
          },
        },
      ]),
    ),
  };
  const game = GrandArchiveTestEngine.fromState(base.program, state);
  const sourceId = game.player("p1").card(source).objectId;
  const championId = game.player("p1").card(spiritOfFire).objectId;
  const command: Command = {
    ...(kind === "card"
      ? {
          move: "activate-card" as const,
          cardId: sourceId,
          costPaymentOrders: [{ path: [], order: [0, 1] }],
        }
      : { move: "activate-ability" as const, sourceId, abilityId: "counterPaymentPreview-a1" }),
    variables: { X: 32 },
  };
  const preview = (selection?: GrandArchiveCostSelection) => {
    const draft = { ...command, ...(selection ? { costSelections: [selection] } : {}) };
    const request = {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
    };
    return draft.move === "activate-card"
      ? previewGrandArchiveCardActivation(game.program, game.state, { ...request, command: draft })
      : previewGrandArchiveAbilityActivation(game.program, game.state, {
          ...request,
          command: draft,
        });
  };
  return { game, command, allies, foreign, championId, preview };
}

it.each([false, true])(
  "enumerates each valid allocation once within the contribution budget (single object: %s)",
  (single) => {
    const { game, preview, allies, championId } = fixture("ability", single);
    const original = structuredClone(game.state);
    const step = preview().paymentSteps.at(-1);
    if (step?.kind !== "cost-selection" || step.cost.kind !== "select-and-remove-counters")
      throw new Error("Missing counter payment");
    const cost = { ...step.cost, count: { kind: "exactly" as const, amount: 32 } };
    const evaluation = {
      program: game.program,
      state: game.state,
      controllerId: game.player("p1").id,
      bindings: {},
    };
    const { choices, exhaustive } = paymentChoices(cost, evaluation, 256);
    expect(exhaustive).toBe(true);
    expect(choices).toHaveLength(single ? 2 : 33);
    const balances = choices.map((choice) => {
      const verified = preview(choice.costSelections?.[0]);
      if (verified.status !== "ready") throw new Error("Unplayable counter allocation");
      const copy = GrandArchiveTestEngine.fromState(game.program, original);
      copy.player("p1").execute(verified.command);
      copy.resolveStackUntilChoice();
      expect(copy.state.objects[championId]!.counters["named:paid"]).toBe(32);
      return copy.state.objects[allies[0]!]!.counters.static;
    });
    expect(new Set(balances)).toEqual(
      new Set(single ? [8, 40] : Array.from({ length: 33 }, (_, i) => i + 8)),
    );
    const limited = paymentChoices(cost, evaluation, 32);
    expect(limited.exhaustive).toBe(single);
    expect(limited.choices).toHaveLength(single ? 2 : 31);
    const impossible = { ...cost, count: { kind: "exactly" as const, amount: single ? 41 : 81 } };
    expect(paymentChoices(impossible, evaluation, 256)).toEqual({ choices: [], exhaustive: true });
    expect(game.state).toEqual(original);
  },
);

describe.each(["card", "ability"] as const)("native %s counter payments", (kind) => {
  it("previews current per-object limits and accepts a compact 32-counter allocation with the same bindings as repeated IDs", () => {
    const { game, command, allies, championId, preview } = fixture(kind);
    const before = structuredClone(game.state);
    const missing = preview();
    expect(missing.status).toBe("incomplete");
    expect(missing.paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      allowRepeated: true,
      minimum: 32,
      maximum: 32,
      counterAmounts: allies.map((objectId) => ({ objectId, maximum: 40 })),
    });
    const selection: GrandArchiveCostSelection = {
      kind: "counter-allocation",
      allocations: allies.map((objectId) => ({ objectId, amount: 16 })),
    };
    const ready = preview(selection);
    expect(ready.status).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error("Expected allocation");
    const { move, ...payload } = ready.command;
    const decoded = decodeGrandArchiveCommand(move, JSON.parse(JSON.stringify(payload)));
    expect(decoded).toEqual(ready.command);
    if (!decoded) throw new Error("Expected decoded allocation");
    const allocationResult = game.player("p1").execute(decoded);
    const repeated = GrandArchiveTestEngine.fromState(game.program, before);
    const listResult = repeated.player("p1").execute({
      ...command,
      costSelections: [allies.flatMap((id) => Array.from({ length: 16 }, () => id))],
    });
    expect(allocationResult.events).toEqual(listResult.events);
    game.resolveStackUntilChoice();
    expect(game.state.objects[championId]!.counters["named:paid"]).toBe(32);
    expect(allies.map((id) => game.state.objects[id]!.counters.static)).toEqual([24, 24]);
  });
  it("rejects out-of-balance, foreign, duplicate and incorrect-total allocations atomically", () => {
    const { game, allies, foreign, preview } = fixture(kind);
    const before = structuredClone(game.state);
    for (const allocations of [
      [{ objectId: allies[0]!, amount: Number.MAX_SAFE_INTEGER }],
      [{ objectId: foreign, amount: 32 }],
      [
        { objectId: allies[0]!, amount: 16 },
        { objectId: allies[0]!, amount: 16 },
      ],
      [{ objectId: allies[0]!, amount: 31 }],
      [{ objectId: allies[0]!, amount: 33 }],
      [{ objectId: allies[0]!, amount: -1 }],
      [{ objectId: allies[0]!, amount: 0.5 }],
    ]) {
      expect(preview({ kind: "counter-allocation", allocations }).status).toBe("invalid");
      expect(game.state).toEqual(before);
    }
  });
  it("preserves the single-object restriction", () => {
    const { allies, preview } = fixture(kind, true);
    expect(
      preview({
        kind: "counter-allocation",
        allocations: allies.map((objectId) => ({ objectId, amount: 16 })),
      }).status,
    ).toBe("invalid");
    expect(
      preview({ kind: "counter-allocation", allocations: [{ objectId: allies[0]!, amount: 32 }] })
        .status,
    ).toBe("ready");
  });
});

it("decodes compact counter payments strictly, including contribution-local selections", () => {
  const allocation = { kind: "counter-allocation", allocations: [{ objectId: "unit", amount: 4 }] };
  expect(
    decodeGrandArchiveCommand("activate-card", {
      cardId: "card",
      paymentContributions: [{ ruleId: "rule", costSelections: [allocation] }],
    }),
  ).toMatchObject({ paymentContributions: [{ costSelections: [allocation] }] });
  for (const selection of [
    { ...allocation, extra: true },
    { kind: "counter-allocation", allocations: [{ objectId: "unit", amount: 0 }] },
    { kind: "counter-allocation", allocations: [{ objectId: "unit", amount: Infinity }] },
    { kind: "counter-allocation", allocations: [{ objectId: "unit", amount: 1, extra: true }] },
    {
      kind: "counter-allocation",
      allocations: [
        { objectId: "unit", amount: 1 },
        { objectId: "unit", amount: 1 },
      ],
    },
  ])
    expect(
      decodeGrandArchiveCommand("activate-card", { cardId: "card", costSelections: [selection] }),
    ).toBeNull();
});
