import { describe, expect, it } from "vite-plus/test";
import { seismicSurge } from "../../../../cards/src/cards/tokens/seismic-surge.ts";
import { fyendalSSpringTunic } from "../../../../cards/src/cards/equipment/fyendal-s-spring-tunic.ts";
import { FabTestEngine } from "../../testing/test-engine.ts";
import { bravo, dash } from "../../rules/fixtures.ts";
import { listLegalCommands } from "../../rules/legal-commands/index.ts";
import type { FabLegalCommand } from "../../rules/legal-commands/index.ts";
import { dispatchTestCommand } from "../../testing/test-command.ts";

function energyCount(game: FabTestEngine, tunicId: string): number {
  return (
    game
      .getState()
      .objects[tunicId]?.counters.find(
        (counter) => counter.kind === "named" && counter.name === "energy",
      )?.count ?? 0
  );
}

function createTunicGame(): FabTestEngine {
  return FabTestEngine.start(
    { hero: bravo, chest: [fyendalSSpringTunic], hand: [], actionPoints: 1, deck: 10 },
    { hero: dash, hand: [], deck: 10 },
    { autoPassPriority: false, autoPitch: false, pitchStack: "manual" },
  );
}

function advanceToTunicDecision(game: FabTestEngine): {
  readonly ownerId: string;
  readonly tunicId: string;
  readonly commands: readonly FabLegalCommand[];
} {
  const Bravo = game.as(bravo);
  const Dash = game.as(dash);
  Bravo.endTurn();
  game.untilIdle({ optionals: "decline" });
  Dash.endTurn();
  for (let pass = 0; pass < 8 && !game.getState().decision; pass += 1) game.passBoth();
  const decision = game.getState().decision;
  expect(decision).toMatchObject({ kind: "boolean", actorId: Bravo.id });
  return {
    ownerId: Bravo.id,
    tunicId: Bravo.card(fyendalSSpringTunic),
    commands: listLegalCommands(game.getRuntime(), Bravo.id).filter(
      (command) => command.move === "set-optional-trigger-automation",
    ),
  };
}

function commandForMode(
  commands: readonly FabLegalCommand[],
  mode: "auto-accept" | "auto-decline",
) {
  const command = commands.find((candidate) => candidate.payload.mode === mode);
  expect(command).toBeDefined();
  return command!;
}

describe("set-optional-trigger-automation during an active prompt", () => {
  it.each([
    { mode: "auto-accept" as const, expectedEnergy: 1 },
    { mode: "auto-decline" as const, expectedEnergy: 0 },
  ])(
    "$mode answers the current Tunic prompt and automates the next trigger",
    ({ mode, expectedEnergy }) => {
      const game = createTunicGame();
      const { ownerId, tunicId, commands } = advanceToTunicDecision(game);
      expect(commands.map((command) => command.payload.mode)).toEqual([
        "auto-accept",
        "auto-decline",
      ]);

      const result = game.as(bravo).exec(commandForMode(commands, mode));

      expect(result).toMatchObject({ accepted: true });
      expect(game.getState().decision).toBeNull();
      expect(game.getState().optionalTriggerAutomation[ownerId]?.[tunicId]).toBe(mode);
      expect(energyCount(game, tunicId)).toBe(expectedEnergy);

      game.untilIdle({ optionals: "decline" });
      game.as(bravo).endTurn();
      game.untilIdle({ optionals: "decline" });
      game.as(dash).endTurn();
      game.untilIdle({ optionals: "decline" });
      expect(game.getState().decision).toBeNull();
      expect(energyCount(game, tunicId)).toBe(expectedEnergy * 2);
    },
  );

  it.each([
    { name: "stale decision id", change: { decisionId: "decision-999" } },
    { name: "stale state version", change: { stateVersion: 999_999 } },
  ])("rejects a $name without saving or answering", ({ change }) => {
    const game = createTunicGame();
    const { ownerId, tunicId, commands } = advanceToTunicDecision(game);
    const command = commandForMode(commands, "auto-accept");
    const beforeDecision = game.getState().decision;
    const result = dispatchTestCommand(
      game.getRuntime(),
      "set-optional-trigger-automation",
      ownerId,
      {
        ...command.payload,
        decision: { ...(command.payload.decision as object), ...change },
      },
    );

    expect(result).toMatchObject({ accepted: false });
    expect(game.getState().decision).toEqual(beforeDecision);
    expect(game.getState().optionalTriggerAutomation[ownerId]?.[tunicId]).toBeUndefined();
    expect(energyCount(game, tunicId)).toBe(0);
  });
});

describe("opponent trigger yield configuration", () => {
  it("saves Seismic Surge and yields the same action-phase response window", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], actionPoints: 1, deck: 10 },
      { hero: bravo, arena: [seismicSurge], hand: [], deck: 10 },
      { autoPassPriority: false, autoPitch: false, pitchStack: "manual" },
    );
    const holder = game.as(dash);
    const owner = game.as(bravo);
    const surgeId = owner.card(seismicSurge);
    holder.endTurn();
    // Seismic Surge triggers at the beginning of the action phase,
    // where responses are legal. CR 4.2.1 excludes Tunic's start phase.
    expect(game.getState().phase).toBe("action");
    expect(game.getState().rulesStack.at(-1)?.source.instanceId).toBe(surgeId);
    if (game.getPriorityPlayerId() === owner.id) owner.pass();
    expect(game.getPriorityPlayerId()).toBe(holder.id);
    const command = listLegalCommands(game.getRuntime(), holder.id).find(
      (candidate) => candidate.payload.addOpponentTriggerYieldCardId === seismicSurge.canonicalId,
    );
    expect(command).toMatchObject({ sourceInstanceId: surgeId });

    const result = holder.exec(command!);
    expect(result).toMatchObject({ accepted: true });
    expect(game.getState().automationPreferences[holder.id]?.opponentTriggerYieldCardIds).toContain(
      seismicSurge.canonicalId,
    );
    expect(game.getPriorityPlayerId()).not.toBe(holder.id);

    game.untilIdle();
    expect(owner.zone("arena")).not.toContain(seismicSurge.canonicalId);
    expect(game.getPriorityPlayerId()).toBe(owner.id);
    owner.pass();
    expect(game.getPriorityPlayerId()).toBe(holder.id);
    const remove = listLegalCommands(game.getRuntime(), holder.id).find(
      (candidate) =>
        candidate.payload.removeOpponentTriggerYieldCardId === seismicSurge.canonicalId,
    );
    expect(remove).toBeDefined();
    expect(holder.exec(remove!)).toMatchObject({ accepted: true });
    expect(
      game.getState().automationPreferences[holder.id]?.opponentTriggerYieldCardIds,
    ).not.toContain(seismicSurge.canonicalId);
  });
});
