import {
  projectStateForSeat,
  type GameCommand,
  type MatchSeat,
  type MatchState,
} from "@tcg/op-engine";
import {
  buildOnePieceInteractionView,
  buildOnePiecePlayerCommand,
  onePieceActionForControl,
  onePieceSubmissionToPayload,
} from "@tcg/one-piece-server-adapter/interaction-protocol";
import {
  validateInteractionSubmission,
  type EngineInteractionView,
  type InteractionSubmission,
} from "@tcg/protocol";
import {
  InteractionDraftPrompt,
  InteractionWorkspace,
  ZoneCardTargetsContext,
  resolveInteractionText,
  useInteractionBoard,
  useInteractionDraft,
} from "@tcg/simulator-ui";
import { useMemo } from "react";
import { visibleBoardCardIds } from "../data/staticBoard";
import { OnePieceCardFace } from "./OnePieceCardFace";
import { OnePieceSimulatorShell, type OnePieceSimulatorShellProps } from "./OnePieceSimulatorShell";

type PracticeTableProps = Omit<OnePieceSimulatorShellProps, "onAction" | "controlledSeat"> & {
  state: MatchState;
  controlledSeat: MatchSeat;
  version: number;
  disabled: boolean;
  onCommand: (command: GameCommand) => boolean;
};

export function OnePiecePracticeTable({
  state,
  version,
  controlledSeat,
  disabled,
  onCommand,
  ...table
}: PracticeTableProps) {
  const view = useMemo(
    () =>
      buildOnePieceInteractionView({
        actorId: controlledSeat,
        seat: controlledSeat,
        stateVersion: version,
        playerView: projectStateForSeat(state, controlledSeat),
      }),
    [controlledSeat, state, version],
  );

  const submit = (submission: InteractionSubmission) => {
    if (disabled || !validateInteractionSubmission(view, submission).ok) return false;
    const { moveType, payload } = onePieceSubmissionToPayload(submission);
    const command = buildOnePiecePlayerCommand(moveType, controlledSeat, payload);
    return command !== null && onCommand(command);
  };

  return (
    <InteractionWorkspace
      view={view}
      viewerId={controlledSeat}
      disabled={disabled}
      onSubmit={submit}
      deferInitialSubmission={(action) => action.id === "resolvePrompt"}
    >
      <PracticeControls
        {...table}
        controlledSeat={controlledSeat}
        view={view}
        submit={submit}
        onConcede={() => onCommand({ type: "concede", seat: controlledSeat })}
      />
    </InteractionWorkspace>
  );
}

function PracticeControls({
  view,
  submit,
  onConcede,
  ...table
}: Omit<OnePieceSimulatorShellProps, "onAction"> & {
  controlledSeat: MatchSeat;
  view: EngineInteractionView;
  submit: (submission: InteractionSubmission) => boolean;
  onConcede: () => void;
}) {
  const draft = useInteractionDraft();
  const targets = useInteractionBoard(view);
  const entities = useMemo(
    () => new Map(table.board.entities.map((entity) => [entity.id, entity])),
    [table.board.entities],
  );
  const visibleEntityIds = useMemo(
    () => visibleBoardCardIds(table.board.table, entities),
    [table.board.table, entities],
  );
  const targetInLowerHand = table.board.table.zones
    .find((zone) => zone.id === "player-hand")
    ?.entityIds.some((id) => targets.candidateIds.has(id));
  return (
    <>
      <ZoneCardTargetsContext value={targets}>
        <OnePieceSimulatorShell
          {...table}
          actions={
            draft.active
              ? table.actions?.filter((control) => control.type !== "endTurn")
              : table.actions
          }
          onAction={(control) => {
            if (control.type === "concede") {
              onConcede();
              return;
            }
            const action = onePieceActionForControl(view, table.controlledSeat, control);
            if (!action) return;
            // A card menu already chose the source. Keep every other decision
            // (slot, defender or payment) in the shared draft.
            const source = action.inputs.find(
              (input) =>
                input.kind === "entity-selection" &&
                input.candidates.length === 1 &&
                input.candidates[0]?.entity.instanceId === control.sourceId,
            );
            draft.begin(
              action.id,
              source && control.sourceId ? { [source.id]: [control.sourceId] } : undefined,
            );
          }}
        />
      </ZoneCardTargetsContext>
      <InteractionDraftPrompt
        view={view}
        viewerId={view.actorId}
        visibleEntityIds={visibleEntityIds}
        preferredPlacement={targetInLowerHand ? "top" : "bottom"}
        mobileDraggable
        onSubmit={submit}
        cancellable={view.status !== "choosing"}
        renderCandidate={(_, id) => {
          const card = entities.get(id);
          return card?.face === "public" ? (
            <OnePieceCardFace entity={card} density="mini" embedded />
          ) : null;
        }}
        candidateCaption={(input, id) => {
          const text =
            "candidates" in input
              ? input.candidates.find((candidate) => candidate.entity.instanceId === id)?.text
              : undefined;
          return text ? resolveInteractionText(text) : entities.get(id)?.title;
        }}
      />
    </>
  );
}
