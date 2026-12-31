import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveCardResolution,
  GrandArchiveModeDeclaration,
  GrandArchiveTargetDeclaration,
  GrandArchiveEffect,
  GrandArchiveElement,
  GrandArchivePrintedCost,
} from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { grandArchivePlayerId, type GrandArchiveObjectId } from "../../game/identity.ts";
import {
  createGrandArchiveMatchInitialState,
  type GrandArchiveStandardPlayerSetup,
} from "../game-flow/initialize.ts";
import { GrandArchiveTransactionKernel } from "../../kernel/kernel.ts";
import { createGrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import { GrandArchiveMatchRuntime } from "../game-flow/runtime.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";
import { listGrandArchiveLegalCommands } from "../../commands/legal-commands.ts";

function card(
  canonicalId: string,
  type: "ACTION" | "CHAMPION" | "ITEM",
  cost: GrandArchivePrintedCost,
  abilities: readonly GrandArchiveAbilityDefinition[] = [],
  options: {
    readonly supertypes?: readonly "REGALIA"[];
    readonly elements?: readonly [GrandArchiveElement, ...GrandArchiveElement[]];
  } = {},
): GrandArchiveAnyCard<GrandArchiveAbilityDefinition> {
  return {
    canonicalId,
    slug: canonicalId,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${canonicalId}:face:default`,
        catalogId: canonicalId,
        name: canonicalId,
        ...(type === "CHAMPION" ? { lineageName: canonicalId } : {}),
        cost,
        typeLine: {
          supertypes: options.supertypes ?? [],
          types: [type],
          classes: ["MAGE"],
          subtypes: [],
        },
        elements: options.elements ?? ["NORM"],
        ...(type === "ACTION" ? { speed: "slow" as const } : {}),
        stats: type === "CHAMPION" ? { level: 0, life: 20 } : {},
        rulesText: "",
        abilities,
      },
    },
  };
}

const champion = card("effect-activation-champion", "CHAMPION", {
  kind: "memory",
  amount: 0,
});
const filler = card("effect-activation-filler", "ACTION", { kind: "reserve", amount: 0 });

function sourceCard(
  effect: GrandArchiveEffect,
): GrandArchiveAnyCard<GrandArchiveAbilityDefinition> {
  return card("effect-activation-source", "ACTION", { kind: "reserve", amount: 0 }, [
    {
      id: "effectActivationSource-a1",
      kind: "card-resolution",
      text: "Choose and play the test card.",
      effect: {
        kind: "choose",
        selection: {
          id: "chosen-card",
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          candidates: {
            kind: "card",
            zones: ["banishment"],
            relationship: "zone-of",
            player: "controller",
          },
        },
        effect,
      },
    },
  ]);
}

function setup(
  source: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  played: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  paymentCard = filler,
): {
  readonly program: ReturnType<typeof createGrandArchiveMatchProgram>;
  readonly state: GrandArchiveMatchState;
  readonly sourceId: GrandArchiveObjectId;
  readonly playedId: GrandArchiveObjectId;
  readonly paymentId: GrandArchiveObjectId;
} {
  const program = createGrandArchiveMatchProgram([champion, paymentCard, source, played]);
  const player = (id: "p1" | "p2"): GrandArchiveStandardPlayerSetup => ({
    id,
    name: id,
    mainDeck: [
      { definitionId: source.canonicalId, count: id === "p1" ? 1 : 0 },
      { definitionId: played.canonicalId, count: id === "p1" ? 1 : 0 },
      { definitionId: paymentCard.canonicalId, count: 9 },
    ],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    startingChampionDefinitionId: champion.canonicalId,
  });
  const initial = createGrandArchiveMatchInitialState(
    program,
    {
      mode: "standard",
      players: [player("p1"), player("p2")],
      firstPlayerId: "p1",
      randomSeed: 419,
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p1 = grandArchivePlayerId("p1");
  const sourceObject = Object.values(initial.objects).find(
    (object) => object.ownerId === p1 && object.definitionId === source.canonicalId,
  )!;
  const playedObject = Object.values(initial.objects).find(
    (object) => object.ownerId === p1 && object.definitionId === played.canonicalId,
  )!;
  const paymentObject = Object.values(initial.objects).find(
    (object) => object.ownerId === p1 && object.definitionId === paymentCard.canonicalId,
  )!;
  const state = new GrandArchiveTransactionKernel().transact(initial, [
    ...(sourceObject.zone === "hand"
      ? []
      : [
          {
            type: "object-moved" as const,
            objectId: sourceObject.id,
            from: sourceObject.zone,
            to: "hand" as const,
          },
        ]),
    {
      type: "object-moved",
      objectId: playedObject.id,
      from: playedObject.zone,
      to: "banishment",
      banishedBy: {
        sourceId: sourceObject.id,
        sourceIncarnation: sourceObject.incarnation + (sourceObject.zone === "hand" ? 0 : 1) + 1,
      },
    },
    ...(paymentObject.zone === "hand"
      ? []
      : [
          {
            type: "object-moved" as const,
            objectId: paymentObject.id,
            from: paymentObject.zone,
            to: "hand" as const,
          },
        ]),
  ]).state;
  return {
    program,
    state,
    sourceId: sourceObject.id,
    playedId: playedObject.id,
    paymentId: paymentObject.id,
  };
}

function resolveToChoice(runtime: GrandArchiveMatchRuntime, sourceId: GrandArchiveObjectId): void {
  const p1 = grandArchivePlayerId("p1");
  const p2 = grandArchivePlayerId("p2");
  expect(runtime.execute({ move: "activate-card", cardId: sourceId }, { playerId: p1 }).ok).toBe(
    true,
  );
  expect(runtime.execute({ move: "pass" }, { playerId: p1 }).ok).toBe(true);
  expect(runtime.execute({ move: "pass" }, { playerId: p2 }).ok).toBe(true);
}

function answer(runtime: GrandArchiveMatchRuntime, answerValue: unknown): void {
  const decision = runtime.state.decision;
  if (!decision) throw new Error("Expected a pending decision");
  const result = runtime.execute(
    {
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: answerValue,
    },
    { playerId: decision.playerId },
  );
  if (!result.ok) throw new Error(result.message);
}

const championPair = {
  id: "pair",
  kind: "target",
  declared: "announcement",
  chooser: "controller",
  count: { kind: "exactly", amount: 2 },
  candidates: {
    kind: "object",
    zones: ["field"],
    player: "each-player",
    filter: { kind: "type", oneOf: ["CHAMPION"] },
  },
} as const satisfies GrandArchiveTargetDeclaration;
const oneOwner = { ...championPair, singleZoneOwner: true } as const;

function chooseGroup(second: GrandArchiveTargetDeclaration): GrandArchiveModeDeclaration {
  return {
    declared: "announcement",
    choose: { kind: "exactly", amount: 1 },
    modes: [
      { id: "first", text: "First", targets: [oneOwner], effect: { kind: "no-op" } },
      { id: "second", text: "Second", targets: [second], effect: { kind: "no-op" } },
    ],
  };
}

function variableGroup(
  minimum: number,
  maximum: number,
  subtractFrom?: number,
): Pick<GrandArchiveCardResolution, "variables" | "targets"> {
  const x = { kind: "variable", symbol: "X" } as const;
  return {
    variables: [{ symbol: "X", kind: "chosen", minimum, maximum }],
    targets: [
      {
        ...championPair,
        count: {
          kind: "exactly",
          amount:
            subtractFrom === undefined
              ? x
              : { kind: "calculate", operator: "subtract", operands: [subtractFrom, x] },
        },
      },
    ],
  };
}

describe("effect-granted card activation and play", () => {
  const scenarios = [
    {
      label: "mode variables leave too few targets",
      declaration: {
        modes: {
          declared: "announcement",
          choose: { kind: "exactly", amount: 1 },
          modes: [
            { id: "first", text: "First", targets: [oneOwner], effect: { kind: "no-op" } },
            { id: "second", text: "Second", ...variableGroup(3, 4), effect: { kind: "no-op" } },
          ],
        } satisfies GrandArchiveModeDeclaration,
      },
    },
    {
      label: "two bounded variables leave too few targets",
      declaration: {
        variables: [
          { kind: "chosen", symbol: "X", minimum: 1, maximum: 2 },
          { kind: "chosen", symbol: "Y", minimum: 2, maximum: 3 },
        ],
        targets: [
          {
            ...championPair,
            count: {
              kind: "exactly",
              amount: {
                kind: "calculate",
                operator: "add",
                operands: [
                  { kind: "variable", symbol: "X" },
                  { kind: "variable", symbol: "Y" },
                ],
              },
            },
          },
        ],
      } satisfies Pick<GrandArchiveCardResolution, "variables" | "targets">,
    },
    { label: "different owners cannot form one group", declaration: { targets: [oneOwner] } },
    {
      label: "valid group with an unaffordable cost",
      declaration: { targets: [championPair] },
      cost: 20,
    },
    { label: "no legal mode", declaration: { modes: chooseGroup(oneOwner) } },
    {
      label: "neither legal mode can pay the cost",
      declaration: { modes: chooseGroup(championPair) },
      cost: 20,
    },
    {
      label: "the only legal bounded declaration cannot pay the cost",
      declaration: variableGroup(1, 2),
      cost: 20,
    },
    {
      label: "a later mode has legal targets",
      declaration: { modes: chooseGroup(championPair) },
      invalid: { modeIds: ["first"] },
      valid: { modeIds: ["second"] },
    },
    { label: "insufficient targets for every X", declaration: variableGroup(3, 4) },
    {
      label: "a legal X",
      declaration: variableGroup(2, 4),
      invalid: { variables: { X: 3 } },
      valid: { variables: { X: 2 } },
    },
    {
      label: "a legal X beyond the search limit",
      declaration: variableGroup(0, 300, 300),
      invalid: { variables: { X: 297 } },
      valid: { variables: { X: 298 } },
    },
  ];
  for (const kind of ["activate-card", "materialize-card", "play-card"] as const) {
    for (const scenario of scenarios) {
      it(`${kind} checks complete declarations: ${scenario.label}`, () => {
        const material = kind === "materialize-card";
        const played = card(
          "group-play",
          material ? "ITEM" : "ACTION",
          { kind: material ? "memory" : "reserve", amount: scenario.cost ?? 0 },
          [
            {
              id: "groupPlay-a1",
              kind: "card-resolution",
              text: "Choose a group of champions.",
              ...scenario.declaration,
              effect: { kind: "no-op" },
            },
          ],
          material ? { supertypes: ["REGALIA"] } : {},
        );
        const source = sourceCard({
          kind,
          subject: { kind: "bound", binding: "chosen-card" },
          payCosts: true,
        });
        const fixture = setup(source, played);
        const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
        const beforeRandom = runtime.state.random;
        resolveToChoice(runtime, fixture.sourceId);
        expect(runtime.state.random).toEqual(beforeRandom);
        if (scenario.valid) {
          answer(runtime, [fixture.playedId]);
          const targets = {
            pair: Object.values(runtime.state.objects)
              .filter((o) => o.zone === "field")
              .map((o) => o.id),
          };
          const before = runtime.state;
          expect(() => answer(runtime, { targets, ...scenario.invalid })).toThrow();
          expect(runtime.state).toEqual(before);
          answer(runtime, { targets, ...scenario.valid });
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
        } else {
          expect(runtime.state.stack).toHaveLength(0);
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
        }
        expect(runtime.state.decision).toBeNull();
      });
    }
  }

  for (const kind of ["activate-card", "materialize-card", "play-card"] as const) {
    for (const scenario of ["no distinct target", "no payment", "payable"] as const) {
      it(`${kind} checks the whole target declaration before payment: ${scenario}`, () => {
        const material = kind === "materialize-card";
        const played = card(
          "two-target-play",
          material ? "ITEM" : "ACTION",
          { kind: material ? "memory" : "reserve", amount: scenario === "no payment" ? 20 : 0 },
          [
            {
              id: "twoTargetPlay-a1",
              kind: "card-resolution",
              text: "Target two different champions.",
              targets: ["first", "second"].map((id) => ({
                id,
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  player:
                    scenario === "no distinct target" || id === "second"
                      ? "controller"
                      : "each-player",
                  filter: { kind: "type", oneOf: ["CHAMPION"] },
                },
              })),
              effect: { kind: "no-op" },
            },
          ],
          material ? { supertypes: ["REGALIA"] } : {},
        );
        const source = sourceCard({
          kind,
          subject: { kind: "bound", binding: "chosen-card" },
          payCosts: true,
        });
        const fixture = setup(source, played);
        const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
        resolveToChoice(runtime, fixture.sourceId);
        if (scenario === "payable") {
          const champion = (id: string) =>
            Object.values(runtime.state.objects).find(
              (o) => o.zone === "field" && o.ownerId === grandArchivePlayerId(id),
            )!.id;
          const own = champion("p1");
          answer(runtime, [fixture.playedId]);
          const before = runtime.state;
          expect(() => answer(runtime, { targets: { first: [own], second: [own] } })).toThrow();
          expect(runtime.state).toEqual(before);
          answer(runtime, { targets: { first: [champion("p2")], second: [own] } });
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
        } else {
          expect(runtime.state.stack).toHaveLength(0);
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
        }
        expect(runtime.state.decision).toBeNull();
      });
    }
  }

  for (const kind of ["activate-card", "materialize-card", "play-card"] as const) {
    for (const target of ["ALLY", "CHAMPION"] as const) {
      it(`${kind} requires a legal ${target} target even when costs are waived`, () => {
        const material = kind === "materialize-card";
        const played = card(
          "target-dependent-play",
          material ? "ITEM" : "ACTION",
          { kind: material ? "memory" : "reserve", amount: 5 },
          [
            {
              id: "targetDependentPlay-a1",
              kind: "card-resolution",
              text: "Put a counter on the target.",
              targets: [
                {
                  id: "unit",
                  kind: "target",
                  declared: "announcement",
                  chooser: "controller",
                  count: { kind: "exactly", amount: 1 },
                  candidates: {
                    kind: "object",
                    zones: ["field"],
                    player: "each-opponent",
                    filter: { kind: "type", oneOf: [target] },
                  },
                },
              ],
              effect: {
                kind: "add-counter",
                subject: { kind: "bound", binding: "unit" },
                counter: { named: "marked" },
                amount: 1,
              },
            },
          ],
          material ? { supertypes: ["REGALIA"] } : {},
        );
        const source = sourceCard({
          kind,
          subject: { kind: "bound", binding: "chosen-card" },
          payCosts: false,
        });
        const fixture = setup(source, played);
        const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
        resolveToChoice(runtime, fixture.sourceId);
        if (target === "ALLY") {
          expect(runtime.state.decision).toBeNull();
          expect(runtime.state.stack).toHaveLength(0);
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
        } else {
          const unit = Object.values(runtime.state.objects).find(
            (o) => o.zone === "field" && o.ownerId === grandArchivePlayerId("p2"),
          )!;
          answer(runtime, [fixture.playedId]);
          const before = runtime.state;
          expect(() => answer(runtime, {})).toThrow();
          expect(() => answer(runtime, false)).toThrow();
          expect(runtime.state).toEqual(before);
          answer(runtime, { targets: { unit: [unit.id] } });
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
          expect(runtime.state.decision).toBeNull();
        }
      });
    }
  }

  for (const kind of ["activate-card", "play-card"] as const) {
    for (const discount of [0, 1]) {
      it(`${kind} checks available reserve after a discount of ${discount}`, () => {
        const played = card("two-reserve", "ACTION", { kind: "reserve", amount: 2 });
        const source = sourceCard({
          kind,
          subject: { kind: "bound", binding: "chosen-card" },
          costModifiers: [{ operation: "subtract", amount: discount }],
        });
        const fixture = setup(source, played);
        const state = new GrandArchiveTransactionKernel().transact(
          fixture.state,
          fixture.state.zones[grandArchivePlayerId("p1")].hand
            .filter((id) => id !== fixture.sourceId && id !== fixture.paymentId)
            .map((objectId) => ({
              type: "object-moved" as const,
              objectId,
              from: "hand" as const,
              to: "graveyard" as const,
            })),
        ).state;
        const runtime = new GrandArchiveMatchRuntime(fixture.program, state);
        resolveToChoice(runtime, fixture.sourceId);
        if (discount === 0) {
          expect(runtime.state.decision).toBeNull();
          expect(runtime.state.stack).toHaveLength(0);
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
          expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("hand");
          return;
        }
        answer(runtime, [fixture.playedId]);
        expect(() => answer(runtime, false)).toThrow();
        answer(runtime, { reservePayment: [{ kind: "card", cardId: fixture.paymentId }] });
        expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
        expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("memory");
      });
    }

    for (const alternative of [false, true]) {
      it(`${kind} filters a missing element before a mandatory search, alternative=${alternative}`, () => {
        const played = card("fire-only", "ACTION", { kind: "reserve", amount: 0 }, [], {
          elements: ["FIRE"],
        });
        const source = sourceCard({
          kind,
          subject: { kind: "bound", binding: "chosen-card" },
          payCosts: false,
        });
        const fixture = setup(source, played);
        const state = alternative
          ? new GrandArchiveTransactionKernel().transact(fixture.state, [
              { type: "object-moved", objectId: fixture.paymentId, from: "hand", to: "banishment" },
            ]).state
          : fixture.state;
        const runtime = new GrandArchiveMatchRuntime(fixture.program, state);
        resolveToChoice(runtime, fixture.sourceId);
        if (alternative) {
          const before = runtime.state;
          expect(() => answer(runtime, [fixture.playedId])).toThrow();
          expect(() => answer(runtime, [])).toThrow();
          expect(runtime.state).toEqual(before);
          answer(runtime, [fixture.paymentId]);
          answer(runtime, {});
          expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("effects-stack");
        } else {
          expect(runtime.state.stack).toHaveLength(0);
        }
        expect(runtime.state.decision).toBeNull();
        expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
      });
    }
  }

  for (const kind of ["activate-card", "play-card"] as const) {
    for (const extra of ["return", "reserve", "optional reserve", "choice"] as const) {
      it(`${kind} checks a mandatory additional cost and preserves alternatives: ${extra}`, () => {
        const cost = { kind: "pay-reserve", amount: 20 } as const;
        const played = card("extra", "ACTION", { kind: "reserve", amount: 1 }, [
          {
            id: "extra-a1",
            kind: "card-resolution",
            text: "Pay the additional cost.",
            additionalCost:
              extra === "return"
                ? {
                    kind: "select-and-move",
                    player: "controller",
                    from: "field",
                    to: "material-deck",
                    count: { kind: "exactly", amount: 1 },
                    filter: { kind: "supertype", oneOf: ["REGALIA"] },
                  }
                : extra === "optional reserve"
                  ? { kind: "optional", cost, bindPaidAs: "paid" }
                  : extra === "choice"
                    ? { kind: "one-of", costs: [cost, { kind: "pay-reserve", amount: 0 }] }
                    : cost,
            effect: { kind: "no-op" },
          },
        ]);
        const fixture = setup(
          sourceCard({ kind, subject: { kind: "bound", binding: "chosen-card" } }),
          played,
        );
        const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
        resolveToChoice(runtime, fixture.sourceId);
        expect(runtime.state.random).toEqual(fixture.state.random);
        if (extra === "optional reserve" || extra === "choice") {
          answer(runtime, [fixture.playedId]);
          const reservePayment = [{ kind: "card", cardId: fixture.paymentId }];
          const before = runtime.state;
          expect(() =>
            answer(runtime, {
              reservePayment,
              ...(extra === "choice" ? { costOptionIndex: 0 } : { payOptionalCost: true }),
            }),
          ).toThrow();
          expect(runtime.state).toEqual(before);
          answer(runtime, {
            reservePayment,
            ...(extra === "choice" ? { costOptionIndex: 1 } : { payOptionalCost: false }),
          });
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
          expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("memory");
        } else {
          expect(runtime.state.stack).toHaveLength(0);
          expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
          expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("hand");
        }
        expect(runtime.state.decision).toBeNull();
      });
    }
  }

  it("skips a mandatory activation with a memory shortfall without consuming randomness", () => {
    const played = card("memory", "ITEM", { kind: "memory", amount: 2 }, [], {
      supertypes: ["REGALIA"],
    });
    const fixture = setup(
      sourceCard({ kind: "activate-card", subject: { kind: "bound", binding: "chosen-card" } }),
      played,
    );
    const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
    resolveToChoice(runtime, fixture.sourceId);
    expect(runtime.state.random).toEqual(fixture.state.random);
    expect(runtime.state.decision).toBeNull();
    expect(runtime.state.stack).toHaveLength(0);
    expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
  });

  it("announces a paid activation from banishment and defers it until the parent resolves", () => {
    const played = card("paid-effect-activation", "ACTION", { kind: "reserve", amount: 1 }, [
      {
        id: "paidEffectActivation-a1",
        kind: "card-resolution",
        text: "Draw a card.",
        effect: { kind: "draw", player: "controller", amount: 1 },
      },
    ]);
    const source = sourceCard({
      kind: "activate-card",
      subject: { kind: "bound", binding: "chosen-card" },
      payCosts: true,
    });
    const fixture = setup(source, played);
    let runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
    resolveToChoice(runtime, fixture.sourceId);
    answer(runtime, [fixture.playedId]);
    expect(runtime.state.decision).toMatchObject({
      kind: "announce-effect-activation",
      playerId: grandArchivePlayerId("p1"),
      cardId: fixture.playedId,
      payCosts: true,
    });

    runtime = new GrandArchiveMatchRuntime(
      fixture.program,
      restoreGrandArchiveMatchSnapshot(
        fixture.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
      ),
    );
    answer(runtime, { reservePayment: [{ kind: "card", cardId: fixture.paymentId }] });
    expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
    expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("memory");
    expect(runtime.state.stack.at(-1)).toMatchObject({
      kind: "card-activation",
      cardId: fixture.playedId,
      controllerId: grandArchivePlayerId("p1"),
    });
  });

  it("applies effect cost modifiers and explicit element bypass", () => {
    const played = card(
      "modified-effect-activation",
      "ACTION",
      { kind: "reserve", amount: 3 },
      [],
      { elements: ["FIRE"] },
    );
    const source = sourceCard({
      kind: "activate-card",
      subject: { kind: "bound", binding: "chosen-card" },
      payCosts: true,
      ignoreElementRequirements: true,
      costModifiers: [{ operation: "subtract", amount: 3 }],
    });
    const fixture = setup(source, played);
    const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
    resolveToChoice(runtime, fixture.sourceId);
    answer(runtime, [fixture.playedId]);
    answer(runtime, {});

    expect(runtime.state.objects[fixture.playedId]?.zone).toBe("effects-stack");
    expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("hand");
  });

  it("activates without paying costs while preserving the announced stack item", () => {
    const played = card("free-effect-activation", "ACTION", { kind: "reserve", amount: 5 }, [], {
      elements: ["FIRE"],
    });
    const source = sourceCard({
      kind: "activate-card",
      subject: { kind: "bound", binding: "chosen-card" },
      payCosts: false,
      ignoreElementRequirements: true,
    });
    const fixture = setup(source, played);
    const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
    resolveToChoice(runtime, fixture.sourceId);
    answer(runtime, [fixture.playedId]);
    answer(runtime, {});

    expect(runtime.state.stack.at(-1)).toMatchObject({
      kind: "card-activation",
      cardId: fixture.playedId,
      paidCostKind: "none",
      activationPayment: [],
    });
  });

  it("dispatches generic play to materialization for a regalia card", () => {
    const played = card("generically-played-regalia", "ITEM", { kind: "memory", amount: 0 }, [], {
      supertypes: ["REGALIA"],
    });
    const source = sourceCard({
      kind: "play-card",
      subject: { kind: "bound", binding: "chosen-card" },
      payCosts: true,
    });
    const fixture = setup(source, played);
    const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
    resolveToChoice(runtime, fixture.sourceId);
    answer(runtime, [fixture.playedId]);
    expect(runtime.state.decision).toMatchObject({
      kind: "announce-effect-materialization",
      cardId: fixture.playedId,
    });
    answer(runtime, {});
    expect(runtime.state.stack.at(-1)).toMatchObject({
      kind: "materialization",
      cardId: fixture.playedId,
    });
  });

  it("plays the card tracked as banished by the resolving source", () => {
    const played = card("source-banished-action", "ACTION", { kind: "reserve", amount: 0 });
    const source = card("source-linked-play", "ACTION", { kind: "reserve", amount: 0 }, [
      {
        id: "sourceLinkedPlay-a1",
        kind: "card-resolution",
        text: "Play the card banished by this object.",
        effect: {
          kind: "play-card",
          subject: {
            kind: "each",
            collection: {
              zones: ["banishment"],
              host: { kind: "source" },
              relationship: "banished-by",
            },
          },
          payCosts: true,
        },
      },
    ]);
    const fixture = setup(source, played);
    const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
    resolveToChoice(runtime, fixture.sourceId);

    expect(runtime.state.decision).toMatchObject({
      kind: "announce-effect-activation",
      cardId: fixture.playedId,
    });
    answer(runtime, {});
    expect(runtime.state.stack.at(-1)).toMatchObject({
      kind: "card-activation",
      cardId: fixture.playedId,
    });
  });
});

describe("optional play declarations", () => {
  for (const route of ["play-action", "play-regalia", "activate-card", "materialize-card"] as const)
    for (const optional of [false, true])
      for (const complete of [false, true])
        it(`preserves payment, decline, and continuation across restore: route=${route}, optional=${optional}, complete=${complete}`, () => {
          const material = route === "play-regalia" || route === "materialize-card";
          const played = card(
            `optional-${route}`,
            material ? "ITEM" : "ACTION",
            material ? { kind: "memory", amount: 0 } : { kind: "reserve", amount: 1 },
            [],
            material ? { supertypes: ["REGALIA"] } : {},
          );
          const play: GrandArchiveEffect = {
            kind: route === "play-action" || route === "play-regalia" ? "play-card" : route,
            subject: { kind: "bound", binding: "chosen-card" },
            payCosts: true,
          };
          const source = sourceCard({
            kind: "sequence",
            effects: [
              optional
                ? { kind: "optional", player: "controller", allOrNothing: true, effect: play }
                : play,
              { kind: "draw", player: "controller", amount: 1 },
            ],
          });
          const fixture = setup(source, played);
          let runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
          resolveToChoice(runtime, fixture.sourceId);
          answer(runtime, [fixture.playedId]);
          if (optional) answer(runtime, true);
          const kind = material ? "announce-effect-materialization" : "announce-effect-activation";
          expect(runtime.state.decision).toMatchObject({ kind });
          const p1 = grandArchivePlayerId("p1");
          expect(
            listGrandArchiveLegalCommands(fixture.program, runtime.state, p1).some(
              ({ command }) => command.move === "answer-decision" && command.answer === false,
            ),
          ).toBe(optional);
          runtime = new GrandArchiveMatchRuntime(
            fixture.program,
            restoreGrandArchiveMatchSnapshot(
              fixture.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
            ),
          );
          const before = runtime.state;
          expect(() =>
            answer(runtime, material ? { floatingMemoryCardIds: [fixture.playedId] } : {}),
          ).toThrow();
          expect(runtime.state).toEqual(before);
          if (!optional) {
            expect(() => answer(runtime, false)).toThrow();
            expect(runtime.state).toEqual(before);
          }
          const deckBefore = Object.values(runtime.state.objects).filter(
            (object) => object.ownerId === p1 && object.zone === "main-deck",
          ).length;
          if (optional && !complete) answer(runtime, false);
          else
            answer(
              runtime,
              material ? {} : { reservePayment: [{ kind: "card", cardId: fixture.paymentId }] },
            );
          expect(runtime.state.decision).toBeNull();
          expect(runtime.state.objects[fixture.playedId]!.zone).toBe(
            optional && !complete ? "banishment" : "effects-stack",
          );
          expect(runtime.state.objects[fixture.paymentId]!.zone).toBe(
            !material && (!optional || complete) ? "memory" : "hand",
          );
          expect(
            Object.values(runtime.state.objects).filter(
              (object) => object.ownerId === p1 && object.zone === "main-deck",
            ),
          ).toHaveLength(deckBefore - 1);
        });
});

it("restores an effect activation decision and decodes compact counter payments atomically", () => {
  const played = card("counter-paid-effect-activation", "ACTION", { kind: "reserve", amount: 0 }, [
    {
      id: "counterPaidEffect-a1",
      kind: "card-resolution",
      text: "Remove two counters as an additional cost.",
      additionalCost: {
        kind: "select-and-remove-counters",
        player: "controller",
        counter: "static",
        count: { kind: "exactly", amount: 2 },
        singleObject: true,
      },
      effect: { kind: "no-op" },
    },
  ]);
  const source = sourceCard({
    kind: "activate-card",
    subject: { kind: "bound", binding: "chosen-card" },
    payCosts: true,
  });
  const fixture = setup(source, played);
  const championObject = Object.values(fixture.state.objects).find(
    (object) => object.ownerId === "p1" && object.definitionId === champion.canonicalId,
  )!;
  const counted = {
    ...fixture.state,
    objects: {
      ...fixture.state.objects,
      [championObject.id]: { ...championObject, counters: { static: 2 } },
    },
  };
  let runtime = new GrandArchiveMatchRuntime(fixture.program, counted);
  resolveToChoice(runtime, fixture.sourceId);
  answer(runtime, [fixture.playedId]);
  runtime = new GrandArchiveMatchRuntime(
    fixture.program,
    restoreGrandArchiveMatchSnapshot(
      fixture.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
    ),
  );
  const before = structuredClone(runtime.state);
  const payment = (objectId: string, amount: number) => ({
    costSelections: [{ kind: "counter-allocation", allocations: [{ objectId, amount }] }],
  });
  for (const invalid of [
    payment(championObject.id, 3),
    payment("unknown-card", 2),
    payment(championObject.id, -1),
  ]) {
    expect(() => answer(runtime, invalid)).toThrow();
    expect(runtime.state).toEqual(before);
  }
  answer(runtime, payment(championObject.id, 2));
  expect(runtime.state.objects[championObject.id]!.counters.static ?? 0).toBe(0);
  expect(runtime.state.objects[fixture.playedId]!.zone).toBe("effects-stack");
});

it("restores an effect activation decision and accepts an explicit Floating Memory component", () => {
  const played = card("memory-paid-effect-activation", "ACTION", { kind: "reserve", amount: 0 }, [
    {
      id: "memoryPaidEffect-a1",
      kind: "card-resolution",
      text: "Pay one memory as an additional cost.",
      additionalCost: { kind: "pay-memory", amount: 1 },
      effect: { kind: "no-op" },
    },
  ]);
  const paymentCard = card("effect-floating-memory", "ACTION", { kind: "reserve", amount: 0 }, [
    {
      id: "effectFloatingMemory-a1",
      kind: "static",
      staticKind: "intrinsic",
      text: "Floating Memory",
      keyword: { name: "floating-memory" },
    },
  ]);
  const source = sourceCard({
    kind: "activate-card",
    subject: { kind: "bound", binding: "chosen-card" },
    payCosts: true,
  });
  const fixture = setup(source, played, paymentCard);
  const payment = fixture.state.objects[fixture.paymentId]!;
  const state = new GrandArchiveTransactionKernel().transact(fixture.state, [
    {
      type: "object-moved",
      objectId: payment.id,
      from: payment.zone,
      to: "graveyard",
      actorId: grandArchivePlayerId("p1"),
      cause: { kind: "rule", rule: "fixture" },
    },
  ]).state;
  let runtime = new GrandArchiveMatchRuntime(fixture.program, state);
  resolveToChoice(runtime, fixture.sourceId);
  answer(runtime, [fixture.playedId]);
  runtime = new GrandArchiveMatchRuntime(
    fixture.program,
    restoreGrandArchiveMatchSnapshot(
      fixture.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
    ),
  );
  const before = structuredClone(runtime.state);
  const declaration = (ids: readonly string[]) => ({
    costPaymentOrders: [{ path: [], order: [0, 1] }],
    costSelections: [{ kind: "memory-payment", floatingMemoryCardIds: ids }],
  });
  for (const invalid of [
    declaration(["unknown"]),
    declaration([payment.id, payment.id]),
    declaration([fixture.playedId]),
  ]) {
    expect(() => answer(runtime, invalid)).toThrow();
    expect(runtime.state).toEqual(before);
  }
  answer(runtime, declaration([payment.id]));
  expect(runtime.state.objects[payment.id]!.zone).toBe("banishment");
  expect(runtime.state.objects[fixture.playedId]!.zone).toBe("effects-stack");
});

describe("mandatory effect plays with no legal announcement", () => {
  for (const losePayment of [false, true]) {
    it(`checks the reserve at the later instruction when the preceding move takes the payment=${losePayment}`, () => {
      const played = card("later-play", "ACTION", { kind: "reserve", amount: 1 });
      const source = sourceCard({
        kind: "sequence",
        effects: [
          {
            kind: "move",
            subject: {
              kind: "each",
              collection: { zones: ["hand"], player: losePayment ? "controller" : "opponent" },
            },
            from: "hand",
            destination: { zone: "graveyard" },
          },
          { kind: "activate-card", subject: { kind: "bound", binding: "chosen-card" } },
          { kind: "draw", player: "controller", amount: 1 },
        ],
      });
      const fixture = setup(source, played);
      let runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
      const p = grandArchivePlayerId("p1");
      const deckSize = runtime.state.zones[p]["main-deck"].length;
      resolveToChoice(runtime, fixture.sourceId);
      expect(runtime.state.decision?.kind).toBe("resolve-effect-choice");
      answer(runtime, [fixture.playedId]);
      runtime = new GrandArchiveMatchRuntime(
        fixture.program,
        restoreGrandArchiveMatchSnapshot(
          fixture.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
        ),
      );
      if (!losePayment) {
        expect(runtime.state.decision?.kind).toBe("announce-effect-activation");
        expect(() => answer(runtime, false)).toThrow();
        answer(runtime, { reservePayment: [{ kind: "card", cardId: fixture.paymentId }] });
      }
      expect(runtime.state.decision).toBeNull();
      expect(runtime.state.objects[fixture.paymentId]?.zone).toBe(
        losePayment ? "graveyard" : "memory",
      );
      expect(runtime.state.objects[fixture.playedId]?.zone).toBe(
        losePayment ? "banishment" : "effects-stack",
      );
      expect(runtime.state.zones[p]["main-deck"]).toHaveLength(deckSize - 1);
    });
  }
  for (const kind of ["activate-card", "play-card"] as const) {
    for (const reason of ["elements", "reserve", "targets", "counters"] as const) {
      if (kind === "play-card" && reason === "counters") continue;
      it(`continues after ${kind} cannot satisfy ${reason} in a public zone`, () => {
        const played = card(
          "impossible-play",
          "ACTION",
          { kind: "reserve", amount: reason === "reserve" ? 30 : 1 },
          reason === "targets"
            ? [
                {
                  id: "noTarget-a1",
                  kind: "card-resolution",
                  text: "Destroy target item.",
                  targets: [
                    {
                      kind: "target",
                      id: "item",
                      declared: "announcement",
                      chooser: "controller",
                      unique: true,
                      count: { kind: "exactly", amount: 1 },
                      candidates: {
                        kind: "object",
                        zones: ["field"],
                        filter: { kind: "type", oneOf: ["ITEM"] },
                      },
                    },
                  ],
                  effect: { kind: "destroy", subject: { kind: "bound", binding: "item" } },
                },
              ]
            : [],
          reason === "elements" ? { elements: ["FIRE"] } : {},
        );
        const source = sourceCard({
          kind: "sequence",
          effects: [
            {
              kind,
              subject: { kind: "bound", binding: "chosen-card" },
              ...(reason === "counters"
                ? {
                    reservePaymentMethod: {
                      kind: "remove-counter" as const,
                      subject: { kind: "source" as const },
                      counter: { named: "glimmer" },
                    },
                  }
                : {}),
            },
            { kind: "draw", player: "controller", amount: 1 },
          ],
        });
        const fixture = setup(source, played);
        const runtime = new GrandArchiveMatchRuntime(fixture.program, fixture.state);
        const deckCount = () =>
          Object.values(runtime.state.objects).filter(
            (o) => o.ownerId === "p1" && o.zone === "main-deck",
          ).length;
        const before = deckCount();
        resolveToChoice(runtime, fixture.sourceId);
        // No valid public selection means the entire nested choice is skipped.
        expect(runtime.state.decision).toBeNull();
        expect(runtime.state.stack).toHaveLength(0);
        expect(runtime.state.objects[fixture.playedId]?.zone).toBe("banishment");
        expect(deckCount()).toBe(before);
      });
    }
  }

  it("rechecks a later activation after the previous announcement spends the last available reserve", () => {
    const played = card("multiple-direct-plays", "ACTION", { kind: "reserve", amount: 1 });
    const source = card("multiple-source", "ACTION", { kind: "reserve", amount: 0 }, [
      {
        id: "multiple-a1",
        kind: "card-resolution",
        text: "Activate each banished card, then draw.",
        effect: {
          kind: "sequence",
          effects: [
            {
              kind: "activate-card",
              subject: {
                kind: "each",
                collection: { zones: ["banishment"], player: "controller" },
              },
            },
            { kind: "draw", player: "controller", amount: 1 },
          ],
        },
      },
    ]);
    const fixture = setup(
      source,
      played,
      card("second-activation", "ACTION", { kind: "reserve", amount: 1 }),
    );
    const other = Object.values(fixture.state.objects).find(
      (o) => o.zone === "main-deck" && o.ownerId === "p1",
    )!;
    const p1 = grandArchivePlayerId("p1");
    const state = new GrandArchiveTransactionKernel().transact(fixture.state, [
      { type: "object-moved", objectId: other.id, from: "main-deck", to: "banishment" },
      ...Object.values(fixture.state.objects)
        .filter(
          (o) =>
            o.ownerId === p1 &&
            o.zone === "hand" &&
            ![fixture.sourceId, fixture.paymentId].includes(o.id),
        )
        .map((o) => ({
          type: "object-moved" as const,
          objectId: o.id,
          from: o.zone,
          to: "main-deck" as const,
        })),
    ]).state;
    const runtime = new GrandArchiveMatchRuntime(fixture.program, state);
    resolveToChoice(runtime, fixture.sourceId);
    expect(runtime.state.decision?.kind).toBe("announce-effect-activation");
    expect(() => answer(runtime, false)).toThrow();
    answer(runtime, { reservePayment: [{ kind: "card", cardId: fixture.paymentId }] });
    expect(runtime.state.decision).toBeNull();
    expect(runtime.state.stack).toHaveLength(1);
    expect(
      Object.values(runtime.state.objects).filter((o) => o.ownerId === p1 && o.zone === "hand"),
    ).toHaveLength(1);
    expect(runtime.state.objects[fixture.paymentId]?.zone).toBe("memory");
    expect(
      [runtime.state.objects[fixture.playedId]!.zone, runtime.state.objects[other.id]!.zone].sort(),
    ).toEqual(["banishment", "effects-stack"]);
  });
});
