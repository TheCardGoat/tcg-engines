import { describe, expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
  GrandArchiveRuleModification,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";
import type { GrandArchiveCommand } from "../../commands/commands.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" | "activate-ability" }>;
const rest: GrandArchiveAbilityCost = {
  kind: "select-and-rest",
  player: "controller",
  count: { kind: "exactly", amount: 1 },
  filter: { kind: "type", oneOf: ["ALLY"] },
};
const sacrifice: GrandArchiveAbilityCost = { ...rest, kind: "select-and-sacrifice" };
function fixture(
  costs: readonly [GrandArchiveAbilityCost, ...GrandArchiveAbilityCost[]],
  additionalCost?: GrandArchiveAbilityCost,
  kind: "card" | "ability" = "card",
) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const contribution = (cost: GrandArchiveAbilityCost): GrandArchiveRuleModification => ({
    kind: "rule-modification",
    mode: "payment-contribution",
    action: "pay-cost",
    subject: { kind: "source" },
    costKind: "reserve",
    cost,
    amount: 1,
    contributionBasis: "total",
    duration: { kind: "while-source-in-functional-zone" },
  });
  const spell: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "contribution-sequence",
    slug: "contribution-sequence",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "contribution-sequence:face:default",
        catalogId: "contribution-sequence",
        cost: { kind: "reserve", amount: costs.length },
        ...(kind === "ability"
          ? {
              typeLine: { ...fireball.layout.face.typeLine, types: ["ITEM"] as const },
              speed: "slow" as const,
            }
          : {}),
        abilities: [
          {
            id: "contributionSequence-a1",
            kind: "static",
            staticKind: "effects",
            text: "Pay each declared method for one reserve.",
            effects: [contribution(costs[0]), ...costs.slice(1).map(contribution)],
          },
          kind === "ability"
            ? {
                id: "contributionSequence-a2",
                kind: "activated",
                activation: "ability",
                text: "Activate using contributions.",
                cost: additionalCost
                  ? {
                      kind: "all",
                      costs: [{ kind: "pay-reserve", amount: costs.length }, additionalCost],
                    }
                  : { kind: "pay-reserve", amount: costs.length },
                effect: { kind: "no-op" },
              }
            : {
                id: "contributionSequence-a2",
                kind: "card-resolution",
                text: "Pay additional costs.",
                additionalCost,
                effect: { kind: "no-op" },
              },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        hand: kind === "card" ? [spell] : [],
        field: [...(kind === "ability" ? [spell] : []), woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const cardId = game.player("p1").card(spell).objectId;
  const allies = game
    .player("p1")
    .cards(woodlandSquirrels, { zone: "field" })
    .map((ref) => ref.objectId);
  const command: Command = {
    ...(kind === "card"
      ? { move: "activate-card" as const, cardId }
      : {
          move: "activate-ability" as const,
          sourceId: cardId,
          abilityId: "contributionSequence-a2",
        }),
    paymentContributions: costs.map((_, index) => ({
      ruleId: `static:${cardId}:contributionSequence-a1:${index}`,
      costSelections: [[allies[0]!]],
    })),
  };
  return { game, allies, command };
}

describe.each(["card", "ability"] as const)("ordered %s payment contributions", (kind) => {
  it("can rest an ally for one contribution, then sacrifice it for a different contribution", () => {
    const { game, command, allies } = fixture([rest, sacrifice], undefined, kind);
    const before = structuredClone(game.state);
    game.player("p1").expectFailure({
      ...command,
      paymentContributions: [...command.paymentContributions!].reverse(),
    });
    expect(game.state).toEqual(before);
    const result = game.player("p1").execute(command);
    const relevant = result.events.filter(
      (event) => "objectId" in event && event.objectId === allies[0],
    );
    expect(relevant.findIndex((event) => event.type === "object-state-changed")).toBeLessThan(
      relevant.findIndex((event) => event.type === "object-moved"),
    );
    expect(game.state.objects[allies[0]!]!.zone).toBe("graveyard");
    expect(game.state.objects[allies[1]!]!.zone).toBe("field");
  });
  it("rejects reusing the same rest or sacrifice payment without committing partial events", () => {
    for (const cost of [rest, sacrifice]) {
      const { game, command } = fixture([cost, cost], undefined, kind);
      const before = structuredClone(game.state);
      game.player("p1").expectFailure(command);
      expect(game.state).toEqual(before);
    }
  });
  it("uses the remaining counter balance across contributions and rejects overspending atomically", () => {
    const counter: GrandArchiveAbilityCost = {
      kind: "select-and-remove-counters",
      player: "controller",
      counter: "static",
      count: { kind: "exactly", amount: 1 },
    };
    const { game, command, allies } = fixture([counter, counter], undefined, kind);
    const allyId = allies[0]!;
    const counted = (amount: number) =>
      GrandArchiveTestEngine.fromState(game.program, {
        ...game.state,
        objects: {
          ...game.state.objects,
          [allyId]: {
            ...game.state.objects[allyId]!,
            counters: { ...game.state.objects[allyId]!.counters, static: amount },
          },
        },
      });
    for (const compact of [false, true]) {
      const paymentCommand = compact
        ? {
            ...command,
            paymentContributions: command.paymentContributions!.map((contribution) => ({
              ...contribution,
              costSelections: [
                {
                  kind: "counter-allocation" as const,
                  allocations: [{ objectId: allyId, amount: 1 }],
                },
              ],
            })),
          }
        : command;
      const insufficient = counted(1);
      const before = structuredClone(insufficient.state);
      insufficient.player("p1").expectFailure(paymentCommand);
      expect(insufficient.state).toEqual(before);
      const enough = counted(2);
      enough.player("p1").execute(paymentCommand);
      expect(enough.state.objects[allyId]!.counters.static ?? 0).toBe(0);
    }
  });
  it("can sacrifice an ally as an additional cost after resting it for a contribution", () => {
    const { game, command, allies } = fixture([rest], sacrifice, kind);
    game.player("p1").execute({ ...command, costSelections: [[allies[0]!]] });
    expect(game.state.objects[allies[0]!]!.zone).toBe("graveyard");
  });
});
