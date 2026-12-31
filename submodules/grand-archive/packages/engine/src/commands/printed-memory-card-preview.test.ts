import { describe, expect, it, vi } from "vitest";
import { fastCure, fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import type { GrandArchiveCommand } from "./commands.ts";
import { activeMemoryFixture } from "../testing/active-memory-fixture.ts";
import { decodeGrandArchiveCommand } from "./commands.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "./card-activation-preview.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import * as random from "../game/random.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
const discard: GrandArchiveAbilityCost = {
  kind: "select-and-move",
  player: "controller",
  from: "hand",
  to: "graveyard",
  count: { kind: "exactly", amount: 1 },
};
function fixture(
  amount = 2,
  additionalCost?: GrandArchiveAbilityCost,
  changingTargets = false,
  sourceAbilities: readonly GrandArchiveExecutableAbility[] = [],
  active = false,
) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "printed-memory-preview",
    slug: "printed-memory-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "printed-memory-preview:face:default",
        catalogId: "printed-memory-preview",
        cost: { kind: "memory", amount },
        abilities: [
          ...sourceAbilities,
          {
            id: "printedMemoryPreview-a1",
            kind: "card-resolution",
            text: "Put X counters on target champion.",
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
            targets: [
              {
                id: "champion",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  player: "each-opponent",
                  filter: { kind: "type", oneOf: ["CHAMPION"] },
                },
              },
            ],
            ...(additionalCost ? { additionalCost } : {}),
            effect: {
              kind: "add-counter",
              subject: { kind: "bound", binding: "champion" },
              counter: { named: "printed-memory" },
              amount: { kind: "variable", symbol: "X" },
            },
          },
          ...(changingTargets
            ? [
                {
                  id: "printedMemoryPreview-a2" as const,
                  kind: "card-resolution" as const,
                  text: "If a card is banished, target your champion.",
                  restrictions: [
                    {
                      kind: "static" as const,
                      condition: {
                        kind: "compare" as const,
                        comparison: {
                          left: {
                            kind: "count" as const,
                            collection: {
                              zones: ["banishment" as const],
                              player: "controller" as const,
                            },
                          },
                          operator: "gte" as const,
                          right: 1,
                        },
                      },
                    },
                  ],
                  targets: [
                    {
                      id: "new-champion",
                      kind: "target" as const,
                      declared: "announcement" as const,
                      chooser: "controller" as const,
                      count: { kind: "exactly" as const, amount: 1 },
                      candidates: {
                        kind: "object" as const,
                        zones: ["field" as const],
                        player: "controller" as const,
                        filter: { kind: "type" as const, oneOf: ["CHAMPION" as const] },
                      },
                    },
                  ],
                  effect: { kind: "no-op" as const },
                },
              ]
            : []),
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        field: [woodlandSquirrels, ...(active ? [activeMemoryFixture(woodlandSquirrels)] : [])],
        hand: [source, woodlandSquirrels],
        graveyard: [fastCure, fastCure, fireball],
        memory: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfFire,
      zones: { hand: [source], graveyard: [fastCure] },
    },
  });
  const p = game.player("p1"),
    target = game.player("p2").card(spiritOfFire).objectId;
  const floatingIds = p.cards(fastCure, { zone: "graveyard" }).map((ref) => ref.objectId);
  const command: Command = {
    move: "activate-card",
    cardId: p.card(source).objectId,
    variables: { X: 32 },
    targets: { champion: [target] },
    floatingMemoryCardIds: floatingIds.slice(0, amount),
  };
  const preview = (draft = command, state = game.state) =>
    previewGrandArchiveCardActivation(game.program, state, {
      playerId: p.id,
      expectedStateVersion: state.stateVersion,
      command: draft,
    });
  return { game, p, source, target, floatingIds, command, preview };
}
describe("printed-memory card activation previews", () => {
  it("uses a single declaration for Active and Floating Memory on card activation", () => {
    const { game, p, command, preview, floatingIds } = fixture(2, undefined, false, [], true);
    const a = p.card(activeMemoryFixture(woodlandSquirrels)).objectId;
    const before = structuredClone(game.state);
    const draft = {
      ...command,
      activeMemoryObjectIds: [a],
      floatingMemoryCardIds: [floatingIds[0]!],
    };
    expect(
      preview({ ...draft, activeMemoryObjectIds: undefined, floatingMemoryCardIds: undefined }),
    ).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        {
          kind: "memory-source-payment",
          activeCandidateIds: [a],
          candidateIds: [...floatingIds, a],
          maximum: 2,
        },
      ],
    });
    expect(preview(draft).status).toBe("ready");
    const { move, ...payload } = draft;
    expect(decodeGrandArchiveCommand(move, payload)).toEqual(draft);
    expect(game.state).toEqual(before);
    const result = p.execute(draft);
    expect(result.events.some((e) => e.type === "random-state-changed")).toBe(false);
    expect(game.state.objects[a]?.zone).toBe("graveyard");
    expect(game.state.objects[floatingIds[0]!]!.zone).toBe("banishment");
    expect(game.state.objects[floatingIds[1]!]!.zone).toBe("graveyard");
  });

  it("continues canonical validation after a contribution pays the entire memory amount", () => {
    const { game, p, command, preview } = fixture(2, undefined, false, [
      {
        id: "printedMemoryContribution-a1",
        kind: "static",
        staticKind: "effects",
        text: "Sacrifice an ally to pay two memory.",
        effects: [
          {
            kind: "rule-modification",
            mode: "payment-contribution",
            action: "pay-cost",
            subject: { kind: "source" },
            costKind: "memory",
            cost: {
              kind: "select-and-sacrifice",
              player: "controller",
              count: { kind: "exactly", amount: 1 },
              filter: { kind: "type", oneOf: ["ALLY"] },
            },
            amount: 2,
            contributionBasis: "total",
            duration: { kind: "while-source-in-functional-zone" },
          },
        ],
      },
    ]);
    const before = structuredClone(game.state);
    const allyId = p.card(woodlandSquirrels, { zone: "field" }).objectId;
    const draft = { ...command, floatingMemoryCardIds: [] };
    expect(preview(draft).paymentSteps.at(-1)).toMatchObject({
      kind: "contribution-choice",
      status: "missing",
    });
    const ready = preview({
      ...draft,
      paymentContributions: [
        {
          ruleId: `static:${command.cardId}:printedMemoryContribution-a1:0`,
          costSelections: [[allyId]],
        },
      ],
    });
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error("Expected ready");
    p.execute(ready.command);
    expect(game.state.objects[allyId]!.zone).toBe("graveyard");
    expect(game.state.random).toEqual(before.random);
    expect(p.zone("memory")).toHaveLength(3);
  });
  it("does not advance random state when the entire printed memory cost is paid with Floating Memory", () => {
    const { game, p, command } = fixture();
    const before = game.state.random;
    const result = p.execute(command);
    expect(game.state.random).toEqual(before);
    expect(result.events.some((event) => event.type === "random-state-changed")).toBe(false);
  });
  it("does not report ready when payment changes the required target declarations", () => {
    const { game, p, command, preview } = fixture(2, undefined, true);
    const before = structuredClone(game.state);
    const result = preview();
    expect(result.status).toBe("unavailable");
    expect("message" in result && result.message).toMatch(/new target declarations/);
    p.expectFailure(command);
    expect(game.state).toEqual(before);
  });
  it.each([0, 1, 2])(
    "validates and commits a deterministic payment of %s without touching random memory",
    (amount) => {
      const { game, p, source, target, command, preview } = fixture(amount);
      const before = structuredClone(game.state);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
          (origin) => origin.command.cardId === command.cardId,
        ),
      ).toBe(true);
      expect(preview({ move: "activate-card", cardId: command.cardId })).toMatchObject({
        status: "incomplete",
        steps: [{ kind: "number", minimum: 30 }],
      });
      const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
      try {
        const ready = preview();
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        for (const card of p.zone("memory"))
          expect(JSON.stringify(ready)).not.toContain(JSON.stringify(card.objectId));
        expect(game.state).toEqual(before);
        if (ready.status !== "ready") throw new Error("Expected ready");
        const restored = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        const result = restored.player(p.id).execute(JSON.parse(JSON.stringify(ready.command)));
        expect(result.events.some((event) => event.type === "random-state-changed")).toBe(false);
        expect(restored.state.random).toEqual(before.random);
        expect(restored.player(p.id).zone("memory")).toEqual(p.zone("memory"));
        expect(restored.player(p.id).cards(fastCure, { zone: "banishment" })).toHaveLength(amount);
        restored.resolveStackUntilChoice();
        expect(restored.state.objects[target]!.counters["named:printed-memory"]).toBe(32);
        expect(restored.player(p.id).cards(source, { zone: "banishment" })).toHaveLength(1);
        expect(shuffle).not.toHaveBeenCalled();
      } finally {
        shuffle.mockRestore();
      }
    },
  );
  it("offers explicit Floating Memory selection and stops before a random remainder", () => {
    const { game, command, floatingIds, preview } = fixture();
    const insufficient = fixture(3);
    expect(preview({ ...command, floatingMemoryCardIds: undefined })).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        { kind: "floating-memory-payment", candidateIds: floatingIds, minimum: 0, maximum: 2 },
      ],
    });
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      for (const ids of [[], floatingIds.slice(0, 1)]) {
        const draft = { ...command, floatingMemoryCardIds: ids };
        const result = preview(draft);
        expect(result.status).toBe("incomplete");
        expect(result.paymentSteps.at(-1)).toMatchObject({
          kind: "floating-memory-payment",
          minimum: 2,
          maximum: 2,
          status: "missing",
        });
        expect("message" in result && result.message).toMatch(/Complete the memory cost/);
        const changed = { ...game.state, random: { ...game.state.random, seed: 999 } };
        // Changing the random seed cannot alter the unavailable form.
        expect(preview(draft, changed)).toEqual(result);
      }
      expect(insufficient.preview().status).toBe("unavailable");
      expect(shuffle).not.toHaveBeenCalled();
    } finally {
      shuffle.mockRestore();
    }
  });
  it("uses the deterministic paid prefix when offering and validating an additional cost", () => {
    const { game, p, command, floatingIds, preview } = fixture(2, {
      kind: "select-and-move",
      player: "controller",
      from: "banishment",
      to: "hand",
      count: { kind: "exactly", amount: 1 },
    });
    expect(preview()).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        { kind: "floating-memory-payment" },
        { kind: "cost-selection", candidateIds: floatingIds },
      ],
    });
    const ready = preview({ ...command, costSelections: [[floatingIds[1]!]] });
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    if (ready.status !== "ready") throw new Error("Expected ready");
    p.execute(ready.command);
    expect(game.state.objects[floatingIds[1]!]!.zone).toBe("hand");
    expect(game.state.objects[floatingIds[0]!]!.zone).toBe("banishment");
  });
  it("rejects forged payment fields and foreign, duplicate, wrong-zone or excess Floating Memory atomically", () => {
    const { game, p, command, floatingIds, preview } = fixture(1);
    const other = game.player("p2").card(fastCure).objectId;
    const invalid: Command[] = [
      { ...command, floatingMemoryCardIds: [other] },
      { ...command, floatingMemoryCardIds: [floatingIds[0]!, floatingIds[0]!] },
      { ...command, floatingMemoryCardIds: floatingIds },
      { ...command, floatingMemoryCardIds: [p.card(fireball, { zone: "graveyard" }).objectId] },
      { ...command, costSelections: [[floatingIds[0]!]] },
      {
        ...command,
        reservePayment: [
          { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
        ],
      },
    ];
    const before = structuredClone(game.state);
    for (const draft of invalid) {
      expect(preview(draft).status).not.toBe("ready");
      p.expectFailure(draft);
      expect(game.state).toEqual(before);
    }
  });
  it("keeps ordinary additional costs available after Floating Memory", () => {
    const { game, p, command, preview } = fixture(2, discard);
    const hand = p.card(woodlandSquirrels, { zone: "hand" }).objectId;
    expect(preview().paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      candidateIds: [hand],
    });
    const ready = preview({ ...command, costSelections: [[hand]] });
    expect(ready.status).toBe("ready");
    if (ready.status !== "ready") throw new Error("Expected ready");
    p.execute(ready.command);
    expect(game.state.objects[hand]!.zone).toBe("graveyard");
  });
});
