import { useCommittedLogAudio } from "../../simulator/audio/useCommittedLogAudio";
import { lorcanaLogCues } from "./audio";
import { Button, Group, Stack, Text } from "@mantine/core";
import type { EngineInteractionView, InteractionSubmission } from "@tcg/protocol";
import {
  EventLogPanel,
  InteractionActionMenu,
  InteractionDraftPrompt,
  InteractionWorkspace,
  useInteractionDraft,
  SimulatorViewportShell,
  SimulatorMatchSidebar,
  type SimulatorMatchParticipant,
} from "@tcg/simulator-ui";
import { LorcanaOpening } from "./LorcanaOpening";
import type { SimulatorEventLogEntry } from "@tcg/simulator-contract";
import { useState, type ReactNode } from "react";
import type { LorcanaTableView } from "./board-projection";
import { LorcanaBoard } from "./LorcanaBoard";

function DockButton({ action }: { action: EngineInteractionView["actions"][number] }) {
  const draft = useInteractionDraft();
  const [armed, setArmed] = useState(false);
  return (
    <Button
      size="xs"
      variant="light"
      color={action.intent === "concede" ? "red" : undefined}
      disabled={!action.enabled}
      onBlur={() => setArmed(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") setArmed(false);
      }}
      onClick={() => {
        if (action.id === "questWithAll" && !armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        draft.begin(action.id);
      }}
    >
      {armed ? "Confirm " + action.text.key.toLowerCase() : action.text.key}
    </Button>
  );
}

export function LorcanaTabletop({
  board,
  view,
  disabled,
  submit,
  submissionResetKey,
  controls,
  entries,
  silent = false,
  children,
}: {
  board: LorcanaTableView;
  view: EngineInteractionView;
  disabled: boolean;
  submit: (submission: InteractionSubmission) => boolean;
  submissionResetKey?: string;
  controls: ReactNode;
  entries?: SimulatorEventLogEntry[];
  silent?: boolean;
  children?: ReactNode;
}) {
  useCommittedLogAudio({
    entries,
    version: view.stateVersion,
    scope: view.actorId,
    silent,
    cues: lorcanaLogCues,
  });
  const turn = board.table.status.turn ? "Turn " + board.table.status.turn : "Setup";
  function participant(side: "top" | "bottom"): SimulatorMatchParticipant {
    const seat = board.table.seats.find((entry) => entry.perspective === side)!;
    return {
      id: seat.id,
      role: side === "top" ? "opponent" : "self",
      name: seat.label,
      shortLabel: seat.label,
      layout: "compact",
      showAvatar: false,
      active: seat.id === board.table.status.activeSeatId,
      metrics: seat.counters.map((counter) => ({ id: counter.label, ...counter })),
    };
  }
  function menu(actions: EngineInteractionView["actions"]) {
    if (disabled || actions.length === 0) return null;
    return <InteractionActionMenu view={{ ...view, actions }} viewerId={view.actorId} />;
  }
  const mainActions = view.actions.filter(
    (action) => action.source?.kind !== "card" && action.intent !== "concede",
  );
  const pass = mainActions.find((action) => action.intent === "pass");
  const quest = mainActions.find((action) => action.id === "questWithAll");
  const concede = view.actions.find((action) => action.intent === "concede");
  const cardActions = view.actions.filter((action) => action.source?.kind === "card");
  const cardActionPanel = (
    <Stack gap="xs" p="xs">
      {menu(
        mainActions.filter(
          (action) =>
            action.intent !== "pass" &&
            action !== quest &&
            action.intent !== "mulligan" &&
            !action.id.startsWith("first:"),
        ),
      )}
      {cardActions.length > 0 && !disabled && (
        <details>
          <summary>All card actions ({cardActions.length})</summary>
          {menu(cardActions)}
        </details>
      )}
    </Stack>
  );
  const panel = (
    <SimulatorMatchSidebar
      opponent={participant("top")}
      self={participant("bottom")}
      context={
        <Stack gap="xs" p="xs">
          <Text fw={700}>{turn}</Text>
          {controls}
          {children}
          {!disabled && quest && (
            <DockButton key={quest.id + ":" + quest.requestId} action={quest} />
          )}
          {!disabled && !view.actions.some((a) => a.intent === "mulligan") && (
            <InteractionDraftPrompt
              view={view}
              viewerId={view.actorId}
              onSubmit={submit}
              embedded
              cancellable
            />
          )}
        </Stack>
      }
      contextLabel="Match settings"
      activityLabel={entries ? "Event log and card actions" : "Card actions"}
      activity={
        entries
          ? {
              logLabel: "Event log",
              defaultTab: "log",
              log: (
                <EventLogPanel entries={entries} embedded density="compact" showHeader={false} />
              ),
              secondaryLabel: "Actions",
              secondary: cardActionPanel,
            }
          : { logLabel: "Card actions", log: cardActionPanel }
      }
      actions={{
        controls:
          !disabled && pass ? (
            <DockButton key={pass.id + ":" + pass.requestId} action={pass} />
          ) : null,
        danger:
          !disabled && concede ? (
            <DockButton key={concede.id + ":" + concede.requestId} action={concede} />
          ) : null,
      }}
    />
  );
  return (
    <InteractionWorkspace
      key={view.actorId}
      view={view}
      viewerId={view.actorId}
      onSubmit={submit}
      submissionResetKey={submissionResetKey}
      disabled={disabled}
      deferInitialSubmission={(action) =>
        action.intent === "mulligan" ||
        action.inputs.some((input) => input.kind === "entity-selection" && input.min === 0)
      }
    >
      <SimulatorViewportShell
        tabletop={
          <>
            <LorcanaBoard board={board} interaction={view} disabled={disabled} />
            {!disabled && (
              <LorcanaOpening
                key={view.actorId + ":" + view.stateVersion}
                board={board}
                view={view}
                submit={submit}
              />
            )}
          </>
        }
        sidebar={panel}
        mobilePanel={panel}
        mobileTopRail={
          <Group px="sm" h="100%" justify="space-between">
            <Text fw={700}>{turn}</Text>
            <Text size="sm">
              {board.table.seats.find((seat) => seat.id === board.table.status.activeSeatId)?.label}
            </Text>
          </Group>
        }
        mobileBottomRail={({ openSidebar }) => (
          <Group justify="space-between" px="xs" h="100%" wrap="nowrap">
            <Button size="xs" variant="light" onClick={openSidebar}>
              Match actions
            </Button>
            {!disabled && quest && (
              <DockButton key={quest.id + ":" + quest.requestId} action={quest} />
            )}
            {!disabled && pass && <DockButton key={pass.id + ":" + pass.requestId} action={pass} />}
          </Group>
        )}
      />
    </InteractionWorkspace>
  );
}
