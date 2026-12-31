import { describe, expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveCardResolution,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import type { GrandArchiveCommand } from "./commands.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { listGrandArchiveLegalCommands } from "./legal-commands.ts";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "./card-activation-preview.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
function fixture(enabled = true) {
  const ability: GrandArchiveCardResolution = {
    id: "ephemerate-preview-a1",
    kind: "card-resolution",
    text: "Choose numbers and dependent targets.",
    modes: {
      declared: "stack-entry",
      choose: { kind: "exactly", amount: 1 },
      modes: [
        {
          id: "counters",
          text: "Add counters",
          variables: [
            {
              kind: "chosen",
              symbol: "Y",
              minimum: { kind: "variable", symbol: "X" },
              maximum: 40,
            },
          ],
          targets: [
            {
              id: "first",
              kind: "target",
              declared: "announcement",
              chooser: "controller",
              count: {
                kind: "exactly",
                amount: {
                  kind: "calculate",
                  operator: "subtract",
                  operands: [{ kind: "variable", symbol: "X" }, 30],
                },
              },
              candidates: {
                kind: "object",
                zones: ["field"],
                player: "each-opponent",
                filter: { kind: "type", oneOf: ["ALLY"] },
              },
            },
            {
              id: "second",
              kind: "target",
              declared: "announcement",
              chooser: "controller",
              allowRepeated: true,
              count: { kind: "exactly", amount: 1 },
              candidates: { kind: "object", binding: "first" },
            },
          ],
          effect: {
            kind: "add-counter",
            subject: { kind: "bound", binding: "second" },
            counter: { named: "native" },
            amount: { kind: "variable", symbol: "Y" },
          },
        },
        { id: "alternate", text: "Do nothing", effect: { kind: "no-op" } },
      ],
    },
    additionalCost: {
      kind: "select-and-move",
      from: "hand",
      to: "graveyard",
      player: "controller",
      count: { kind: "exactly", amount: 1 },
    },
    effect: { kind: "no-op" },
  };
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "ephemerate-preview",
    slug: "ephemerate-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "ephemerate-preview:face:default",
        catalogId: "ephemerate-preview",
        cost: { kind: "reserve", amount: 99 },
        abilities: [
          {
            id: "nativeEphemerate-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Ephemerate X",
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
            keyword: {
              name: "ephemerate",
              cost: { kind: "pay-reserve", amount: { kind: "variable", symbol: "X" } },
              activationCondition: {
                kind: "controls",
                player: "controller",
                filter: { kind: "type", oneOf: ["ALLY"] },
              },
            },
          },
          ability,
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        graveyard: [card],
        hand: Array.from({ length: 35 }, () => woodlandSquirrels),
        field: enabled ? [woodlandSquirrels] : [],
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfFire,
      zones: { field: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels], hand: [card] },
    },
  });
  const command: Command = {
    move: "activate-card",
    cardId: game.player("p1").card(card, { zone: "graveyard" }).objectId,
    activationMethod: "ephemerate",
  };
  const hand = game
    .player("p1")
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((card) => card.objectId);
  const allies = game
    .player("p2")
    .cards(woodlandSquirrels, { zone: "field" })
    .map((card) => card.objectId);
  const full: Command = {
    ...command,
    variables: { X: 32, Y: 33 },
    modeIds: ["counters"],
    targets: { first: allies.slice(1), second: [allies[2]!] },
    costPaymentOrders: [{ path: [], order: [0, 1] }],
    reservePayment: hand.slice(3).map((cardId) => ({ kind: "card", cardId })),
    costSelections: [[hand[0]!]],
  };
  const preview = (command: Command) =>
    previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
      command,
    });
  return { game, card, command, full, hand, allies, preview };
}

describe("native Ephemerate declarations", () => {
  it("discovers the graveyard method and pays its variable cost, independent of the printed cost", () => {
    const { game, command, full, preview, hand, allies } = fixture();
    expect(
      listGrandArchiveLegalCommands(game.program, game.state, game.player("p1").id).some(
        (entry) =>
          entry.command.move === "activate-card" && entry.command.cardId === command.cardId,
      ),
    ).toBe(false);
    expect(
      listGrandArchiveCardActivationOrigins(game.program, game.state, game.player("p1").id),
    ).toContainEqual(expect.objectContaining({ command }));
    expect(preview(command)).toMatchObject({
      status: "incomplete",
      steps: [{ kind: "number", symbol: "X", minimum: 30 }],
    });
    const ready = preview(full);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.paymentSteps).toContainEqual(
      expect.objectContaining({
        kind: "reserve-payment",
        amount: 32,
        candidates: expect.arrayContaining([{ kind: "card", cardId: hand.at(-1) }]),
      }),
    );
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    restored.player("p1").execute(ready.command);
    expect(restored.state.stack.at(-1)?.activationStates).toContain("ephemeral");
    restored.player("p1").pass();
    restored.player("p2").pass();
    expect(restored.state.objects[allies[2]!]!.counters["named:native"]).toBe(33);
    expect(restored.state.objects[command.cardId]!.zone).toBe("banishment");
    expect(hand.slice(3).every((id) => restored.state.objects[id]!.zone === "memory")).toBe(true);
  });
  it("rejects missing conditions, wrong zones and foreign sources without mutation", () => {
    const unavailable = fixture(false);
    expect(unavailable.preview(unavailable.command).status).toBe("unavailable");
    expect(
      listGrandArchiveCardActivationOrigins(
        unavailable.game.program,
        unavailable.game.state,
        unavailable.game.player("p1").id,
      ).some((entry) => entry.command.cardId === unavailable.command.cardId),
    ).toBe(false);
    const { game, command, preview, hand, allies } = fixture();
    const before = structuredClone(game.state);
    for (const cardId of [hand[0]!, allies[0]!])
      expect(preview({ ...command, cardId }).status).toBe("unavailable");
    expect(preview({ ...command, activationMethod: undefined }).status).toBe("unavailable");
    expect(game.state).toEqual(before);
  });
  it("enforces the alternative keyword variable bounds in canonical execution", () => {
    const { game, full, preview, hand } = fixture();
    const before = structuredClone(game.state);
    const illegal: Command = {
      ...full,
      variables: { X: 29, Y: 33 },
      modeIds: ["alternate"],
      targets: {},
      reservePayment: hand.slice(6).map((cardId) => ({ kind: "card", cardId })),
    };
    expect(preview(illegal).status).toBe("invalid");
    game.player("p1").expectFailure(illegal);
    expect(game.state).toEqual(before);
  });
});
