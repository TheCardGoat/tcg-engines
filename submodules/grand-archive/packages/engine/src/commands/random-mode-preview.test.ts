import { expect, it, vi } from "vitest";
import { spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
  GrandArchiveModeDeclaration,
} from "@tcg/grand-archive-types";
import * as random from "../game/random.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { previewGrandArchiveAbilityActivation } from "./ability-activation-preview.ts";
import { previewGrandArchiveCardActivation } from "./card-activation-preview.ts";
import { previewGrandArchiveTriggerAnnouncement } from "./trigger-announcement-preview.ts";

type Kind = "card-resolution" | "triggered" | "activated";

function fixture(kind: Kind, dependent: boolean, automatic = false) {
  const modes: GrandArchiveModeDeclaration = {
    declared: "stack-entry",
    choose: { kind: "exactly", amount: 1 },
    random: true,
    modes: [
      {
        id: "first",
        text: "First",
        ...(dependent
          ? { variables: [{ kind: "chosen" as const, symbol: "X" as const, minimum: 1 }] }
          : {}),
        effect: { kind: "no-op" },
      },
      { id: "second", text: "Second", effect: { kind: "no-op" } },
    ],
  };
  const shared = {
    id: "random-mode-a1" as const,
    text: "Choose one at random.",
    modes,
    effect: { kind: "no-op" } as const,
  };
  const ability: GrandArchiveExecutableAbility =
    kind === "activated"
      ? { ...shared, kind, activation: "ability", cost: { kind: "pay-reserve", amount: 0 } }
      : kind === "triggered"
        ? {
            ...shared,
            kind,
            variables: automatic ? [] : [{ kind: "chosen", symbol: "X", minimum: 1, maximum: 3 }],
            trigger: {
              kind: "event",
              event: { name: "object-entered-field", subject: { kind: "source" } },
            },
          }
        : { ...shared, kind };
  if (woodlandSquirrels.layout.kind !== "single-faced") throw new Error("Expected single face");
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...woodlandSquirrels,
    layout: {
      kind: "single-faced",
      face: { ...woodlandSquirrels.layout.face, abilities: [ability] },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: kind === "activated" ? { field: [source] } : { hand: [source] },
    },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const player = game.player("p1");
  const sourceId = player.card(source).objectId;
  if (kind === "triggered") {
    player.activate(source);
    for (
      let n = 0;
      n < 4 && !game.state.decision && game.state.stack[0]?.kind !== "triggered-ability";
      n++
    ) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Missing Opportunity");
      game.player(wait.playerId).pass();
    }
  }
  const preview = () => {
    const { program, state } = game;
    const base = { playerId: player.id, expectedStateVersion: state.stateVersion };
    if (kind === "activated")
      return previewGrandArchiveAbilityActivation(program, state, {
        ...base,
        command: { move: "activate-ability", sourceId, abilityId: ability.id },
      });
    if (kind === "card-resolution")
      return previewGrandArchiveCardActivation(program, state, {
        ...base,
        command: { move: "activate-card", cardId: sourceId },
      });
    if (state.decision?.kind !== "announce-triggered-ability") throw new Error("Missing trigger");
    return previewGrandArchiveTriggerAnnouncement(program, state, {
      ...base,
      decisionId: state.decision.id,
      draft: { variables: { X: 2 } },
    });
  };
  return { game, player, preview };
}

for (const kind of ["card-resolution", "triggered", "activated"] as const) {
  for (const dependent of kind === "triggered" ? [false] : [true, false]) {
    it(`does not sample a random ${kind} mode when previewing, dependent=${dependent}`, () => {
      const { game, player, preview } = fixture(kind, dependent);
      const before = structuredClone(game.state);
      const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
      try {
        const result = preview();
        expect(shuffle).not.toHaveBeenCalled();
        expect(game.state).toEqual(before);
        expect(result.steps.some((step) => step.kind === "modes")).toBe(false);
        if (dependent) {
          expect(result.status).toBe("unavailable");
          return;
        }
        if (result.status !== "ready") throw new Error(JSON.stringify(result));
        player.execute(result.command);
        expect(shuffle).toHaveBeenCalledTimes(1);
        const ids = game.state.stack.at(-1)?.selectedModeIds;
        expect(ids).toHaveLength(1);
        expect(["first", "second"]).toContain(ids?.[0]);
        expect(game.state.random.cursor).toBeGreaterThan(before.random.cursor);
      } finally {
        shuffle.mockRestore();
      }
    });
  }
}

it("announces a random trigger without asking the player to choose its mode", () => {
  const { game } = fixture("triggered", false, true);
  expect(game.state.decision).toBeNull();
  const item = game.state.stack.at(-1);
  expect(item?.kind).toBe("triggered-ability");
  expect(item?.selectedModeIds).toHaveLength(1);
  expect(["first", "second"]).toContain(item?.selectedModeIds[0]);
  expect(
    game.state.eventHistory.filter(
      (event) =>
        event.type === "random-state-changed" &&
        event.cause?.kind === "rule" &&
        event.cause.rule === "random-trigger-announcement",
    ),
  ).toHaveLength(1);
});
