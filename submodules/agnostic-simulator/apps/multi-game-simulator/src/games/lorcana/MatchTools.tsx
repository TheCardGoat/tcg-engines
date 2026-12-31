import { Badge, Button, Group, NativeSelect, NumberInput, Stack, Text } from "@mantine/core";
import { deriveClockView, type LorcanaProjectedBoardView } from "@tcg/lorcana-engine";
import { ClockReadout, DropClaimControl } from "@tcg/simulator-ui";
import type { DropEligibility } from "@tcg/protocol";
import { useEffect, useState } from "react";
import { LiveMatchChatPanel } from "../../simulator/chat/LiveMatchChatPanel";
import type { useGameStateCorrection } from "../../simulator/correction/useGameStateCorrection";
import type { LorcanaTableView } from "./board-projection";

export interface OpponentRecovery {
  /** The seated viewer who can request recovery. Spectators never receive controls. */
  actor: string;
  disabled: boolean;
  /** Server-projected drop eligibility. Null until the gateway reports it. */
  eligibility: DropEligibility | null;
  onSkip: () => void;
  onDrop: () => void;
}

/** What the server last reported about a seated player. `away` is known once that player reports. */
export interface SeatPresence {
  playerId: string;
  connection: "connected" | "reconnecting" | "disconnected";
  away: boolean | null;
}

function SeatStatus({ seat }: { seat: SeatPresence }) {
  if (seat.connection !== "connected")
    return (
      <Badge variant="light" color="red" role="status">
        {seat.connection === "reconnecting" ? "Reconnecting" : "Disconnected"}
      </Badge>
    );
  return (
    <Badge variant="light" color="yellow" role="status">
      Away
    </Badge>
  );
}

export function MatchClocks({
  timer,
  table,
  serverOffset,
  recovery,
  presence,
}: {
  serverOffset: number;
  timer: LorcanaProjectedBoardView["timerView"];
  table: LorcanaTableView;
  recovery?: OpponentRecovery;
  /** Seats whose connection or away state is shown next to their clock. */
  presence?: readonly SeatPresence[];
}) {
  const [now, setNow] = useState(Date.now);
  const running = Object.values(timer.players ?? {}).some((clock) => clock.isRunning);
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [timer, running]);
  // A seat shows its clock, its reported state, or both. An untimed match still reports state.
  const seats = table.table.seats.flatMap((seat) => {
    const reported = presence?.find((entry) => entry.playerId === seat.id);
    const status =
      reported && (reported.connection !== "connected" || reported.away) ? (
        <SeatStatus seat={reported} />
      ) : null;
    const clock = timer.players?.[seat.id];
    if (!clock) {
      return status
        ? [
            <Group key={seat.id} gap={4} wrap="nowrap">
              <Text size="sm">{seat.label}</Text>
              {status}
            </Group>,
          ]
        : [];
    }
    const view = deriveClockView(clock, now + serverOffset);
    return [
      <Group key={seat.id} gap={4} wrap="nowrap">
        <ClockReadout
          label={seat.label}
          value={view.formattedTime}
          active={view.isRunning}
          urgency={
            view.urgencyClass === "timer--critical"
              ? "critical"
              : view.urgencyClass === "timer--danger"
                ? "danger"
                : view.urgencyClass
                  ? "warning"
                  : "normal"
          }
        />
        {status}
      </Group>,
    ];
  });
  const clocks = seats.length > 0 && <Group gap="xs">{seats}</Group>;
  if (!recovery) return clocks;
  const opponent = table.table.seats.find((seat) => seat.id !== recovery.actor);
  const opponentClock = opponent && timer.players?.[opponent.id];
  // The server re-checks every skip. The interpolated clock only decides when to offer it.
  const canSkip =
    !recovery.disabled &&
    !!opponentClock &&
    deriveClockView(opponentClock, now + serverOffset).canSkipOpponent;
  if (!canSkip && !recovery.eligibility) return clocks;
  return (
    <Stack gap="xs">
      {clocks}
      {canSkip && (
        <Group gap="xs" role="status">
          <Text size="sm" style={{ flex: 1 }}>
            Your opponent exceeded the decision time limit.
          </Text>
          <Button
            size="compact-sm"
            variant="light"
            disabled={recovery.disabled}
            onClick={recovery.onSkip}
          >
            Skip opponent’s turn
          </Button>
        </Group>
      )}
      {recovery.eligibility && (
        <DropClaimControl
          eligibility={recovery.eligibility}
          serverNowMs={recovery.eligibility.projectedAtMs}
          disabled={recovery.disabled}
          onClaim={recovery.onDrop}
        />
      )}
    </Stack>
  );
}

type Session = ReturnType<typeof useGameStateCorrection>;
const tools = {
  manualSetLore: "Set lore",
  manualSetInkDrops: "Set ink drops",
  manualSetDamage: "Set damage",
  manualMoveCard: "Move card",
} as const;

function CorrectionEditor({
  session,
  table,
  actor,
  disabled,
}: {
  session: Session;
  table: LorcanaTableView;
  actor: string;
  disabled: boolean;
}) {
  const [move, setMove] = useState<string>("manualSetLore");
  const [playerId, setPlayer] = useState(actor);
  const [cardId, setCard] = useState("");
  const [zone, setZone] = useState("hand");
  const [position, setPosition] = useState("top");
  const [amount, setAmount] = useState<string | number>(0);
  const playerTool = ["manualSetLore", "manualSetInkDrops"].includes(move);
  const cardTool = !playerTool;
  const numeric = ["manualSetLore", "manualSetInkDrops", "manualSetDamage"].includes(move);
  const playableIds = new Set(
    table.table.zones.filter((z) => z.role === "battlefield").flatMap((z) => z.entityIds),
  );
  const cards = table.entities.filter(
    (e) => e.face !== "hidden" && (move !== "manualSetDamage" || playableIds.has(e.id)),
  );
  const card = cards.find((e) => e.id === cardId);
  function apply() {
    const payload: Record<string, unknown> = {};
    if (playerTool) payload.playerId = playerId;
    if (cardTool && card) payload.cardId = card.id;
    if (numeric) payload[move === "manualSetDamage" ? "damage" : "amount"] = amount;
    if (move === "manualMoveCard" && card) {
      payload.targetZoneId = zone + ":" + card.ownerId;
      if (zone === "deck") payload.position = position;
    }
    session.execute(move, payload);
  }
  return (
    <Stack gap="xs">
      <NativeSelect
        label="Correction"
        value={move}
        data={Object.entries(tools).map(([value, label]) => ({ value, label }))}
        onChange={(e) => setMove(e.currentTarget.value)}
      />
      {playerTool && (
        <NativeSelect
          label="Player"
          value={playerId}
          data={table.table.seats.map((s) => ({ value: s.id, label: s.label }))}
          onChange={(e) => setPlayer(e.currentTarget.value)}
        />
      )}
      {cardTool && (
        <NativeSelect
          label="Card"
          value={cardId}
          data={[
            { value: "", label: "Choose card" },
            ...cards.map((c) => ({
              value: c.id,
              label:
                c.title +
                " · " +
                (table.table.zones.find((z) => z.entityIds.includes(c.id))?.label ?? "") +
                " · " +
                (table.table.seats.find((s) => s.id === c.ownerId)?.label ?? ""),
            })),
          ]}
          onChange={(e) => setCard(e.currentTarget.value)}
        />
      )}
      {numeric && (
        <NumberInput
          label="Amount"
          min={0}
          allowDecimal={false}
          value={amount}
          onChange={setAmount}
        />
      )}
      {move === "manualMoveCard" && (
        <NativeSelect
          label="Destination"
          data={["hand", "play", "discard", "deck", "inkwell"]}
          value={zone}
          onChange={(e) => setZone(e.currentTarget.value)}
        />
      )}
      {move === "manualMoveCard" && zone === "deck" && (
        <NativeSelect
          label="Deck position"
          data={["top", "bottom"]}
          value={position}
          onChange={(e) => setPosition(e.currentTarget.value)}
        />
      )}
      <Button
        disabled={
          disabled ||
          (cardTool && !card) ||
          (numeric && (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0))
        }
        onClick={apply}
      >
        Apply correction
      </Button>
    </Stack>
  );
}

export function MatchTools({
  session,
  actor,
  table,
  connected,
  chat,
  propose,
  manual,
  undo,
  undoTurn,
}: {
  session: Session;
  actor: string;
  table: LorcanaTableView;
  connected: boolean;
  chat: boolean;
  propose: boolean;
  manual: boolean;
  undo: boolean;
  undoTurn: boolean;
}) {
  const pending = session.proposal;
  const label =
    pending?.actionType === "undo"
      ? pending.undoScope === "turn_start"
        ? "undo turn"
        : "undo move"
      : pending?.actionType === "enable_free_text_chat"
        ? "free text"
        : "correction";
  const disabled = !connected || !propose || !!pending;
  return (
    <>
      {pending && (
        <Group gap="xs" role="status">
          {pending.senderPlayerId === actor ? (
            <Text>Waiting for opponent approval ({label}).</Text>
          ) : (
            <>
              <Text>Opponent requests {label}.</Text>
              <Button disabled={!connected || !propose} onClick={session.accept}>
                Accept {label}
              </Button>
              <Button disabled={!connected || !propose} onClick={session.decline}>
                Decline {label}
              </Button>
            </>
          )}
        </Group>
      )}
      <details>
        <summary>Match tools</summary>
        <Stack gap="xs">
          {chat && (
            <LiveMatchChatPanel
              canSend={connected}
              canRequestFreeText={
                propose && (!pending || pending.actionType === "enable_free_text_chat")
              }
              freeTextProposalPending={!!pending}
              onRequestFreeText={session.requestChat}
            />
          )}
          {manual &&
            (session.enabled ? (
              <>
                <CorrectionEditor
                  session={session}
                  table={table}
                  actor={actor}
                  disabled={!connected}
                />
                <Button disabled={disabled} onClick={session.exit}>
                  Exit correction
                </Button>
              </>
            ) : (
              <Button disabled={disabled} onClick={session.request}>
                Request correction
              </Button>
            ))}
          {undo && (
            <Button disabled={disabled} onClick={() => session.requestUndo("last_move")}>
              Request undo move
            </Button>
          )}
          {undoTurn && (
            <Button disabled={disabled} onClick={() => session.requestUndo("turn_start")}>
              Request undo turn
            </Button>
          )}
        </Stack>
      </details>
    </>
  );
}
