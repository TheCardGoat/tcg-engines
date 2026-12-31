import { describe, expect, it, vi } from "vitest";
import {
  crystalOfEmpowerment,
  materializePolearm,
  nippingKicker,
  spiritOfWind,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveEffect,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  previewGrandArchiveEffectMaterialization,
  previewGrandArchiveMaterialization,
} from "./materialization-preview.ts";
import {
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import { listGrandArchiveDecisionAnswerCandidates } from "./legal-commands.ts";
import * as random from "../game/random.ts";

function setupFixture(
  options: {
    payCosts?: boolean;
    ignoreElements?: boolean;
    attempt?: boolean;
    modifier?: number;
    fire?: boolean;
    declarations?: boolean;
    additional?: true | "from-banishment";
    variablePrice?: boolean;
    materialCount?: number;
    trackedReward?: boolean;
  } = {},
) {
  if (
    crystalOfEmpowerment.layout.kind !== "single-faced" ||
    materializePolearm.layout.kind !== "single-faced"
  )
    throw new Error("Expected faces");
  const regalia: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...crystalOfEmpowerment,
    canonicalId: "effect-regalia",
    slug: "effect-regalia",
    layout: {
      kind: "single-faced",
      face: {
        ...crystalOfEmpowerment.layout.face,
        id: "effect-regalia:face:default",
        catalogId: "effect-regalia",
        cost: {
          kind: "memory",
          amount: options.variablePrice ? { kind: "variable", symbol: "X" } : 3,
        },
        elements: options.fire ? ["FIRE"] : ["NORM"],
        abilities:
          options.declarations || options.additional
            ? [
                {
                  id: "effect-regalia-a1",
                  kind: "card-resolution",
                  text: "Explicit declaration control",
                  variables: options.declarations
                    ? [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }]
                    : [],
                  ...(options.additional
                    ? {
                        additionalCost: {
                          kind: "select-and-move",
                          player: "controller",
                          from: options.additional === "from-banishment" ? "banishment" : "hand",
                          to: "graveyard",
                          count: { kind: "exactly", amount: 1 },
                        } as const,
                      }
                    : {}),
                  effect: { kind: "no-op" },
                },
              ]
            : [],
      },
    },
  };
  const effect: GrandArchiveEffect = {
    kind: "materialize-card",
    subject: { kind: "each", collection: { zones: ["material-deck"], player: "controller" } },
    payCosts: options.payCosts,
    ignoreElementRequirements: options.ignoreElements,
    ...(options.modifier !== undefined
      ? { costModifiers: [{ operation: "subtract", amount: options.modifier }] }
      : {}),
  };
  const grant: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...materializePolearm,
    canonicalId: "effect-grant",
    slug: "effect-grant",
    layout: {
      kind: "single-faced",
      face: {
        ...materializePolearm.layout.face,
        id: "effect-grant:face:default",
        catalogId: "effect-grant",
        cost: { kind: "reserve", amount: 0 },
        abilities: [
          {
            id: "effect-grant-a1",
            kind: "card-resolution",
            text: "Explicit effect permission control",
            effect: options.materialCount
              ? {
                  kind: "sequence",
                  effects: [
                    effect,
                    {
                      kind: "add-counter",
                      subject: { kind: "champion", player: "controller" },
                      counter: { named: "continued" },
                      amount: 1,
                    },
                  ],
                }
              : options.trackedReward
                ? {
                    kind: "sequence",
                    effects: [
                      { kind: "attempt", effect, bindSucceededAs: "materialized" },
                      {
                        kind: "conditional",
                        condition: { kind: "effect-succeeded", binding: "materialized" },
                        then: {
                          kind: "add-counter",
                          subject: { kind: "champion", player: "controller" },
                          counter: { named: "tracked-reward" },
                          amount: 1,
                        },
                      },
                      {
                        kind: "add-counter",
                        subject: { kind: "champion", player: "controller" },
                        counter: { named: "continued" },
                        amount: 1,
                      },
                    ],
                  }
                : options.attempt
                  ? { kind: "attempt", effect, bindSucceededAs: "materialized" }
                  : effect,
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfWind,
      zones: {
        hand: [grant, woodlandSquirrels],
        "material-deck": Array.from({ length: options.materialCount ?? 1 }, () => regalia),
        graveyard: [nippingKicker, nippingKicker, nippingKicker],
        memory: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfWind },
  });
  return { game, regalia, grant };
}

function fixture(options: Parameters<typeof setupFixture>[0] = {}) {
  const { game, grant } = setupFixture(options);
  game.player("p1").activate(grant, { reservePayment: [] });
  for (let n = 0; !game.state.decision && n < 8; n++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(wait.playerId).pass();
  }
  const decision = game.state.decision;
  if (decision?.kind !== "announce-effect-materialization")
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
    patch: Partial<Parameters<typeof previewGrandArchiveEffectMaterialization>[2]> = {},
  ) =>
    previewGrandArchiveEffectMaterialization(restored.program, restored.state, {
      ...request,
      ...patch,
    });
  return {
    game: restored,
    decision,
    request,
    preview,
    sourceId: decision.cardId,
    floating: game
      .player("p1")
      .cards(nippingKicker)
      .map((ref) => ref.objectId),
  };
}

describe("native effect-granted materialization", () => {
  for (const first of ["floating", "memory"] as const) {
    it(`rechecks each mandatory materialization after paying with ${first} first`, () => {
      const { game: initial, floating } = fixture({ materialCount: 3 });
      let game = initial;
      const paid = [];
      for (const useFloating of [first === "floating", first !== "floating"]) {
        const decision = game.state.decision;
        if (decision?.kind !== "announce-effect-materialization")
          throw new Error("Missing required materialization");
        expect(decision.mayDecline).toBeFalsy();
        const p = game.player("p1");
        const before = game.state;
        const answer = (value: unknown) =>
          p.tryExecute({
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: value,
          }).ok;
        expect(answer(false)).toBe(false);
        if (paid.length)
          expect(answer(useFloating ? {} : { floatingMemoryCardIds: floating })).toBe(false);
        expect(game.state).toEqual(before);
        expect(answer(useFloating ? { floatingMemoryCardIds: floating } : {})).toBe(true);
        paid.push(decision.cardId);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
      }
      const p = game.player("p1");
      expect(game.state.decision).toBeNull();
      expect(game.state.objects[p.card(spiritOfWind).objectId]!.counters["named:continued"]).toBe(
        1,
      );
      expect(game.state.stack.map((item) => item.sourceId)).toEqual(paid);
      expect(p.zone("material-deck")).toHaveLength(1);
      expect(p.zone("memory")).toHaveLength(0);
      expect(p.zone("banishment")).toHaveLength(6);
      game.resolveStackUntilChoice();
      for (const id of paid) expect(game.state.objects[id]?.zone).toBe("field");
    });
  }
  it("binds the grant to the current player, decision, card and suspended resolution", () => {
    const { game, request, preview, sourceId, decision } = fixture();
    expect(preview({ playerId: game.player("p2").id }).status).toBe("unavailable");
    expect(preview({ expectedStateVersion: game.state.stateVersion - 1 }).status).toBe(
      "unavailable",
    );
    expect(preview({ materialize: false }).status).toBe("invalid");
    expect(
      previewGrandArchiveEffectMaterialization(
        game.program,
        { ...game.state, resolution: null },
        request,
      ).status,
    ).toBe("unavailable");
    expect(
      previewGrandArchiveMaterialization(game.program, game.state, {
        playerId: request.playerId,
        expectedStateVersion: request.expectedStateVersion,
        command: { move: "materialize", cardId: sourceId },
      }).status,
    ).toBe("unavailable");
    const ready = preview({ draft: { floatingMemoryCardIds: [] }, confirmedMemoryAmount: 3 });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.command).toMatchObject({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
    });
    game.player("p1").execute(ready.command);
    expect(preview().status).toBe("unavailable");
    expect(game.state.objects[sourceId]?.zone).toBe("effects-stack");
  });
  it("previews random payment without sampling it, and commits it only on submission", () => {
    const { game, preview, floating } = fixture({ modifier: 1 });
    const before = structuredClone(game.state);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      expect(preview().paymentSteps[0]).toMatchObject({
        kind: "floating-memory-payment",
        maximum: 2,
      });
      const draft = { floatingMemoryCardIds: [floating[2]!] };
      expect(preview({ draft }).paymentSteps.at(-1)).toMatchObject({
        kind: "memory-payment",
        amount: 1,
      });
      expect(preview({ draft, confirmedMemoryAmount: 2 }).status).toBe("invalid");
      const ready = preview({ draft, confirmedMemoryAmount: 1 });
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      expect(shuffle).not.toHaveBeenCalled();
      expect(game.state).toEqual(before);
      game.player("p1").execute(ready.command);
      expect(shuffle).toHaveBeenCalledTimes(1);
      expect(game.state.zones[game.player("p1").id].memory).toHaveLength(2);
      expect(game.state.objects[floating[2]!]!.zone).toBe("banishment");
    } finally {
      shuffle.mockRestore();
    }
  });
  it("preserves no-cost grants and rejects attempts to pay them", () => {
    const { game, preview, sourceId, floating } = fixture({
      payCosts: false,
      fire: true,
      ignoreElements: true,
    });
    expect(preview({ draft: { floatingMemoryCardIds: [floating[0]!] } }).status).not.toBe("ready");
    const ready = preview();
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.paymentSteps).toEqual([]);
    game.player("p1").execute(ready.command);
    expect(game.state.zones[game.player("p1").id].memory).toHaveLength(3);
    expect(game.state.objects[sourceId]?.zone).toBe("effects-stack");
  });
  it("does not waive elements unless the granting effect does", () => {
    const { game, regalia, grant } = setupFixture({ fire: true });
    game.player("p1").activate(grant, { reservePayment: [] });
    for (let n = 0; n < 8 && game.state.stack.length; n++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      game.player(wait.playerId).pass();
    }
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.player("p1").cards(regalia, { zone: "material-deck" })).toHaveLength(1);
    expect(game.state.zones[game.player("p1").id].memory).toHaveLength(3);
  });

  it("only accepts X equal to zero when the grant waives a variable memory cost", () => {
    const { game, preview, decision } = fixture({ payCosts: false, variablePrice: true });
    const p = game.player("p1");
    const before = game.state;
    for (const draft of [{}, { variables: { X: 1 } }, { variables: { X: -1 } }]) {
      expect(preview({ draft }).status).not.toBe("ready");
      expect(
        p.tryExecute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: draft,
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
    const ready = preview({ draft: { variables: { X: 0 } } });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    p.execute(ready.command);
    expect(game.state.stack.at(-1)?.variables?.X).toBe(0);
    expect(p.zone("memory")).toHaveLength(3);
  });
  it.each([false, true])(
    "tracks materialization success without suppressing independent continuation: missing element=%s",
    (fire) => {
      const setup = setupFixture({ fire, trackedReward: true });
      let game = setup.game;
      game.player("p1").activate(setup.grant, { reservePayment: [] });
      const restore = () => {
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
      };
      restore();
      for (let n = 0; n < 16 && game.state.stack.length; n++) {
        const decision = game.state.decision;
        if (decision?.kind === "announce-effect-materialization") {
          expect(fire).toBe(false);
          restore();
          const ready = previewGrandArchiveEffectMaterialization(game.program, game.state, {
            playerId: game.player("p1").id,
            expectedStateVersion: game.state.stateVersion,
            decisionId: decision.id,
            draft: {
              floatingMemoryCardIds: game
                .player("p1")
                .cards(nippingKicker, { zone: "graveyard" })
                .map((card) => card.objectId),
            },
          });
          if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
          game.player("p1").execute(ready.command);
          restore();
        } else {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
      }
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeNull();
      const champion = game.state.objects[game.player("p1").card(spiritOfWind).objectId]!;
      expect(champion.counters["named:tracked-reward"] ?? 0).toBe(fire ? 0 : 1);
      expect(champion.counters["named:continued"]).toBe(1);
      expect(
        game.player("p1").cards(setup.regalia, { zone: fire ? "material-deck" : "field" }),
      ).toHaveLength(1);
    },
  );
  it("outcome tracking does not make a payable mandatory materialization optional", () => {
    const { game, preview, sourceId, floating, decision } = fixture({ attempt: true });
    expect(preview().steps.some((step) => step.kind === "effect-materialization")).toBe(false);
    expect(preview({ materialize: false }).status).toBe("invalid");
    expect(
      listGrandArchiveDecisionAnswerCandidates(game.program, game.state, decision).some(
        (candidate) => candidate.answer === false,
      ),
    ).toBe(false);
    const before = game.state;
    expect(
      game.tryExecute(game.player("p1").id, {
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: false,
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    const ready = preview({ draft: { floatingMemoryCardIds: floating } });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.state.objects[sourceId]?.zone).toBe("effects-stack");
  });
  it("does not cap native chosen numbers at the bot's default of twenty", () => {
    const { game, preview, floating, decision } = fixture({ declarations: true });
    expect(
      listGrandArchiveDecisionAnswerCandidates(game.program, game.state, decision).some(
        (candidate) =>
          typeof candidate.answer === "object" &&
          candidate.answer !== null &&
          "variables" in candidate.answer &&
          JSON.stringify(candidate.answer.variables).includes("37"),
      ),
    ).toBe(false);
    expect(preview().steps).toMatchObject([{ kind: "number", minimum: 30, maximum: 40 }]);
    const ready = preview({ draft: { variables: { X: 37 }, floatingMemoryCardIds: floating } });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.state.stack.at(-1)?.variables?.X).toBe(37);
  });
  it("never previews the identity of a card chosen at random for a dependent cost", () => {
    const { preview } = fixture({ additional: "from-banishment" });
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      expect(
        preview({ draft: { floatingMemoryCardIds: [] }, confirmedMemoryAmount: 3 }).status,
      ).toBe("unavailable");
      expect(shuffle).not.toHaveBeenCalled();
    } finally {
      shuffle.mockRestore();
    }
  });
  it("offers a hand cost before random memory and after Floating Memory", () => {
    const { game, preview, floating } = fixture({ additional: true });
    const previewHand = preview({ draft: { floatingMemoryCardIds: [] } });
    expect(previewHand.status).toBe("incomplete");
    expect(previewHand.paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      minimum: 1,
      maximum: 1,
    });
    const randomPayment = preview({
      draft: {
        floatingMemoryCardIds: [],
        costSelections: [[game.player("p1").card(woodlandSquirrels, { zone: "hand" }).objectId]],
      },
      confirmedMemoryAmount: 3,
    });
    expect(randomPayment.status).toBe("ready");
    const ready = preview({
      draft: {
        floatingMemoryCardIds: floating,
        costSelections: [[game.player("p1").card(woodlandSquirrels, { zone: "hand" }).objectId]],
      },
    });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.state.zones[game.player("p1").id].hand).toHaveLength(0);
  });
});
