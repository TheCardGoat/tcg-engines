import { useViewportSize } from "@mantine/hooks";
import { isLandscapePhone } from "./board-layout";
import { RiftboundCardFace } from "./RiftboundCardFace";
import { entityFor } from "./riftbound-entity";
import { m } from "../../i18n/messages";
import { useRef, useState, type ReactNode } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { PostGameModal } from "@tcg/simulator-ui";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import classes from "./RiftboundPostGameSummary.module.css";

export interface RiftboundPostGameSummaryProps {
  state: RiftboundClientMatchStateV1;
  viewerId?: string | null;
  names?: Readonly<Record<string, string>>;
  ready?: boolean;
  endReason?: string;
  local?: boolean;
  /** Only pass a confirmed match result. A finished game alone does not finish a series. */
  matchResult?: { winnerId?: string; scores: Readonly<Record<string, number>> };
  meta?: ReactNode;
  actions?: ReactNode;
  status?: ReactNode;
}

/** Mount per finished game so board inspection never opens the same result again. */
export function RiftboundPostGameSummary({
  state,
  viewerId,
  names = {},
  ready = true,
  endReason,
  local = false,
  matchResult,
  meta,
  actions,
  status,
}: RiftboundPostGameSummaryProps) {
  const phone = isLandscapePhone(useViewportSize());
  const [dismissed, setDismissed] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const terminal = state.terminal;
  if (!terminal) return null;
  const name = (id: string) => names[id] ?? id;
  const winnerId = matchResult ? matchResult.winnerId : terminal.winnerId;
  const seated = !!viewerId && state.players.includes(viewerId);
  const sameTeam =
    !!viewerId &&
    !!winnerId &&
    state.teams?.[viewerId] !== undefined &&
    state.teams[viewerId] === state.teams[winnerId];
  const outcome =
    !winnerId || !seated ? "draw" : winnerId === viewerId || sameTeam ? "win" : "loss";
  const title =
    !seated && winnerId
      ? m.value1_wonvalue2({ value1: name(winnerId), value2: matchResult ? " the match" : "" })
      : matchResult
        ? winnerId
          ? outcome === "win"
            ? m.match_won()
            : m.match_lost()
          : m.match_drawn()
        : undefined;
  const reasonCode = endReason ?? terminal.reason;
  const reason =
    reasonCode === "concession" || reasonCode === "concede"
      ? m.game_ended_by_concession()
      : reasonCode === "Game over"
        ? m.game_finished()
        : reasonCode.replaceAll("_", " ");
  const players = [...state.players].sort((a, b) => (a === viewerId ? -1 : b === viewerId ? 1 : 0));
  const count = (id: string, zone: string) => state.zoneOrder[`${id}:${zone}`]?.length ?? 0;
  const participant = (id: string) => {
    const legend = Object.values(state.cards).find(
      (card) => card.ownerId === id && card.zone === "legend" && card.face === "up",
    );
    const definition = legend && state.cardDefinitions[legend.cardId];
    return (
      <section className={classes.participant}>
        {legend && (
          <div className={classes.portrait}>
            <RiftboundCardFace
              entity={entityFor(legend, state)}
              as="div"
              fill
              fullImageChrome="edge-to-edge"
            />
          </div>
        )}
        <div>
          <Text size="xs" c="dimmed">
            {id === viewerId ? m.you() : m.player()}
          </Text>
          <Text fw={700}>{name(id)}</Text>
          {definition && <Text size="sm">{definition.name}</Text>}
          <Text size="xl" fw={700}>
            {state.scores?.[id] ?? "—"}{" "}
            <Text span size="sm">
              {m.points()}
            </Text>
          </Text>
        </div>
      </section>
    );
  };
  return (
    <>
      <Button
        ref={launcher}
        className={classes.launcher}
        hidden={!ready || !dismissed}
        onClick={() => setDismissed(false)}
      >
        {m.view_summary()}
      </Button>
      <PostGameModal
        open={ready && !dismissed}
        layout="compact"
        outcome={outcome}
        title={title}
        reason={reason}
        celebrate={false}
        testId="riftbound-post-game-summary"
        dataEndReason={reasonCode}
        returnFocusRef={launcher}
        onClose={() => setDismissed(true)}
        participants={
          !phone && players.length === 2
            ? { left: participant(players[0]!), right: participant(players[1]!) }
            : undefined
        }
        meta={
          <>
            {phone && players.length === 2 && state.scores && (
              <strong>{players.map((id) => state.scores?.[id] ?? "—").join(" – ")}</strong>
            )}
            {!phone && <span>{local ? m.local_practice() : m.hosted_game()}</span>}
            <span>
              {m.turn_label()} {state.turn.number}
            </span>
            {!phone && state.targetScore !== undefined && (
              <span>
                {m.target_label_label()} {state.targetScore} {m.points()}
              </span>
            )}
            {meta}
          </>
        }
        sections={[
          {
            id: "result",
            label: m.result(),
            content: (
              <Stack gap="sm">
                {status && <div role="status">{status}</div>}
                {matchResult && (
                  <Text fw={600}>
                    {m.match_score()}{" "}
                    {players.map((id) => `${name(id)} ${matchResult.scores[id] ?? 0}`).join(" · ")}
                  </Text>
                )}
                <div className={classes.scroll}>
                  <table className={classes.table}>
                    <caption>{m.final_public_state()}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{m.player()}</th>
                        <th scope="col">{m.points_label()}</th>
                        <th scope="col">{m.hand()}</th>
                        <th scope="col">{m.deck()}</th>
                        <th scope="col">{m.discard()}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((id) => (
                        <tr key={id}>
                          <th scope="row">{name(id)}</th>
                          <td>{state.scores?.[id] ?? "—"}</td>
                          <td>{count(id, "hand")}</td>
                          <td>{count(id, "deck")}</td>
                          <td>{count(id, "discard")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Stack>
            ),
          },
        ]}
        actions={
          <Group gap="xs" wrap="wrap">
            <Button variant="default" onClick={() => setDismissed(true)}>
              {m.inspect_board()}
            </Button>
            {actions}
          </Group>
        }
      />
    </>
  );
}
