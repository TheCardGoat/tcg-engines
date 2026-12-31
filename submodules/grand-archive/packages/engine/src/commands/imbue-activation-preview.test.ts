import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { previewGrandArchiveCardActivation } from "./card-activation-preview.ts";
import type { GrandArchiveCommand } from "./commands.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
function fixture() {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected fixture face");
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "imbue-preview",
    slug: "imbue-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "imbue-preview:face:default",
        catalogId: "imbue-preview",
        cost: { kind: "reserve", amount: 32 },
        abilities: [
          {
            id: "imbuePreview-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Imbue X",
            keyword: {
              name: "imbue",
              value: { kind: "variable", symbol: "X" },
              elementRequirement: { element: "NORM" },
            },
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
          },
          {
            id: "imbuePreview-a3",
            kind: "card-resolution",
            text: "Choose a imbued or ordinary mode.",
            modes: {
              declared: "stack-entry",
              choose: { kind: "exactly", amount: 1 },
              modes: [
                {
                  id: "plain",
                  text: "Do nothing",
                  condition: {
                    kind: "not",
                    condition: { kind: "activation-state", state: "imbued" },
                  },
                  effect: { kind: "no-op" },
                },
                {
                  id: "imbued",
                  text: "Put Y counters on a champion",
                  condition: { kind: "activation-state", state: "imbued" },
                  variables: [{ kind: "chosen", symbol: "Y", minimum: 33, maximum: 40 }],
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
                    counter: { named: "imbued" },
                    amount: { kind: "variable", symbol: "Y" },
                  },
                },
              ],
            },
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
      zones: { hand: [card, ...Array.from({ length: 35 }, () => woodlandSquirrels)] },
    },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const champion = game.player("p1").card(spiritOfFire).objectId;
  const target = game.player("p2").card(spiritOfFire).objectId;
  const command: Command = { move: "activate-card", cardId: game.player("p1").card(card).objectId };
  const preview = (draft: Command = command) =>
    previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
      command: draft,
    });
  const hand = game
    .player("p1")
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((card) => card.objectId);
  const full: Command = {
    ...command,
    revealForImbue: true,
    reservePayment: hand.slice(3).map((cardId) => ({ kind: "card", cardId })),
    variables: { X: 32, Y: 33 },
    modeIds: ["imbued"],
    targets: { champion: [target] },
  };
  return { game, command, full, preview, champion, target, hand };
}

describe("native Imbue declarations", () => {
  it("selects late reserve identities and threshold variables before imbued modes and targets", () => {
    const { game, command, full, preview, target, hand } = fixture();
    const before = structuredClone(game.state);
    expect(preview()).toMatchObject({ status: "incomplete", steps: [{ kind: "imbue" }] });
    expect(preview({ ...command, revealForImbue: true })).toMatchObject({
      status: "incomplete",
      steps: [
        { kind: "imbue", value: true },
        { kind: "number", symbol: "X", minimum: 30 },
      ],
    });
    const payment = preview({ ...command, revealForImbue: true, variables: { X: 32 } });
    expect(payment.steps.at(-1)).toMatchObject({
      kind: "imbue-payment",
      candidates: expect.arrayContaining([{ kind: "card", cardId: hand.at(-1) }]),
    });
    expect(preview({ ...full, modeIds: undefined, targets: undefined }).steps.at(-1)).toMatchObject(
      { kind: "modes", options: [{ id: "imbued" }] },
    );
    const ready = preview(full);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.paymentSteps.every((step) => step.kind !== "reserve-payment")).toBe(true);
    expect(ready.command.reservePayment).toEqual(full.reservePayment);
    expect(game.state).toEqual(before);
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    restored.player("p1").execute(ready.command);
    expect(restored.state.stack.at(-1)?.activationStates).toContain("imbued");
    for (const id of hand.slice(3))
      expect(restored.state.objects[id]).toMatchObject({ zone: "memory", facing: "face-down" });
    restored.player("p1").pass();
    restored.player("p2").pass();
    expect(restored.state.objects[target]!.counters["named:imbued"]).toBe(33);
  });

  it("declines revelation or reveals without meeting the threshold, retaining ordinary modes", () => {
    for (const revealForImbue of [false, true]) {
      const { game, full, preview, hand } = fixture();
      const ready = preview({ ...full, revealForImbue, variables: { X: 33 }, modeIds: ["plain"] });
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      game.player("p1").execute(ready.command);
      expect(game.state.stack.at(-1)?.activationStates ?? []).not.toContain("imbued");
      expect(game.state.zones[game.player("p1").id].memory).toEqual(
        expect.arrayContaining(hand.slice(3)),
      );
    }
  });

  it("rejects forged, repeated, insufficient and excessive reserve sources without mutation", () => {
    const { game, full, preview, command, target, hand } = fixture();
    const before = structuredClone(game.state);
    for (const cardId of [command.cardId, target])
      expect(preview({ ...full, reservePayment: [{ kind: "card", cardId }] }).status).toBe(
        "invalid",
      );
    expect(
      preview({
        ...full,
        reservePayment: [
          { kind: "card", cardId: hand[0]! },
          { kind: "card", cardId: hand[0]! },
        ],
      }).status,
    ).toBe("invalid");
    for (const count of [0, 31, 33]) {
      const result = preview({
        ...full,
        modeIds: [count >= 32 ? "imbued" : "plain"],
        reservePayment: hand.slice(0, count).map((cardId) => ({ kind: "card", cardId })),
      });
      expect(result.status, JSON.stringify(result)).toBe("invalid");
    }
    expect(game.state).toEqual(before);
  });
});
