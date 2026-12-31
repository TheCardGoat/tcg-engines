import { describe, expect, it } from "vitest";
import {
  aliceTriflesRoyalty,
  goldenGambit,
  pawnPiece,
  fastCure,
  fireball,
  spiritOfFire,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { grandArchiveObjectId, grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  listGrandArchiveLegalCommands,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
  type InteractionPreviewRequest,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchiveCardActionId, grandArchivePreviewView } from "./interaction-preview.ts";

function fixture(
  attack = false,
  prepare = false,
  imbue = false,
  ephemerate = false,
  brew = false,
  kindle = false,
  contribution = false,
  counterContribution = false,
  printedMemory = false,
) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const prepareAbilities: GrandArchiveExecutableAbility[] = prepare
    ? [
        {
          id: "nativePrepare-a1",
          kind: "static",
          staticKind: "intrinsic",
          text: "Prepare 1",
          keyword: { name: "prepare", value: 1 },
        },
        {
          id: "nativePrepare-a2",
          kind: "static",
          staticKind: "intrinsic",
          text: "Prepare 2",
          keyword: { name: "prepare", value: 2 },
        },
      ]
    : [];
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "native-card-preview",
    slug: "native-card-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "native-card-preview:face:default",
        catalogId: "native-card-preview",
        name: "Native card preview",
        ...(attack
          ? {
              speed: "slow" as const,
              typeLine: { ...fireball.layout.face.typeLine, types: ["ATTACK" as const] },
              stats: { power: 1 },
            }
          : {}),
        cost: printedMemory
          ? { kind: "memory", amount: 2 }
          : { kind: "reserve", amount: { kind: "variable", symbol: "X" } },
        abilities: [
          ...prepareAbilities,
          ...(contribution
            ? [
                {
                  id: "nativeContribution-a1" as const,
                  kind: "static" as const,
                  staticKind: "effects" as const,
                  text: "Sacrifice an ally to pay 32 reserve.",
                  effects: [
                    {
                      kind: "rule-modification" as const,
                      mode: "payment-contribution" as const,
                      action: "pay-cost" as const,
                      subject: { kind: "source" as const },
                      costKind: "reserve" as const,
                      cost: counterContribution
                        ? {
                            kind: "select-and-remove-counters" as const,
                            player: "controller" as const,
                            counter: "static" as const,
                            count: { kind: "up-to" as const, amount: 4 },
                            objectFilter: { kind: "type" as const, oneOf: ["ALLY" as const] },
                          }
                        : {
                            kind: "select-and-sacrifice" as const,
                            player: "controller" as const,
                            count: { kind: "exactly" as const, amount: 1 },
                            filter: { kind: "type" as const, oneOf: ["ALLY" as const] },
                          },
                      amount: counterContribution ? 8 : 32,
                      contributionBasis: counterContribution
                        ? ("per-paid-object" as const)
                        : ("total" as const),
                      duration: { kind: "while-source-in-functional-zone" as const },
                    },
                  ] as const,
                },
              ]
            : []),
          ...(kindle
            ? [
                {
                  id: "nativeKindle-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Kindle 32",
                  keyword: { name: "kindle" as const, value: 32 },
                },
              ]
            : []),
          ...(brew
            ? [
                {
                  id: "nativeBrew-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Brew two Woodland Squirrels",
                  keyword: {
                    name: "brew" as const,
                    requirements: [
                      { kind: "name" as const, value: "Woodland Squirrels", count: 2 },
                    ] as const,
                  },
                },
              ]
            : []),
          ...(ephemerate
            ? [
                {
                  id: "nativeEphemerate-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Ephemerate 32",
                  keyword: {
                    name: "ephemerate" as const,
                    cost: { kind: "pay-reserve" as const, amount: 32 },
                  },
                },
              ]
            : []),
          ...(imbue
            ? [
                {
                  id: "nativeImbue-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Norm Imbue 32",
                  keyword: {
                    name: "imbue" as const,
                    value: 32,
                    elementRequirement: { element: "NORM" as const },
                  },
                },
              ]
            : []),
          {
            id: "native-card-preview-a1",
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
            additionalCost: {
              kind: "select-and-move",
              player: "controller",
              from: "hand",
              to: "graveyard",
              count: { kind: "exactly", amount: 1 },
            },
            effect: {
              kind: "add-counter",
              subject: { kind: "bound", binding: "champion" },
              counter: { named: "card-preview" },
              amount: { kind: "variable", symbol: "X" },
            },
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
        hand: [
          ...(ephemerate ? [] : [card]),
          ...Array.from({ length: kindle ? 3 : 35 }, () => woodlandSquirrels),
        ],
        ...(printedMemory
          ? {
              graveyard: [fastCure, fastCure],
              memory: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            }
          : {}),
        ...(ephemerate ? { graveyard: [card] } : {}),
        ...(kindle ? { graveyard: Array.from({ length: 35 }, () => fireball) } : {}),
        ...(brew || contribution
          ? { field: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels] }
          : {}),
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { hand: [card] } },
  });
  const command = {
    move: "activate-card" as const,
    cardId: game.player("p1").card(card).objectId,
    ...(brew ? { activationMethod: "brew" as const } : {}),
    ...(ephemerate ? { activationMethod: "ephemerate" as const } : {}),
  };
  if (!kindle)
    expect(
      listGrandArchiveLegalCommands(game.program, game.state, game.player("p1").id).some(
        (entry) =>
          entry.command.move === "activate-card" && entry.command.cardId === command.cardId,
      ),
    ).toBe(false);
  const attackUnit = game.player("p1").card(spiritOfFire).objectId;
  let staged = prepare
    ? {
        ...game.state,
        objects: {
          ...game.state.objects,
          [attackUnit]: {
            ...game.state.objects[attackUnit]!,
            counters: { ...game.state.objects[attackUnit]!.counters, preparation: 3 },
          },
        },
      }
    : game.state;
  if (counterContribution) {
    staged = {
      ...staged,
      objects: {
        ...staged.objects,
        ...Object.fromEntries(
          game
            .player("p1")
            .cards(woodlandSquirrels, { zone: "field" })
            .map((ally) => [
              ally.objectId,
              { ...staged.objects[ally.objectId]!, counters: { static: 2 } },
            ]),
        ),
      },
    };
  }
  const server = new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(staged))),
      ),
    ),
  );
  const actionId = grandArchiveCardActionId(command);
  const request: InteractionPreviewRequest = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    actionId,
    stateVersion: server.getStateID(),
    values: {},
  };
  const preview = (values: Record<string, InteractionSubmissionValue>) => {
    const result = server.previewInteraction("p1", { ...request, values });
    expect(InteractionPreviewResult.safeParse(result).success, JSON.stringify(result)).toBe(true);
    return result;
  };
  const target = game.player("p2").card(spiritOfFire).objectId;
  const hand = game
    .player("p1")
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((card) => card.objectId);
  const contributionRule = `static:${command.cardId}:nativeContribution-a1:0`;
  const values: Record<string, InteractionSubmissionValue> = {
    ...(contribution
      ? {
          "payment:contributions": [contributionRule],
          [`payment:contribution:${encodeURIComponent(contributionRule)}:selection:0`]:
            counterContribution
              ? Object.fromEntries(
                  game
                    .player("p1")
                    .cards(woodlandSquirrels, { zone: "field" })
                    .slice(1)
                    .map((ally) => [ally.objectId, 2]),
                )
              : [game.player("p1").cards(woodlandSquirrels, { zone: "field" })[2]!.objectId],
        }
      : {}),
    ...(prepare ? { prepare: [`${actionId}:prepare:1`, `${actionId}:prepare:0`] } : {}),
    ...(attack ? { "attack-unit": [attackUnit] } : {}),
    "variable:X": 32,
    "target:champion": [target],
    ...(printedMemory
      ? {
          "payment:floating-memory": game
            .player("p1")
            .cards(fastCure)
            .map((ref) => ref.objectId),
        }
      : { "payment:order:": ["1", "0"] }),
    "payment:selection:0": [hand[0]!],
    ...(kindle
      ? {
          "payment:kindle": game
            .player("p1")
            .cards(fireball, { zone: "graveyard" })
            .slice(3)
            .map((ref) => ref.objectId),
        }
      : {}),
    ...(brew
      ? {
          "payment:brew": game
            .player("p1")
            .cards(woodlandSquirrels, { zone: "field" })
            .slice(1)
            .map((card) => card.objectId),
        }
      : kindle || contribution || printedMemory
        ? {}
        : { "payment:reserve:0": hand.slice(3).map((id) => `card:${id}`) }),
  };
  return {
    game,
    server,
    command,
    card,
    actionId,
    request,
    preview,
    values,
    hand,
    target,
    attackUnit,
  };
}
const context = { gameId: "native-card-preview", sourceAuthority: "server" as const };

it.each([{ order: ["0", "1"] }, { order: ["1", "0"] }])(
  "offers Golden Gambit when the bot misses its sacrifice, payment order=%o",
  ({ order }) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [aliceTriflesRoyalty],
        zones: {
          hand: [
            goldenGambit,
            woodlandSquirrels,
            woodlandSquirrels,
            woodlandSquirrels,
            woodlandSquirrels,
          ],
          field: [pawnPiece],
          "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1");
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    const source = p.card(goldenGambit);
    const pawn = p.card(pawnPiece);
    const hand = p.cards(woodlandSquirrels, { zone: "hand" }).map((ref) => ref.objectId);
    const deck = p.zone("main-deck").map((ref) => ref.objectId);
    expect(
      p
        .legalCommands()
        .some(
          ({ command }) => command.move === "activate-card" && command.cardId === source.objectId,
        ),
    ).toBe(false);
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      ),
    );
    const actionId = grandArchiveCardActionId({ move: "activate-card", cardId: source.objectId });
    expect(
      server.getInteractionView("p1").actions.find((action) => action.id === actionId),
    ).toMatchObject({
      intent: "play-card",
      requiresPreview: true,
      source: { instanceId: source.objectId },
    });
    const before = structuredClone(server.runtime.state);
    const ready = server.previewInteraction("p1", {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      actionId,
      stateVersion: server.getStateID(),
      values: {
        "payment:order:": order,
        "payment:reserve:0": hand.map((id) => `card:${id}`),
        "payment:selection:0": [pawn.objectId],
      },
    });
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(server.runtime.state).toEqual(before);
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
    });
    expect(server.submitInteraction("p2", submission, context).success).toBe(false);
    expect(server.runtime.state).toEqual(before);
    expect(server.submitInteraction("p1", submission, context).success).toBe(true);
    expect(server.runtime.state.stack).toHaveLength(2);
    expect(server.runtime.state.objects[pawn.objectId]?.zone).not.toBe("field");
    expect(server.runtime.state.zones[p.id].memory).toEqual(hand);
    for (let step = 0; step < 4; step++) {
      const actor = server.runtime.state.opportunity?.holderId;
      if (!actor) throw new Error("Expected Opportunity");
      const view = server.getInteractionView(actor);
      const action = view.actions.find((entry) => entry.intent === "pass");
      if (!action) throw new Error("Expected pass");
      expect(
        server.submitInteraction(
          actor,
          buildInteractionSubmission({ view, action, values: {} }),
          context,
        ).success,
      ).toBe(true);
    }
    expect(server.runtime.state.stack).toHaveLength(0);
    expect(server.runtime.state.zones[p.id].hand).toEqual(deck.slice(0, 2));
    expect(server.runtime.state.objects[source.objectId]?.zone).toBe("graveyard");
  },
);

describe("native card player actions", () => {
  it.each([
    { attack: false, prepare: false },
    { attack: true, prepare: false },
    { attack: false, prepare: true },
  ])(
    "exposes a card above the bot cap and commits a restored declaration (%o)",
    ({ attack, prepare }) => {
      const { server, command, actionId, preview, values, target, hand, attackUnit } = fixture(
        attack,
        prepare,
      );
      const before = structuredClone(server.runtime.state);
      expect(
        server.getInteractionView("p1").actions.find((entry) => entry.id === actionId),
      ).toMatchObject({
        intent: "play-card",
        requiresPreview: true,
        source: { instanceId: command.cardId },
        inputs: prepare
          ? [{ id: "prepare", kind: "ordering", min: 0, max: 2 }]
          : attack
            ? [
                {
                  id: "attack-unit",
                  kind: "entity-selection",
                  role: "cost",
                  min: 1,
                  max: 1,
                  candidates: [{ entity: { instanceId: attackUnit } }],
                },
              ]
            : [{ id: "variable:X", min: 30, max: 40 }],
      });
      expect(
        server.getViewerResources({ role: "player", actorId: "p1" })
          .interactionCommandNamesByActionId?.[actionId],
      ).toBe("activate-card");
      const payment = preview({ ...values, "payment:reserve:0": [] });
      if (payment.status === "unavailable") throw new Error(payment.message);
      const input = payment.action.inputs.at(-1);
      expect(input).toMatchObject({ kind: "option-selection", min: 32, max: 32 });
      if (input?.kind !== "option-selection") throw new Error("Expected reserve selection");
      expect(
        input.options.some(
          (option) =>
            option.entity?.instanceId === command.cardId || option.entity?.instanceId === hand[0],
        ),
      ).toBe(false);
      const ready = preview(values);
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      const submission = buildInteractionSubmission({
        view: grandArchivePreviewView("p1", ready),
        action: ready.action,
        values: ready.values,
        correlationId: "native-card-commit",
      });
      expect(server.runtime.state).toEqual(before);
      expect(server.submitInteraction("p1", submission, context).success).toBe(true);
      if (prepare) {
        expect(ready.values.prepare).toEqual(values.prepare);
        expect(server.runtime.state.objects[attackUnit]!.counters.preparation).toBe(0);
        expect(server.runtime.state.stack.at(-1)?.activationStates).toContain("prepared");
      }
      for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
        const actor = server.runtime.state.opportunity?.holderId;
        if (!actor) throw new Error("Expected Opportunity");
        const view = server.getInteractionView(actor);
        const action = view.actions.find((action) => action.intent === "pass");
        if (!action) throw new Error("Expected pass");
        expect(
          server.submitInteraction(
            actor,
            buildInteractionSubmission({ view, action, values: {} }),
            context,
          ).success,
        ).toBe(true);
      }
      expect(server.runtime.state.objects[target]!.counters["named:card-preview"]).toBe(32);
      expect(server.runtime.state.objects[command.cardId]!.zone).toBe(
        attack ? "intent" : "graveyard",
      );
      if (attack) {
        expect(server.runtime.state.objects[attackUnit]!.states.has("rested")).toBe(true);
        expect(server.runtime.state.decision).toMatchObject({
          kind: "declare-resolved-attack",
          attackerCandidates: [attackUnit],
        });
      }
      expect(server.submitInteraction("p1", submission, context)).toMatchObject({
        success: false,
        errorCode: "duplicate_interaction",
      });
    },
  );

  it("requires an explicit Prepare choice and rejects forged indexes without mutation", () => {
    const { server, preview, values, attackUnit, actionId } = fixture(false, true);
    const before = structuredClone(server.runtime.state);
    expect(preview({}).status).toBe("incomplete");
    for (const prepare of [["0", "0"], ["2"]])
      expect(
        preview({ ...values, prepare: prepare.map((index) => `${actionId}:prepare:${index}`) })
          .status,
      ).toBe("invalid");
    for (const prepare of [
      ["-1"],
      ["0.5"],
      ["0"],
      [`${actionId}:prepare:-1`],
      [`${actionId}:prepare:0.5`],
      ["another-action:prepare:0"],
      "0",
    ])
      expect(preview({ ...values, prepare }).status).toBe("unavailable");
    expect(server.runtime.state).toEqual(before);
    const declined = preview({ ...values, prepare: [] });
    if (declined.status !== "ready") throw new Error(JSON.stringify(declined));
    expect(
      server.submitInteraction(
        "p1",
        buildInteractionSubmission({
          view: grandArchivePreviewView("p1", declined),
          action: declined.action,
          values: declined.values,
        }),
        context,
      ).success,
    ).toBe(true);
    expect(server.runtime.state.objects[attackUnit]!.counters.preparation).toBe(3);
    expect(server.runtime.state.stack.at(-1)?.activationStates ?? []).not.toContain("prepared");
  });

  it("rejects forged attack units and revalidates the unit on submission", () => {
    const { server, preview, values, target, hand, attackUnit } = fixture(true);
    const before = structuredClone(server.runtime.state);
    expect(preview({ ...values, "attack-unit": [target] }).status).toBe("invalid");
    expect(preview({ ...values, "attack-unit": [hand[0]!] }).status).toBe("invalid");
    expect(preview({ ...values, "attack-unit": [attackUnit, attackUnit] }).status).toBe(
      "unavailable",
    );
    expect(preview({ ...values, "attack-unit": attackUnit }).status).toBe("unavailable");
    const ready = preview(values);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
    });
    expect(
      server.submitInteraction(
        "p1",
        { ...submission, values: { ...submission.values, "attack-unit": [target] } },
        context,
      ).success,
    ).toBe(false);
    expect(server.runtime.state).toEqual(before);
  });

  it("rejects hidden sources, malformed payments and stale requests without mutation", () => {
    const { game, server, command, card, request, preview, values, hand } = fixture();
    const before = structuredClone(server.runtime.state);
    expect(
      server.previewInteraction("p1", {
        ...request,
        actionId: grandArchiveCardActionId({
          ...command,
          cardId: game.player("p2").card(card).objectId,
        }),
      }).status,
    ).toBe("unavailable");
    expect(server.previewInteraction("p2", request).status).toBe("unavailable");
    expect(
      server.previewInteraction("p1", { ...request, stateVersion: request.stateVersion - 1 })
        .status,
    ).toBe("unavailable");
    const forged = preview({
      ...values,
      "payment:reserve:0": [`card:${command.cardId}`, ...hand.slice(4).map((id) => `card:${id}`)],
    });
    expect(forged.status).toBe("invalid");
    const ready = preview(values);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
    });
    expect(
      server.submitInteraction(
        "p1",
        { ...submission, requestId: `${submission.requestId}:forged` },
        context,
      ).success,
    ).toBe(false);
    expect(server.runtime.state).toEqual(before);
  });
});

it("previews Imbue reserve identities above the bot cap and rejects forged declarations", () => {
  const { server, preview, values, hand, target, command } = fixture(false, false, true);
  const { ["payment:reserve:0"]: reserve, ...rest } = values;
  const declared = { ...rest, imbue: true, "imbue-payment": reserve! };
  expect(preview({})).toMatchObject({
    status: "incomplete",
    action: { inputs: [{ id: "imbue", kind: "boolean" }] },
  });
  const sources = preview({ imbue: true });
  if (sources.status === "unavailable") throw new Error(sources.message);
  expect(sources.action.inputs.at(-1)).toMatchObject({
    id: "imbue-payment",
    max: 35,
    options: expect.arrayContaining([
      {
        id: `card:${hand.at(-1)}`,
        entity: expect.anything(),
        text: expect.anything(),
        enabled: true,
      },
    ]),
  });
  const before = structuredClone(server.runtime.state);
  for (const id of [command.cardId, target])
    expect(preview({ ...declared, "imbue-payment": [`card:${id}`] }).status).toBe("invalid");
  expect(
    preview({ ...declared, "imbue-payment": [`card:${hand[0]}`, `card:${hand[0]}`] }).status,
  ).toBe("invalid");
  expect(preview({ ...declared, "payment:reserve:0": reserve! }).status).toBe("unavailable");
  expect(preview({ ...declared, imbue: "yes" }).status).toBe("unavailable");
  const ready = preview(declared);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  expect(ready.action.inputs.some((input) => input.id.startsWith("payment:reserve:"))).toBe(false);
  expect(ready.values["imbue-payment"]).toEqual(reserve);
  expect(server.runtime.state).toEqual(before);
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "imbue-commit",
  });
  expect(server.submitInteraction("p1", submission, context).success).toBe(true);
  expect(server.runtime.state.stack.at(-1)?.activationStates).toContain("imbued");
  for (const id of hand.slice(3))
    expect(server.runtime.state.objects[id]).toMatchObject({ zone: "memory", facing: "face-down" });
  expect(server.submitInteraction("p1", submission, context)).toMatchObject({
    success: false,
    errorCode: "duplicate_interaction",
  });
});

it("keeps Imbue revelation optional and ignores abandoned revealed-payment drafts", () => {
  const { server, preview, values } = fixture(false, false, true);
  const ready = preview({ ...values, imbue: false, "imbue-payment": ["card:stale-id"] });
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  expect(ready.ignoredInputIds).toContain("imbue-payment");
  expect(
    server.submitInteraction(
      "p1",
      buildInteractionSubmission({
        view: grandArchivePreviewView("p1", ready),
        action: ready.action,
        values: ready.values,
      }),
      context,
    ).success,
  ).toBe(true);
  expect(server.runtime.state.stack.at(-1)?.activationStates ?? []).not.toContain("imbued");
});

it("discovers an Ephemerate method, preserves its identity through restore and revalidates submission", () => {
  const { server, command, actionId, preview, values, target } = fixture(false, false, false, true);
  expect(actionId).not.toBe(grandArchiveCardActionId({ ...command, activationMethod: undefined }));
  expect(
    server.getInteractionView("p1").actions.find((action) => action.id === actionId),
  ).toMatchObject({
    text: { key: "Ephemerate Native card preview" },
    source: { zoneId: "graveyard" },
    requiresPreview: true,
  });
  const ready = preview(values);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  const before = structuredClone(server.runtime.state);
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "ephemerate-commit",
  });
  expect(server.submitInteraction("p2", submission, context).success).toBe(false);
  expect(
    server.submitInteraction(
      "p1",
      {
        ...submission,
        actionId: grandArchiveCardActionId({ ...command, activationMethod: undefined }),
      },
      context,
    ).success,
  ).toBe(false);
  expect(server.runtime.state).toEqual(before);
  expect(server.submitInteraction("p1", submission, context).success).toBe(true);
  expect(server.runtime.state.stack.at(-1)?.activationStates).toContain("ephemeral");
  for (const actor of ["p1", "p2"]) {
    const view = server.getInteractionView(actor);
    const action = view.actions.find((action) => action.intent === "pass");
    if (!action) throw new Error("Expected Opportunity");
    expect(
      server.submitInteraction(
        actor,
        buildInteractionSubmission({ view, action, values: {} }),
        context,
      ).success,
    ).toBe(true);
  }
  expect(server.runtime.state.objects[command.cardId]!.zone).toBe("banishment");
  expect(server.runtime.state.objects[target]!.counters["named:card-preview"]).toBe(32);
});

it("discovers Brew independently of normal activation and revalidates ingredients on submission", () => {
  const { server, command, actionId, preview, values, target } = fixture(
    false,
    false,
    false,
    false,
    true,
  );
  expect(
    server.getInteractionView("p1").actions.find((action) => action.id === actionId),
  ).toMatchObject({ text: { key: "Brew Native card preview" }, requiresPreview: true });
  const ingredients = values["payment:brew"];
  if (!Array.isArray(ingredients)) throw new Error("Expected ingredient ids");
  const missing = preview({ ...values, "payment:brew": [] });
  expect(missing.status).toBe("invalid");
  const ready = preview(values);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  expect(ready.action.inputs.find((input) => input.id === "payment:brew")).toMatchObject({
    kind: "entity-selection",
    role: "cost",
    min: 2,
    max: 2,
  });
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "brew-commit",
  });
  const before = structuredClone(server.runtime.state);
  expect(server.submitInteraction("p2", submission, context).success).toBe(false);
  expect(preview({ ...values, "payment:brew": [ingredients[0]!, ingredients[0]!] }).status).toBe(
    "invalid",
  );
  expect(preview({ ...values, "payment:brew": [target, ingredients[0]!] }).status).toBe("invalid");
  expect(
    server.submitInteraction(
      "p1",
      {
        ...submission,
        actionId: grandArchiveCardActionId({ ...command, activationMethod: undefined }),
      },
      context,
    ).success,
  ).toBe(false);
  expect(server.runtime.state).toEqual(before);
  expect(server.submitInteraction("p1", submission, context).success).toBe(true);
  expect(server.runtime.state.stack.at(-1)?.activationStates).toContain("brewed");
  expect(
    ingredients.every(
      (id) => server.runtime.state.objects[grandArchiveObjectId(id)]?.zone === "graveyard",
    ),
  ).toBe(true);
  expect(server.submitInteraction("p1", submission, context)).toMatchObject({
    success: false,
    errorCode: "duplicate_interaction",
  });
});

it("exposes complete Kindle candidates, restores the match, and revalidates Fire graveyard payments", () => {
  const { server, command, actionId, preview, values, target } = fixture(
    false,
    false,
    false,
    false,
    false,
    true,
  );
  expect(
    server.getInteractionView("p1").actions.find((action) => action.id === actionId),
  ).toMatchObject({ requiresPreview: true });
  const chosen = values["payment:kindle"];
  if (!Array.isArray(chosen)) throw new Error("Expected Kindle ids");
  const pending = { ...values };
  delete pending["payment:kindle"];
  const incomplete = preview(pending);
  if (incomplete.status !== "incomplete") throw new Error(JSON.stringify(incomplete));
  expect(incomplete.action.inputs.at(-1)).toMatchObject({
    id: "payment:kindle",
    kind: "entity-selection",
    min: 0,
    max: 32,
  });
  const kindleInput = incomplete.action.inputs.at(-1);
  if (kindleInput?.kind !== "entity-selection") throw new Error("Expected Kindle candidates");
  expect(kindleInput.candidates).toHaveLength(35);
  expect(kindleInput.candidates.map((candidate) => candidate.entity.instanceId)).toEqual(
    expect.arrayContaining(chosen),
  );
  const ready = preview(values);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  const before = structuredClone(server.runtime.state);
  expect(preview({ ...values, "payment:kindle": [target] }).status).toBe("invalid");
  expect(preview({ ...values, "payment:kindle": [chosen[0]!, chosen[0]!] }).status).toBe("invalid");
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "kindle-commit",
  });
  expect(server.submitInteraction("p2", submission, context).success).toBe(false);
  expect(server.runtime.state).toEqual(before);
  expect(server.submitInteraction("p1", submission, context).success).toBe(true);
  expect(
    chosen.every(
      (id) => server.runtime.state.objects[grandArchiveObjectId(id)]?.zone === "banishment",
    ),
  ).toBe(true);
  expect(server.runtime.state.objects[command.cardId]?.zone).toBe("effects-stack");
  expect(server.submitInteraction("p1", submission, context)).toMatchObject({
    success: false,
    errorCode: "duplicate_interaction",
  });
  // This restored 35-candidate integration flow performs multiple previews and
  // submissions; shared CI measured 8.4s even with one package test worker.
}, 20_000);

it("discovers and submits native contribution choices with independent cost selections", () => {
  const { server, command, request, actionId, preview, values, hand } = fixture(
    false,
    false,
    false,
    false,
    false,
    false,
    true,
  );
  const before = structuredClone(server.runtime.state);
  expect(server.getInteractionView("p1").actions.some((action) => action.id === actionId)).toBe(
    true,
  );
  const initial = preview({ "variable:X": 32, "target:champion": values["target:champion"]! });
  expect(initial.status).toBe("incomplete");
  if (initial.status === "unavailable") throw new Error(initial.message);
  expect(initial.action.inputs.at(-1)).toMatchObject({
    id: "payment:contributions",
    kind: "option-selection",
    min: 0,
    max: 1,
  });
  const field = `payment:contribution:${encodeURIComponent(`static:${command.cardId}:nativeContribution-a1:0`)}:selection:0`;
  const { [field]: _selected, ...pending } = values;
  const choose = preview(pending);
  expect(choose.status).toBe("incomplete");
  if (choose.status === "unavailable") throw new Error(choose.message);
  expect(choose.action.inputs.at(-1)).toMatchObject({
    id: field,
    kind: "entity-selection",
    min: 1,
    max: 1,
  });
  expect(preview({ ...values, [field]: [hand[0]!] }).status).toBe("invalid");
  expect(preview({ ...values, "payment:contributions": [] }).status).toBe("unavailable");
  expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
  const ready = preview(values);
  expect(ready.status).toBe("ready");
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  expect(server.runtime.state).toEqual(before);
  const submit = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "native-contribution",
  });
  expect(server.submitInteraction("p1", submit, context).success).toBe(true);
  const selected = values[field];
  if (!Array.isArray(selected)) throw new Error("Expected contribution selection");
  expect(server.runtime.state.objects[grandArchiveObjectId(selected[0]!)]!.zone).toBe("graveyard");
  expect(server.runtime.state.objects[hand[0]!]!.zone).toBe("graveyard");
  expect(server.runtime.state.zones[grandArchivePlayerId("p1")]!.memory).toHaveLength(0);
  expect(server.submitInteraction("p1", submit, context).success).toBe(false);
});

it("allocates contribution counters across restored objects and rejects invalid quantities atomically", () => {
  const { server, command, request, preview, values, hand } = fixture(
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
  );
  const before = structuredClone(server.runtime.state);
  const field = `payment:contribution:${encodeURIComponent(`static:${command.cardId}:nativeContribution-a1:0`)}:selection:0`;
  const allocations = values[field];
  if (!allocations || typeof allocations !== "object" || Array.isArray(allocations))
    throw new Error("Expected allocation");
  const ids = Object.keys(allocations);
  const { [field]: _selected, ...pending } = values;
  const choose = preview(pending);
  expect(choose.status).toBe("incomplete");
  if (choose.status === "unavailable") throw new Error(choose.message);
  expect(choose.action.inputs.at(-1)).toMatchObject({
    id: field,
    kind: "entity-allocation",
    totalMin: 1,
    totalMax: 4,
  });
  const input = choose.action.inputs.at(-1);
  if (input?.kind !== "entity-allocation") throw new Error("Expected allocation input");
  expect(input.candidates).toHaveLength(3);
  expect(input.candidates.every((candidate) => candidate.max === 2)).toBe(true);
  for (const invalid of [
    { [ids[0]!]: 3, [ids[1]!]: 1 },
    { [ids[0]!]: Number.MAX_SAFE_INTEGER },
    { [ids[0]!]: -1 },
    { [ids[0]!]: 1.5 },
    { [hand[0]!]: 4 },
    {},
  ]) {
    expect(preview({ ...values, [field]: invalid }).status).not.toBe("ready");
    expect(server.runtime.state).toEqual(before);
  }
  expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
  const ready = preview(JSON.parse(JSON.stringify(values)));
  expect(ready.status).toBe("ready");
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  const submit = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "counter-contribution",
  });
  expect(server.submitInteraction("p1", submit, context).success).toBe(true);
  for (const id of ids) {
    expect(server.runtime.state.objects[grandArchiveObjectId(id)]!.counters.static ?? 0).toBe(0);
    expect(server.runtime.state.objects[grandArchiveObjectId(id)]!.zone).toBe("field");
  }
  expect(server.runtime.state.objects[hand[0]!]!.zone).toBe("graveyard");
  expect(server.runtime.state.zones[grandArchivePlayerId("p1")]!.memory).toHaveLength(0);
  expect(server.submitInteraction("p1", submit, context).success).toBe(false);
});

it("uses native Floating Memory for a printed-memory card, then commits its additional cost once", () => {
  const { game, server, actionId, preview, values, target, hand, command, request } = fixture(
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
  );
  const before = structuredClone(server.runtime.state);
  expect(
    server.getInteractionView("p1").actions.find((entry) => entry.id === actionId)?.requiresPreview,
  ).toBe(true);
  const {
    ["payment:floating-memory"]: floating,
    ["payment:selection:0"]: _discard,
    ...announcement
  } = values;
  const choice = preview(announcement);
  if (choice.status === "unavailable") throw new Error(choice.message);
  expect(choice.status).toBe("incomplete");
  expect(choice.action.inputs.at(-1)).toMatchObject({
    id: "payment:floating-memory",
    kind: "entity-selection",
    min: 0,
    max: 2,
  });
  expect(preview({ ...announcement, "payment:floating-memory": [] }).status).toBe("incomplete");
  const extra = preview({ ...announcement, "payment:floating-memory": floating! });
  if (extra.status === "unavailable") throw new Error(extra.message);
  expect(extra.action.inputs.at(-1)).toMatchObject({
    id: "payment:selection:0",
    kind: "entity-selection",
  });
  expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
  expect(
    server.previewInteraction("p1", { ...request, stateVersion: request.stateVersion + 1, values })
      .status,
  ).toBe("unavailable");
  const ids = game
    .player("p1")
    .cards(fastCure)
    .map((ref) => ref.objectId);
  expect(preview({ ...values, "payment:floating-memory": [ids[0]!, ids[0]!] }).status).not.toBe(
    "ready",
  );
  const ready = preview(values);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  const submission = buildInteractionSubmission({
    view: grandArchivePreviewView("p1", ready),
    action: ready.action,
    values: ready.values,
    correlationId: "printed-memory-card",
  });
  expect(server.runtime.state).toEqual(before);
  expect(server.submitInteraction("p1", submission, context).success).toBe(true);
  expect(server.runtime.state.random).toEqual(before.random);
  expect(server.runtime.state.objects[hand[0]!]!.zone).toBe("graveyard");
  expect(ids.every((id) => server.runtime.state.objects[id]!.zone === "banishment")).toBe(true);
  expect(server.submitInteraction("p1", submission, context)).toMatchObject({
    success: false,
    errorCode: "duplicate_interaction",
  });
  for (let step = 0; step < 4 && server.runtime.state.stack.length; step++) {
    const actor = server.runtime.state.opportunity!.holderId;
    const view = server.getInteractionView(actor);
    const action = view.actions.find((entry) => entry.intent === "pass")!;
    expect(
      server.submitInteraction(
        actor,
        buildInteractionSubmission({ view, action, values: {} }),
        context,
      ).success,
    ).toBe(true);
  }
  expect(server.runtime.state.objects[command.cardId]!.zone).toBe("banishment");
  expect(server.runtime.state.objects[target]!.counters["named:card-preview"]).toBe(32);
});
