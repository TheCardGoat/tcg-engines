import { RiftboundPostGameSummary } from "./RiftboundPostGameSummary";
import { usePracticePerformance } from "./practice-performance";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Group, NativeSelect, Stack, Text } from "@mantine/core";
import {
  manualState,
  isMeaningfulManualAction,
  resolveManualPayload,
  resolveManualCardHandle,
  readTabletopBatch,
  projectManualTable,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchActionV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { createManualPracticeFixture, createManualOpeningFixture } from "./manual-practice";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { RiftboundOpeningGuide, isManualOpeningState } from "./RiftboundOpeningGuide";
import { RiftboundRecoveryPrompt } from "./RiftboundRecoveryPrompt";
import {
  createManualBrowserFixture,
  describeManualFixtureTransition,
  type ManualBrowserFixture,
  type ManualFixtureTransition,
} from "./fixtures/manual-action-fixtures";
import {
  ManualFixtureDiagnostics,
  useFixtureAudioEvidence,
  useFixtureMotionEvidence,
} from "./fixtures/ManualFixtureDiagnostics";

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => Promise<void>;
  }
}
/** Human practice shares the hosted manual commands. The internal bot harness is separate. */
export function RiftboundPracticePage({ fixture }: { fixture?: ManualBrowserFixture } = {}) {
  const diagnostics =
    typeof window !== "undefined" &&
    (new URLSearchParams(window.location.search).get("diagnostics") === "1" || !!fixture);
  const frameStats = usePracticePerformance(diagnostics);
  const [mounted, setMounted] = useState(false),
    [state, setState] = useState(() =>
      fixture
        ? createManualBrowserFixture(fixture)
        : typeof window !== "undefined" &&
            new URLSearchParams(window.location.search).get("opening") === "1"
          ? createManualOpeningFixture()
          : createManualPracticeFixture(
              typeof window !== "undefined" &&
                new URLSearchParams(window.location.search).get("seats") === "4"
                ? 4
                : 2,
            ),
    );
  const [viewer, setViewer] = useState("p1"),
    [error, setError] = useState<string | null>(null);
  const [openingSidebar] = useState(() => isManualOpeningState(state, viewer));
  const [transitions, setTransitions] = useState<ManualFixtureTransition[]>([]);
  const audio = useFixtureAudioEvidence(!!fixture);
  const motionEvents = useFixtureMotionEvidence(!!fixture);
  const [recoveryRequest, setRecoveryRequest] = useState<{
    id: string;
    direction: "rewind" | "forward";
    senderId: string;
    recipientId: string;
    revision: number;
    branch: string;
  } | null>(null);
  const history = useRef<RiftboundClientMatchStateV1[]>([]),
    future = useRef<RiftboundClientMatchStateV1[]>([]);
  useEffect(() => setMounted(true), []);
  const visible = useMemo(() => projectManualTable(state, viewer), [state, viewer]);
  useEffect(() => {
    const switchSeat = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof Element &&
          event.target.closest('input,textarea,select,[contenteditable="true"]'))
      )
        return;
      if (event.key.toLowerCase() !== "v" && !(event.key === " " && event.shiftKey)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setViewer(
        (current) => state.players[(state.players.indexOf(current) + 1) % state.players.length]!,
      );
    };
    window.addEventListener("keydown", switchSeat, true);
    return () => window.removeEventListener("keydown", switchSeat, true);
  }, [state.players]);
  useEffect(() => {
    window.render_game_to_text = () =>
      JSON.stringify({
        profile: "manual-tabletop",
        coordinates: "DOM screen origin top-left; board zones identify logical locations",
        viewer,
        turn: visible.turn,
        scores: visible.scores,
        teams: visible.teams,
        resources: visible.runePools,
        cards: Object.values(visible.cards).map((c) => ({
          id: c.id,
          name: visible.cardDefinitions[c.cardId]?.name ?? "Hidden card",
          zone: c.zone,
          owner: c.ownerId,
          controller: c.controllerId ?? c.ownerId,
          face: c.face,
          exhausted: c.rotation % 180 === 90,
          counters: c.counters,
        })),
        chain: visible.manual?.chain,
        focus: visible.manual?.focus,
        revision: visible.manual?.revision,
        error,
        frameStats,
        fixture: fixture?.id,
        transitions,
        audio,
        motionEvents,
      });
    window.advanceTime = async (ms: number) => {
      const end = performance.now() + Math.max(0, Math.min(ms, 10000));
      while (performance.now() < end)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    };
    return () => {
      delete window.render_game_to_text;
      delete window.advanceTime;
    };
  }, [visible, viewer, error, frameStats, fixture, transitions, audio, motionEvents]);
  const submit = (input: RiftboundClientMatchActionV1) => {
    try {
      let action = input;
      if (input.type === "tabletop")
        action = { ...input, ...readTabletopBatch(resolveManualPayload(state, { ...input })) };
      else if ("cardId" in input)
        action = { ...input, cardId: resolveManualCardHandle(state, input.cardId) };
      else if (input.type === "shuffle")
        action = { ...input, order: input.order.map((id) => resolveManualCardHandle(state, id)) };
      if (action.type === "tabletop")
        for (const op of action.operations) {
          if (op.kind === "roll")
            op.value = (crypto.getRandomValues(new Uint32Array(1))[0]! % op.sides) + 1;
          if (
            op.kind === "shuffle_pile" ||
            op.kind === "mulligan" ||
            op.kind === "recycle_trash" ||
            (op.kind === "extract" && op.recycleRemainder)
          )
            for (let i = op.order.length - 1; i > 0; i--) {
              const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
              [op.order[i], op.order[j]] = [op.order[j]!, op.order[i]!];
            }
        }
      const next = reduceRiftboundClientMatchStateV1(state, action);
      if (next !== state) {
        if (fixture)
          setTransitions((prior) => [
            ...prior.slice(-23),
            describeManualFixtureTransition(
              fixture,
              action,
              visible,
              projectManualTable(next, viewer),
            ),
          ]);
        if (isMeaningfulManualAction(action, state, next)) history.current.push(state);
        if (action.type !== "tabletop" || action.operations.some((op) => op.kind !== "signal"))
          future.current = [];
        setState(next);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action could not be applied");
    }
  };
  const applyRecovery = (direction: "rewind" | "forward", actor = viewer) => {
    const from = direction === "rewind" ? history : future,
      to = direction === "rewind" ? future : history;
    const checkpoint = from.current.pop();
    if (!checkpoint) {
      setError(`No ${direction} checkpoint`);
      return;
    }
    to.current.push(state);
    const restored = structuredClone(checkpoint);
    manualState(restored).branchId = crypto.randomUUID();
    setState(restored);
    if (fixture)
      setTransitions((prior) => [
        ...prior.slice(-23),
        {
          action: direction,
          actor,
          matched: fixture.match.kind === direction,
          conserved: true,
          changes: [],
        },
      ]);
    setError(null);
  };
  const recover = (direction: "rewind" | "forward") => {
    if (fixture?.setup !== "consent") {
      applyRecovery(direction);
      return;
    }
    if (!(direction === "rewind" ? history.current.length : future.current.length)) {
      setError("No eligible recovery checkpoint");
      return;
    }
    setRecoveryRequest({
      id: crypto.randomUUID(),
      direction,
      senderId: viewer,
      recipientId: state.players.find((p) => p !== viewer)!,
      revision: state.manual?.revision ?? 0,
      branch: state.manual?.branchId ?? "initial",
    });
  };
  const respondRecovery = (response: "approve" | "decline" | "cancel") => {
    const request = recoveryRequest;
    if (
      !request ||
      (response === "cancel" ? viewer !== request.senderId : viewer !== request.recipientId)
    ) {
      setError("This response belongs to another participant");
      return;
    }
    if (
      request.revision !== (state.manual?.revision ?? 0) ||
      request.branch !== (state.manual?.branchId ?? "initial")
    ) {
      setRecoveryRequest(null);
      setError("Recovery checkpoint changed");
      return;
    }
    setRecoveryRequest(null);
    setTransitions((prior) => [
      ...prior.slice(-23),
      {
        action: "recovery_response:" + response,
        actor: viewer,
        matched: fixture?.match.kind === "recovery_response",
        conserved: true,
        changes: [],
      },
    ]);
    if (response === "approve") applyRecovery(request.direction, request.senderId);
  };
  if (!mounted) return <Text p="md">Preparing manual practice…</Text>;
  return (
    <>
      {fixture && (
        <details className="riftbound-fixture-observation">
          <summary>Evidence</summary>
          <ManualFixtureDiagnostics
            fixture={fixture}
            transitions={transitions}
            audio={audio}
            motionEvents={motionEvents}
            projectedState={JSON.stringify(
              { ...visible, fixtureRecovery: recoveryRequest, fixtureMotion: motionEvents },
              null,
              2,
            )}
          />
        </details>
      )}
      {diagnostics && (
        <output
          style={{
            position: "fixed",
            left: 8,
            top: fixture ? 64 : 48,
            zIndex: 100,
            fontSize: 11,
            padding: 4,
            background: "#102027e8",
            color: "white",
            pointerEvents: "none",
          }}
          aria-label="Practice frame diagnostics"
        >
          {frameStats
            ? `${frameStats.fps} fps · p95 ${frameStats.p95ms} ms · ${frameStats.over32ms}/${frameStats.samples} frames over 32 ms`
            : "Sampling frame scheduling…"}
        </output>
      )}
      {visible.terminal && (
        <RiftboundPostGameSummary
          key={visible.terminal.endedAt}
          state={visible}
          names={Object.fromEntries(
            visible.players.map((id, index) => [id, `Player ${index + 1}`]),
          )}
          local
          actions={
            <Button component="a" href="?">
              New game
            </Button>
          }
        />
      )}
      <RiftboundTabletop
        defaultSidebarOpen={openingSidebar}
        state={visible}
        viewerId={viewer}
        onAction={submit}
        onRecover={recover}
        recoveryPrompt={
          recoveryRequest && (
            <RiftboundRecoveryPrompt
              senderId={recoveryRequest.senderId}
              viewerId={viewer}
              scope={recoveryRequest.direction === "forward" ? "forward" : "last_move"}
              onRespond={respondRecovery}
            />
          )
        }
        conflict={error}
        onDismissConflict={() => setError(null)}
        openingControls={
          <RiftboundOpeningGuide
            key={viewer}
            state={visible}
            viewerId={viewer}
            dispatch={(action) =>
              submit({
                ...action,
                actorId: viewer,
                actionId: crypto.randomUUID(),
                at: Date.now(),
              })
            }
          />
        }
        sidebarExtra={
          <Stack gap="sm">
            <Text size="sm">
              Manual practice · control either seat. Humans declare effects, targets and scoring.
            </Text>
            {!fixture && (
              <NativeSelect
                label="Local table"
                data={[
                  { value: "2", label: "Two seats" },
                  { value: "4", label: "Four seats · teams" },
                ]}
                value={String(state.players.length)}
                onChange={(e) => {
                  setState(createManualPracticeFixture(Number(e.currentTarget.value)));
                  setViewer("p1");
                  history.current = [];
                  future.current = [];
                }}
              />
            )}
            <NativeSelect
              label="Controlled seat"
              data={state.players}
              value={viewer}
              onChange={(e) => setViewer(e.currentTarget.value)}
            />
            <Group>
              <Button variant="light" onClick={() => recover("rewind")}>
                Rewind
              </Button>
              <Button variant="light" onClick={() => recover("forward")}>
                Forward
              </Button>
              <Button
                variant="subtle"
                onClick={() => {
                  setState(
                    createManualPracticeFixture(
                      typeof window !== "undefined" &&
                        new URLSearchParams(window.location.search).get("seats") === "4"
                        ? 4
                        : 2,
                    ),
                  );
                  history.current = [];
                  future.current = [];
                  setError(null);
                }}
              >
                Reset practice
              </Button>
            </Group>
          </Stack>
        }
      />
    </>
  );
}
