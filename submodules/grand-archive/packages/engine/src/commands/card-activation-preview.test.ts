import { describe, expect, it } from "vitest";
import {
  crossroadsSpecter,
  fireball,
  spiritOfFire,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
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
function fixture() {
  const ability: GrandArchiveCardResolution = {
    id: "card-preview-a1",
    kind: "card-resolution",
    text: "Choose numbers and dependent targets.",
    variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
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
    canonicalId: "card-preview",
    slug: "card-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "card-preview:face:default",
        catalogId: "card-preview",
        cost: { kind: "reserve", amount: { kind: "variable", symbol: "X" } },
        abilities: [ability],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: { hand: [card, ...Array.from({ length: 35 }, () => woodlandSquirrels)] },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfFire,
      zones: { field: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels], hand: [card] },
    },
  });
  const command: Command = {
    move: "activate-card",
    cardId: game.player("p1").card(card, { zone: "hand" }).objectId,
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

describe("native ordinary card activation previews", () => {
  it("discovers and resolves numbers, modes, dependent targets and ordered payments without bot enumeration", () => {
    const { game, command, full, preview, hand, allies } = fixture();
    const before = structuredClone(game.state);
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
      steps: [{ kind: "number", minimum: 30, maximum: 40 }],
    });
    expect(
      preview({ ...command, variables: { X: 32 }, modeIds: ["counters"] }).steps.at(-1),
    ).toMatchObject({ kind: "number", symbol: "Y", minimum: 32 });
    expect(
      preview({
        ...command,
        variables: full.variables,
        modeIds: full.modeIds,
        targets: { first: allies.slice(1) },
      }).steps.at(-1),
    ).toMatchObject({ kind: "targets", binding: "second", candidateIds: allies.slice(1) });
    const announced: Command = {
      ...command,
      variables: full.variables,
      modeIds: full.modeIds,
      targets: full.targets,
    };
    expect(preview(announced).paymentSteps.at(-1)).toMatchObject({
      kind: "cost-order",
      status: "missing",
    });
    const ordered: Command = { ...announced, costPaymentOrders: full.costPaymentOrders };
    expect(preview(ordered).paymentSteps.at(-1)).toMatchObject({
      kind: "reserve-payment",
      amount: 32,
      candidates: hand.map((cardId) => ({ kind: "card", cardId })),
    });
    expect(
      preview({ ...ordered, reservePayment: full.reservePayment }).paymentSteps.at(-1),
    ).toMatchObject({ kind: "cost-selection", candidateIds: hand.slice(0, 3) });
    const ready = preview(full);
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    for (let step = 0; step < 4 && game.state.stack.length; step++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      game.player(wait.playerId).pass();
    }
    expect(game.state.objects[allies[2]!]!.counters["named:native"]).toBe(33);
    expect(game.state.objects[hand[0]!]!.zone).toBe("graveyard");
    expect(hand.slice(3).every((id) => game.state.objects[id]!.zone === "memory")).toBe(true);
  });

  it("normalizes changed modes and reproduces previews after JSON restoration", () => {
    const { game, full, preview } = fixture();
    const result = preview({ ...full, modeIds: ["alternate"] });
    expect(result.status, JSON.stringify(result)).toBe("ready");
    if (result.status !== "ready") throw new Error(JSON.stringify(result));
    expect(result.command.variables).toEqual({ X: 32 });
    expect(result.command.targets ?? {}).toEqual({});
    const restored = restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    );
    expect(
      previewGrandArchiveCardActivation(game.program, restored, {
        playerId: game.player("p1").id,
        expectedStateVersion: restored.stateVersion,
        command: full,
      }),
    ).toEqual(preview(full));
  });

  it("rejects hidden sources, wrong actors, stale versions and reused payment sources atomically", () => {
    const { game, card, full, preview, hand } = fixture();
    const before = structuredClone(game.state);
    expect(
      preview({ ...full, cardId: game.player("p2").card(card, { zone: "hand" }).objectId }).status,
    ).toBe("unavailable");
    for (const [playerId, expectedStateVersion] of [
      [game.player("p2").id, game.state.stateVersion],
      [game.player("p1").id, game.state.stateVersion - 1],
    ] as const)
      expect(
        previewGrandArchiveCardActivation(game.program, game.state, {
          playerId,
          expectedStateVersion,
          command: full,
        }).status,
      ).toBe("unavailable");
    const reused: Command = { ...full, costSelections: [[hand[3]!]] };
    expect(preview(reused).status).toBe("invalid");
    expect(game.player("p1").tryExecute(reused).ok).toBe(false);
    expect(game.state).toEqual(before);
  });

  it("skips an ineligible card without losing other activation origins or mutating the match", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        zones: { hand: [crossroadsSpecter, fireball, woodlandSquirrels, woodlandSquirrels] },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const before = structuredClone(game.state);
    const player = game.player("p1");
    const unavailableId = player.card(crossroadsSpecter).objectId;
    const ids = listGrandArchiveCardActivationOrigins(game.program, game.state, player.id).map(
      ({ command }) => command.cardId,
    );
    expect(ids).toContain(player.card(fireball).objectId);
    expect(ids).not.toContain(unavailableId);
    expect(
      previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: player.id,
        expectedStateVersion: game.state.stateVersion,
        command: { move: "activate-card", cardId: unavailableId },
      }),
    ).toMatchObject({
      status: "unavailable",
      message: expect.stringContaining("required element"),
    });
    expect(game.state).toEqual(before);
  });

  it("offers the opponent Fireball target with an eight-card payment pool", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        zones: { hand: [fireball, ...Array.from({ length: 8 }, () => woodlandSquirrels)] },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const command: Command = {
      move: "activate-card",
      cardId: game.player("p1").card(fireball).objectId,
    };
    const preview = (command: Command) =>
      previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: game.player("p1").id,
        expectedStateVersion: game.state.stateVersion,
        command,
      });
    const initial = preview(command);
    const target = initial.steps.find((step) => step.kind === "targets");
    if (target?.kind !== "targets") throw new Error(JSON.stringify(initial));
    const champion = game.player("p2").card(spiritOfFire).objectId;
    expect(target.candidateIds).toContain(champion);
    const result = preview({
      ...command,
      targets: { [target.binding]: [champion] },
      reservePayment: game
        .player("p1")
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(-4)
        .map((card) => ({ kind: "card", cardId: card.objectId })),
    });
    expect(result.status, JSON.stringify(result)).toBe("ready");
    if (result.status !== "ready") throw new Error(JSON.stringify(result));
    expect(game.player("p1").tryExecute(result.command).ok).toBe(true);
  });
});
