import { describe, expect, it } from "vitest";
import {
  fireball,
  spiritOfFire,
  woodlandSquirrels,
  classicalOpening,
} from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveEffect,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  previewGrandArchiveEffectActivation,
  previewGrandArchiveCardActivation,
} from "./card-activation-preview.ts";
import { projectGrandArchiveViewerState } from "../projection/view.ts";
import { GrandArchiveTransactionKernel } from "../kernel/kernel.ts";
import { listGrandArchiveDecisionAnswerCandidates } from "./legal-commands.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

function resolveGrant(
  options: {
    free?: boolean;
    reserveOnly?: boolean;
    variableCost?: boolean;
    keywords?: boolean;
    optional?: boolean;
    wind?: boolean;
    ignoreElements?: boolean;
    attack?: boolean;
    inspection?: "look-at" | "reveal";
  } = {},
) {
  const base = options.attack ? classicalOpening : fireball;
  if (base.layout.kind !== "single-faced" || fireball.layout.kind !== "single-faced")
    throw new Error("Expected faces");
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...base,
    canonicalId: "granted-activation",
    slug: "granted-activation",
    layout: {
      kind: "single-faced",
      face: {
        ...base.layout.face,
        id: "granted-activation:face:default",
        catalogId: "granted-activation",
        cost: {
          kind: "reserve",
          amount: options.variableCost ? { kind: "variable", symbol: "X" } : 3,
        },
        elements: options.wind ? ["WIND"] : ["FIRE"],
        abilities: [
          ...(options.keywords
            ? [
                {
                  id: "grantedActivation-a2" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Prepare 0",
                  keyword: { name: "prepare" as const, value: 0 },
                },
                {
                  id: "grantedActivation-a3" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Imbue 1",
                  keyword: {
                    name: "imbue" as const,
                    value: 1,
                    elementRequirement: { element: "NORM" as const },
                  },
                },
              ]
            : []),
          {
            id: "grantedActivation-a1",
            kind: "card-resolution",
            text: "Explicit declaration control",
            variables: [
              { kind: "chosen", symbol: "X", minimum: options.variableCost ? 0 : 30, maximum: 40 },
            ],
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
            effect: {
              kind: "add-counter",
              subject: { kind: "bound", binding: "champion" },
              counter: { named: "granted" },
              amount: { kind: "variable", symbol: "X" },
            },
          },
        ],
      },
    },
  };
  const effect: GrandArchiveEffect = {
    kind: "activate-card",
    subject: {
      kind: "each",
      collection: {
        zones: [options.inspection ? "main-deck" : "banishment"],
        player: "controller",
      },
    },
    payCosts: !options.free,
    ...(options.reserveOnly ? { waiveReserveCost: true as const } : {}),
    ignoreElementRequirements: options.ignoreElements,
    costModifiers: [
      { operation: options.reserveOnly ? "add" : "subtract", amount: options.reserveOnly ? 7 : 1 },
    ],
  };
  const resolvedEffect: GrandArchiveEffect = options.optional
    ? { kind: "optional", player: "controller", allOrNothing: true, effect }
    : effect;
  const grant: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "activation-grant",
    slug: "activation-grant",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "activation-grant:face:default",
        catalogId: "activation-grant",
        cost: { kind: "reserve", amount: 0 },
        abilities: [
          {
            id: "activation-grant-a1",
            kind: "card-resolution",
            text: "Explicit grant control",
            effect: options.inspection
              ? {
                  kind: "sequence",
                  effects: [
                    {
                      kind: options.inspection,
                      player: "controller",
                      selection: {
                        id: "looked",
                        kind: "choice",
                        declared: "resolution",
                        chooser: "controller",
                        count: { kind: "all" },
                        candidates: {
                          kind: "card",
                          zones: ["main-deck"],
                          player: "controller",
                          relationship: "zone-of",
                        },
                      },
                    },
                    resolvedEffect,
                  ],
                }
              : resolvedEffect,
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
        hand: [grant, ...Array.from({ length: 16 }, () => woodlandSquirrels)],
        banishment: options.inspection ? [] : [source],
        "main-deck": options.inspection ? [source] : [],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  game.player("p1").activate(grant, { reservePayment: [] });
  for (let n = 0; game.state.stack.length && !game.state.decision && n < 8; n++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(wait.playerId).pass();
  }
  if (game.state.decision?.kind === "resolve-optional-effect") {
    const d = game.state.decision;
    game.player(d.playerId).execute({
      move: "answer-decision",
      decisionId: d.id,
      stateVersion: d.stateVersion,
      answer: true,
    });
  }
  return { game, source };
}

function fixture(options: Parameters<typeof resolveGrant>[0] = {}) {
  const { game, source } = resolveGrant(options);
  const decision = game.state.decision;
  if (decision?.kind !== "announce-effect-activation")
    throw new Error(`Unexpected ${decision?.kind}`);
  const restored = GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
  const request = {
    playerId: game.player("p1").id,
    expectedStateVersion: game.state.stateVersion,
    decisionId: decision.id,
    draft: {},
  };
  const preview = (
    patch: Partial<Parameters<typeof previewGrandArchiveEffectActivation>[2]> = {},
  ) =>
    previewGrandArchiveEffectActivation(restored.program, restored.state, { ...request, ...patch });
  return {
    game: restored,
    request,
    decision,
    preview,
    sourceId: game
      .player("p1")
      .card(source, { zone: options.inspection ? "main-deck" : "banishment" }).objectId,
    target: game.player("p2").card(spiritOfFire).objectId,
    own: game.player("p1").card(spiritOfFire).objectId,
    payment: game
      .player("p1")
      .cards(woodlandSquirrels)
      .slice(-2)
      .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
  };
}

describe("native effect-granted activation", () => {
  it("accepts a number outside bot enumeration and late payment identities under the effect discount", () => {
    const { game, preview, target, payment, sourceId, decision } = fixture();
    const before = structuredClone(game.state);
    expect(
      listGrandArchiveDecisionAnswerCandidates(game.program, game.state, decision).some((c) =>
        JSON.stringify(c.answer).includes('"X":37'),
      ),
    ).toBe(false);
    expect(preview()).toMatchObject({
      status: "incomplete",
      steps: [{ kind: "number", minimum: 30, maximum: 40 }],
    });
    expect(preview({ draft: { variables: { X: 37 } } }).steps.at(-1)).toMatchObject({
      kind: "targets",
      candidateIds: [target],
    });
    const draft = { variables: { X: 37 }, targets: { champion: [target] } };
    expect(preview({ draft }).paymentSteps.at(-1)).toMatchObject({
      kind: "reserve-payment",
      amount: 2,
    });
    expect(preview({ draft: { ...draft, reservePayment: payment.slice(0, 1) } }).status).not.toBe(
      "ready",
    );
    const ready = preview({ draft: { ...draft, reservePayment: payment } });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(game.state).toEqual(before);
    game.player("p1").execute(ready.command);
    expect(game.state.objects[sourceId]?.zone).toBe("effects-stack");
    expect(game.state.zones[game.player("p1").id].memory).toEqual(payment.map((p) => p.cardId));
    while (game.state.stack.length && !game.state.decision) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      game.player(wait.playerId).pass();
    }
    expect(game.state.objects[target]?.counters["named:granted"]).toBe(37);
    expect(preview().status).toBe("unavailable");
  });
  it("rejects stale, foreign and non-pending declarations without granting ordinary permission", () => {
    const { game, request, preview, sourceId } = fixture();
    const before = structuredClone(game.state);
    expect(preview({ playerId: game.player("p2").id }).status).toBe("unavailable");
    expect(preview({ expectedStateVersion: request.expectedStateVersion - 1 }).status).toBe(
      "unavailable",
    );
    expect(preview({ activate: false }).status).toBe("invalid");
    expect(
      previewGrandArchiveEffectActivation(
        game.program,
        { ...game.state, resolution: null },
        request,
      ).status,
    ).toBe("unavailable");
    expect(
      previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: request.playerId,
        expectedStateVersion: request.expectedStateVersion,
        command: { move: "activate-card", cardId: sourceId },
      }).status,
    ).toBe("unavailable");
    expect(game.state).toEqual(before);
  });
  it("skips forbidden Prepare and Imbue costs on free grants while preserving resolution choices", () => {
    const { game, preview, target, payment } = fixture({ free: true, keywords: true });
    expect(preview().steps).toMatchObject([{ kind: "number" }]);
    const draft = { variables: { X: 33 }, targets: { champion: [target] } };
    expect(preview({ draft: { ...draft, reservePayment: payment } }).status).not.toBe("ready");
    expect(preview({ draft: { ...draft, revealForImbue: true } }).status).not.toBe("ready");
    expect(preview({ draft, prepareSelection: [0] }).status).not.toBe("ready");
    const ready = preview({ draft });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.paymentSteps).toEqual([]);
    game.player("p1").execute(ready.command);
    expect(game.state.zones[game.player("p1").id].memory).toHaveLength(0);
    expect(game.state.stack.at(-1)?.activationStates).not.toContain("imbued");
    expect(game.state.stack.at(-1)?.activationStates).not.toContain("prepared");
  });
  it("offers Prepare and Imbue under a paid grant and preserves their selected states", () => {
    const { game, preview, target, payment } = fixture({ keywords: true });
    expect(preview().steps[0]).toMatchObject({ kind: "prepare" });
    expect(preview({ prepareSelection: [0] }).steps.at(-1)).toMatchObject({ kind: "imbue" });
    const ready = preview({
      prepareSelection: [0],
      draft: {
        variables: { X: 34 },
        targets: { champion: [target] },
        revealForImbue: true,
        reservePayment: payment,
      },
    });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.state.stack.at(-1)?.activationStates).toEqual(
      expect.arrayContaining(["prepared", "imbued"]),
    );
  });
  it.each([true, false])("preserves an optional effect's decline choice: accept=%s", (accept) => {
    const { game, preview, target, sourceId } = fixture({ optional: true, free: true });
    expect(preview()).toMatchObject({
      status: "incomplete",
      steps: [{ kind: "effect-activation" }],
    });
    const ready = preview({
      activate: accept,
      draft: { variables: { X: 31 }, targets: { champion: [target] } },
    });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.state.objects[sourceId]?.zone).toBe(accept ? "effects-stack" : "banishment");
  });
  it("completes a free grant without an unusable announcement when Wind is missing", () => {
    const { game, source } = resolveGrant({ wind: true, free: true });
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
    expect(game.player("p1").cards(source, { zone: "banishment" })).toHaveLength(1);
    expect(game.player("p1").zone("memory")).toHaveLength(0);
  });
  it("preserves an explicit element waiver in the announcement preview", () => {
    const { game, preview, target } = fixture({ wind: true, ignoreElements: true, free: true });
    const result = preview({ draft: { variables: { X: 32 }, targets: { champion: [target] } } });
    if (result.status !== "ready") throw new Error(JSON.stringify(result));
    game.player("p1").execute(result.command);
  });
  it("requires a legal attack unit under a free effect grant", () => {
    const { game, preview, own, target } = fixture({ attack: true, free: true });
    expect(preview().steps[0]).toMatchObject({ kind: "attack-unit", candidateIds: [own] });
    expect(preview({ draft: { attackAttackerId: target } }).status).toBe("invalid");
    const result = preview({
      draft: { attackAttackerId: own, variables: { X: 35 }, targets: { champion: [target] } },
    });
    if (result.status !== "ready") throw new Error(JSON.stringify(result));
    game.player("p1").execute(result.command);
    expect(game.state.stack.at(-1)?.attackAttackerId).toBe(own);
  });
});

it.each(["look-at", "reveal"] as const)(
  "%s respects the audience and lifetime of the pending source",
  (inspection) => {
    const { game, preview, sourceId, request } = fixture({ inspection });
    const visible = (state = game.state, viewer = request.playerId) => {
      const deck = projectGrandArchiveViewerState(game.program, state, viewer).players.find(
        (p) => p.id === request.playerId,
      )!.zones["main-deck"];
      if (deck.visibility !== "hidden") throw new Error("Expected hidden deck");
      return deck.revealedObjects.map((card) => card.id);
    };
    expect(preview().status).toBe("incomplete");
    expect(visible()).toEqual([sourceId]);
    // Reveal 2–4. A reveal is public during resolution. Looking at a card
    // is private and the chooser retains it only for the pending decision.
    const opponent = game.player("p2").id;
    const publicCards = inspection === "reveal" ? [sourceId] : [];
    expect(visible(game.state, opponent)).toEqual(publicCards);
    expect(visible({ ...game.state, decision: null })).toEqual(publicCards);
    const finished = { ...game.state, decision: null, resolution: null };
    expect(visible(finished)).toEqual([]);
    expect(visible(finished, opponent)).toEqual([]);
    expect(
      visible({
        ...game.state,
        eventHistory: game.state.eventHistory.filter(
          (event) => event.type !== "cards-looked-at" && event.type !== "card-revealed",
        ),
      }),
    ).toEqual([]);
    if (inspection === "reveal") {
      expect(
        visible({
          ...game.state,
          eventHistory: game.state.eventHistory.map((event) =>
            event.type === "card-revealed" ? { ...event, revealedBeforePrivateEntry: true } : event,
          ),
        }),
      ).toEqual([]);
    }
    const kernel = new GrandArchiveTransactionKernel();
    const reordered = kernel.transact(game.state, [
      {
        type: "zone-reordered",
        playerId: request.playerId,
        zone: "main-deck",
        objectIds: [sourceId],
        cause: { kind: "stack-item", stackItemId: game.state.resolution!.stackItemId },
      },
    ]).state;
    expect(visible(reordered)).toEqual([]);
    expect(visible(reordered, opponent)).toEqual([]);
    const moved = kernel.transact(game.state, [
      { type: "object-moved", objectId: sourceId, from: "main-deck", to: "hand" },
      { type: "object-moved", objectId: sourceId, from: "hand", to: "main-deck" },
    ]).state;
    expect(visible(moved)).toEqual([]);
    expect(visible(moved, opponent)).toEqual([]);
  },
);

describe("waived base activation costs", () => {
  it("removes reserve increases after modifiers while retaining keyword declarations", () => {
    const { game, preview, target } = fixture({ reserveOnly: true, keywords: true });
    const result = preview({
      prepareSelection: [],
      draft: {
        variables: { X: 37 },
        targets: { champion: [target] },
        revealForImbue: false,
        reservePayment: [],
      },
    });
    expect(result.status, JSON.stringify(result)).toBe("ready");
    if (result.status !== "ready") throw new Error("Expected ready");
    game.player("p1").execute(result.command);
    expect(game.player("p1").zone("memory")).toHaveLength(0);
  });
  for (const free of [false, true])
    it(`requires zero for printed X when all-cost waiver=${free}`, () => {
      const { game, preview, target, decision } = fixture({
        free,
        reserveOnly: !free,
        variableCost: true,
      });
      expect(preview().steps).toContainEqual(
        expect.objectContaining({ kind: "number", minimum: 0, maximum: 0 }),
      );
      const before = game.state;
      expect(
        game.tryExecute(game.player("p1").id, {
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: { variables: { X: 1 }, targets: { champion: [target] } },
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
      const ready = preview({ draft: { variables: { X: 0 }, targets: { champion: [target] } } });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      if (ready.status !== "ready") throw new Error("Expected ready");
      game.player("p1").execute(ready.command);
      expect(game.player("p1").zone("memory")).toHaveLength(0);
    });
});
