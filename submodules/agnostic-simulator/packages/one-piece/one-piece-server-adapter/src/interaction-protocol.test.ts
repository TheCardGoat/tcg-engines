import { OnePieceTestEngine } from "@tcg/op-engine";
import { describe, expect, it } from "vite-plus/test";
import {
  buildInteractionSubmission,
  INTERACTION_PROTOCOL_VERSION,
  InteractionSubmission,
  validateInteractionSubmission,
} from "@tcg/protocol";
import {
  buildOnePieceInteractionView,
  buildOnePiecePlayerCommand,
  onePieceActionForControl,
  onePieceSubmissionToPayload,
} from "./interaction-protocol.js";

describe("onePieceSubmissionToPayload", () => {
  it.each(["confirm", "chooseOption"] as const)("preserves native option IDs for %s", (kind) => {
    const playerView = OnePieceTestEngine.create({}, {}).getView("south");
    const options = [
      { id: "activate", value: "activate", label: "Use ability" },
      { id: "skip", value: "skip", label: "Decline" },
      { id: "disabled", value: "disabled", label: "Unavailable", enabled: false },
    ];
    const step = { id: "prompt:1:step", label: "Choose an effect", options };
    playerView.decisions = [
      {
        id: "prompt:1",
        gameId: "one-piece",
        priority: "active",
        actorId: "south",
        kind,
        title: step.label,
        canCancel: false,
        steps: [
          kind === "confirm"
            ? { ...step, kind, confirmLabel: "Use ability", cancelLabel: "Decline" }
            : { ...step, kind, min: 1, max: 1 },
        ],
        submit: {
          commandType: "resolvePrompt",
          payloadSchemaVersion: 1,
          promptId: "prompt:1",
          requiredStepIds: [step.id],
        },
      },
    ];
    const projection = { actorId: "player-south", seat: "south", stateVersion: 7, playerView };
    const view = buildOnePieceInteractionView(projection);
    const action = view.actions[0]!;
    expect(action.inputs).toMatchObject([
      {
        kind: "option-selection",
        id: "optionId",
        min: 1,
        max: 1,
        options: [
          { id: "activate", text: { key: "Use ability" } },
          { id: "skip" },
          { id: "disabled", enabled: false },
        ],
      },
    ]);
    const submit = (value: string) =>
      buildInteractionSubmission({ view, action, values: { optionId: [value] } });
    expect(validateInteractionSubmission(view, submit("disabled")).ok).toBe(false);
    const submission = submit("skip");
    expect(validateInteractionSubmission(view, submission).ok).toBe(true);
    const { moveType, payload } = onePieceSubmissionToPayload(submission);
    expect(payload).toEqual({ promptId: "prompt:1", optionId: "skip" });
    expect(buildOnePiecePlayerCommand(moveType, "south", payload)).toMatchObject({
      type: "resolvePrompt",
      seat: "south",
      promptId: "prompt:1",
      optionId: "skip",
    });
    expect(buildOnePieceInteractionView({ ...projection, seat: "north" })).toMatchObject({
      actions: [],
      status: "waiting",
    });
  });

  it("keeps single-card targets distinct from native options", () => {
    const submission = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 3,
      actionId: "resolvePrompt",
      requestId: "one-piece:3:counter:1",
      values: { selection: ["card-1"] },
    });
    expect(onePieceSubmissionToPayload(submission)).toEqual({
      moveType: "resolvePrompt",
      payload: { promptId: "counter:1", selectedIds: ["card-1"] },
    });
  });

  it("matches the chosen seat and setup value independently of actor IDs and labels", () => {
    const playerView = OnePieceTestEngine.create({}, {}).getView("south");
    playerView.decisions = [
      {
        id: "order",
        gameId: "one-piece",
        priority: "active",
        actorId: "south",
        kind: "chooseAction",
        title: "Choose turn order",
        canCancel: false,
        steps: [
          {
            id: "order:actions",
            kind: "chooseAction",
            label: "Turn order",
            actions: ["south", "north"].map((seat) => ({
              id: `chooseFirstPlayer:${seat}`,
              label: seat,
              commandType: "chooseFirstPlayer",
            })),
          },
        ],
        submit: {
          commandType: "chooseFirstPlayer",
          payloadSchemaVersion: 1,
          requiredStepIds: ["order:actions"],
        },
      },
    ];
    const view = buildOnePieceInteractionView({
      actorId: "player-47",
      seat: "south",
      stateVersion: 7,
      playerView,
    });
    const control = {
      type: "chooseFirstPlayer",
      seat: "south",
      label: "Go second",
      targetIds: ["north"],
    } as const;
    expect(onePieceActionForControl(view, "south", { ...control, targetIds: ["north"] })?.id).toBe(
      "chooseFirstPlayer:north",
    );
    expect(
      onePieceActionForControl(view, "north", { ...control, targetIds: ["north"] }),
    ).toBeUndefined();
    expect(onePieceActionForControl(view, "south", { ...control, targetIds: [] })).toBeUndefined();
    expect(buildOnePiecePlayerCommand("judgeSetWinner", "south", { winner: "south" })).toBeNull();
    expect(
      buildOnePiecePlayerCommand("judgeResolvePrompt", "south", { promptId: "prompt:1" }),
    ).toBeNull();
  });

  it("projects a numeric loop declaration and maps its submission", () => {
    const engine = OnePieceTestEngine.create({}, {});
    const view = engine.getView("south");
    view.decisions = [
      {
        id: "loop-1",
        gameId: "one-piece",
        priority: "active",
        actorId: "south",
        kind: "chooseNumber",
        title: "Declare loop repetitions",
        source: undefined,
        steps: [
          {
            id: "loop-1:iterations",
            kind: "chooseNumber",
            label: "Repetitions",
            min: 0,
            max: Number.MAX_SAFE_INTEGER,
            integer: true,
            field: "iterations",
          },
        ],
        submit: {
          commandType: "resolvePrompt",
          payloadSchemaVersion: 1,
          promptId: "loop-1",
          requiredStepIds: ["loop-1:iterations"],
        },
        canCancel: false,
      },
    ];
    const interaction = buildOnePieceInteractionView({
      actorId: "player-south",
      seat: "south",
      stateVersion: 7,
      playerView: view,
    });
    expect(interaction.actions[0]?.inputs).toEqual([
      {
        kind: "number",
        id: "iterations",
        text: { key: "Repetitions" },
        required: true,
        min: 0,
        max: Number.MAX_SAFE_INTEGER,
        step: 1,
      },
    ]);
    const submission = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 7,
      actionId: "resolvePrompt",
      requestId: "one-piece:7:loop-1",
      values: { iterations: 12 },
    });
    expect(onePieceSubmissionToPayload(submission)).toEqual({
      moveType: "resolvePrompt",
      payload: { promptId: "loop-1", iterations: 12 },
    });
    expect(JSON.stringify(interaction)).not.toContain("fingerprint");
  });

  it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1])("rejects invalid loop count %s", (iterations) => {
    const submission = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 7,
      actionId: "resolvePrompt",
      requestId: "one-piece:7:loop-1",
      values: { iterations },
    });
    expect(() => onePieceSubmissionToPayload(submission)).toThrow(
      "Loop iterations must be a nonnegative safe integer",
    );
  });

  it("preserves a single-card cost selection", () => {
    const submission = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 7,
      actionId: "resolvePrompt",
      requestId: "one-piece:7:prompt-1",
      values: { cost: "card-1" },
    });

    expect(onePieceSubmissionToPayload(submission)).toEqual({
      moveType: "resolvePrompt",
      payload: {
        promptId: "prompt-1",
        selectedIds: ["card-1"],
      },
    });
  });

  it("rejects multiple prompt selection fields", () => {
    const submission = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 7,
      actionId: "resolvePrompt",
      requestId: "one-piece:7:prompt-1",
      values: { selection: ["card-1"], cost: ["card-2"] },
    });

    expect(() => onePieceSubmissionToPayload(submission)).toThrow(
      "Only one of optionId, selection, cost, order, or iterations may be provided",
    );
  });

  it("extracts One Piece setup values from action ids", () => {
    const joKenPo = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 7,
      actionId: "chooseJoKenPo:paper",
      requestId: "one-piece:7:chooseJoKenPo:paper",
      values: {},
    });
    const firstPlayer = InteractionSubmission.parse({
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: 8,
      actionId: "chooseFirstPlayer:north",
      requestId: "one-piece:8:chooseFirstPlayer:north",
      values: {},
    });

    expect(onePieceSubmissionToPayload(joKenPo)).toEqual({
      moveType: "chooseJoKenPo",
      payload: {
        choice: "paper",
      },
    });
    expect(onePieceSubmissionToPayload(firstPlayer)).toEqual({
      moveType: "chooseFirstPlayer",
      payload: {
        firstPlayer: "north",
      },
    });
  });
});
