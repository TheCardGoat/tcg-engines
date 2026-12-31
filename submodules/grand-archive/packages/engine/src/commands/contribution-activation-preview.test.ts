import { describe, expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
  GrandArchiveAbilityCost,
  GrandArchiveRuleModification,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { previewGrandArchiveCardActivation } from "./card-activation-preview.ts";
import { previewGrandArchiveAbilityActivation } from "./ability-activation-preview.ts";
import type { GrandArchiveCommand } from "./commands.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" | "activate-ability" }>;
function fixture(kind: "card" | "ability") {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const method = (
    kind: "select-and-rest" | "select-and-sacrifice",
  ): GrandArchiveRuleModification => ({
    kind: "rule-modification",
    mode: "payment-contribution",
    action: "pay-cost",
    subject: { kind: "source" },
    costKind: "reserve",
    amount: 16,
    contributionBasis: "total",
    cost: {
      kind,
      player: "controller",
      count: { kind: "exactly", amount: 1 },
      filter: { kind: "type", oneOf: ["ALLY"] },
    },
    duration: { kind: "while-source-in-functional-zone" },
  });
  const cost: GrandArchiveAbilityCost = {
    kind: "pay-reserve",
    amount: { kind: "variable", symbol: "X" },
  };
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "contribution-preview",
    slug: "contribution-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "contribution-preview:face:default",
        catalogId: "contribution-preview",
        cost: { kind: "reserve", amount: { kind: "variable", symbol: "X" } },
        ...(kind === "ability"
          ? {
              speed: "slow" as const,
              typeLine: { ...fireball.layout.face.typeLine, types: ["ITEM"] as const },
            }
          : {}),
        abilities: [
          {
            id: "contributionPreview-a1",
            kind: "static",
            staticKind: "effects",
            text: "Pay with contributions.",
            effects: [method("select-and-rest"), method("select-and-sacrifice")],
          },
          {
            id: "contributionPreview-a2",
            text: "Pay X.",
            ...(kind === "card"
              ? { kind: "card-resolution" as const }
              : { kind: "activated" as const, activation: "ability" as const, cost }),
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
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
        field: [...(kind === "ability" ? [source] : []), woodlandSquirrels],
        hand: [...(kind === "card" ? [source] : []), woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [woodlandSquirrels] } },
  });
  const p = game.player("p1");
  const sourceId = p.card(source).objectId;
  const allyId = p.card(woodlandSquirrels, { zone: "field" }).objectId;
  const foreignId = game.player("p2").card(woodlandSquirrels).objectId;
  const command: Command = {
    ...(kind === "card"
      ? { move: "activate-card" as const, cardId: sourceId }
      : { move: "activate-ability" as const, sourceId, abilityId: "contributionPreview-a2" }),
    variables: { X: 32 },
  };
  const rules = [0, 1].map((index) => `static:${sourceId}:contributionPreview-a1:${index}`);
  const preview = (
    command: Command,
    expectedStateVersion = game.state.stateVersion,
    playerId = p.id,
  ) => {
    const request = { command, playerId, expectedStateVersion };
    return command.move === "activate-card"
      ? previewGrandArchiveCardActivation(game.program, game.state, { ...request, command })
      : previewGrandArchiveAbilityActivation(game.program, game.state, { ...request, command });
  };
  return { game, command, allyId, foreignId, rules, preview };
}

describe.each(["card", "ability"] as const)("native %s contributions", (kind) => {
  it("offers optional methods and namespaces sequential cost choices without a sampled command", () => {
    const { game, command, allyId, rules, preview } = fixture(kind);
    const before = structuredClone(game.state);
    const first = preview(command);
    expect(first.status).toBe("incomplete");
    expect(first.paymentSteps.at(-1)).toMatchObject({
      id: "payment:contributions",
      kind: "contribution-choice",
      status: "missing",
    });
    const selected = rules.map((ruleId) => ({ ruleId }));
    const unpaid = preview({ ...command, paymentContributions: selected });
    expect(unpaid.paymentSteps.at(-1)).toMatchObject({
      id: `payment:contribution:${encodeURIComponent(rules[0]!)}:selection:0`,
      candidateIds: [allyId],
    });
    const rested = preview({
      ...command,
      paymentContributions: [{ ruleId: rules[0]!, costSelections: [[allyId]] }, selected[1]!],
    });
    expect(rested.status).toBe("incomplete");
    expect(rested.paymentSteps.at(-1)).toMatchObject({
      id: `payment:contribution:${encodeURIComponent(rules[1]!)}:selection:0`,
      candidateIds: [allyId],
    });
    const complete: Command = {
      ...command,
      paymentContributions: rules.map((ruleId) => ({ ruleId, costSelections: [[allyId]] })),
    };
    const ready = preview(complete);
    expect(ready.status).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error("Expected ready contribution");
    game.player("p1").execute(ready.command);
    expect(game.state.objects[allyId]!.zone).toBe("graveyard");
  });
  it("can decline all methods and requires the unchanged reserve payment", () => {
    const { command, preview } = fixture(kind);
    const declined = preview({ ...command, paymentContributions: [] });
    expect(declined.status).toBe("incomplete");
    expect(declined.paymentSteps.at(-1)).toMatchObject({ kind: "reserve-payment", amount: 32 });
  });
  it("rejects reversed, foreign, duplicate, unknown and stale declarations without mutation", () => {
    const { game, command, allyId, foreignId, rules, preview } = fixture(kind);
    const before = structuredClone(game.state);
    const declarations = [
      [...rules].reverse().map((ruleId) => ({ ruleId, costSelections: [[allyId]] })),
      rules.map((ruleId) => ({ ruleId, costSelections: [[foreignId]] })),
      [rules[0]!, rules[0]!].map((ruleId) => ({ ruleId, costSelections: [[allyId]] })),
      [{ ruleId: "unknown", costSelections: [[allyId]] }],
    ];
    for (const paymentContributions of declarations) {
      expect(preview({ ...command, paymentContributions }).status).toBe("invalid");
      expect(game.state).toEqual(before);
    }
    expect(preview(command, game.state.stateVersion + 1).status).toBe("unavailable");
    expect(preview(command, game.state.stateVersion, game.player("p2").id).status).toBe(
      "unavailable",
    );
  });
});
