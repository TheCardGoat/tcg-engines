import { useState } from "react";
import { Alert, Button, Group, NativeSelect, Text } from "@mantine/core";
import type { MatchSession } from "@tcg/game-page-contract";
import {
  getRiftboundCardName,
  riftboundCatalog,
  riftboundCardsByCanonicalId,
} from "@tcg/riftbound-cards";
import type { DeckList } from "@tcg/riftbound-engine";
import {
  standardPoolSchema,
  standardSelectionSchema,
  availableStandardBattlefields,
} from "@tcg/riftbound-server-adapter/standard-preparation-contract";
import { validateStandardPreparation } from "@tcg/riftbound-server-adapter/standard-preparation";
import { useMatchSession } from "../../simulator/MatchSessionProvider";
import { MatchSessionRecovery } from "../../simulator/MatchSessionRecovery";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { RiftboundSideboard } from "./RiftboundSideboard";

type Preparation = Extract<MatchSession, { phase: "preparation" }>;
export function RiftboundPreparationPage({ session }: { session: Preparation }) {
  const pool = standardPoolSchema.safeParse(session.preparation.pool);
  const selection = standardSelectionSchema.safeParse(session.preparation.selection);
  if (session.preparation.kind !== "riftbound-standard" || !pool.success || !selection.success)
    return (
      <SimulatorRouteStatus
        title="Preparation unavailable"
        message="The server returned an invalid Riftbound preparation view."
      />
    );
  return (
    <StandardPreparation
      key={`${session.preparation.gameId}:${session.preparation.locked}`}
      session={session}
      pool={pool.data}
      initial={selection.data}
    />
  );
}
function StandardPreparation({
  session,
  pool,
  initial,
}: {
  session: Preparation;
  pool: ReturnType<typeof standardPoolSchema.parse>;
  initial: ReturnType<typeof standardSelectionSchema.parse>;
}) {
  const { submitPreparation } = useMatchSession();
  const view = session.preparation;
  const [battlefield, setBattlefield] = useState(initial.battlefield);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = (id: string) => {
    const value = riftboundCardsByCanonicalId.get(id);
    if (!value) throw new Error(`Unknown registered card: ${id}`);
    return {
      name: getRiftboundCardName(id, value.name),
      tags: value.tags,
      champion:
        /unit/i.test(value.cardType) &&
        (/champion/i.test(value.cardType) ||
          value.tags.some((tag) => tag.toLowerCase() === "champion")),
    };
  };
  const normalize = (deck: DeckList) => ({
    ...deck,
    main: [...deck.main],
    runes: [...deck.runes],
    battlefields: [...deck.battlefields],
    sideboard: [...(deck.sideboard ?? [])],
  });
  const send = async (command: Parameters<typeof submitPreparation>[0]) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await submitPreparation(command);
      if (result.status === "rejected") setError(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save preparation.");
    } finally {
      setBusy(false);
    }
  };
  const order = view.turnOrder;
  return (
    <RiftboundSideboard
      deck={initial.deck}
      getCard={card}
      validateDraft={(deck) =>
        validateStandardPreparation(riftboundCatalog, pool, {
          deck: normalize(deck),
          battlefield,
        }).issues.map((issue) => issue.message)
      }
      editable={pool.stage === "sideboarding"}
      disabled={busy || view.locked || view.phase !== "selecting"}
      deadlineAt={Date.parse(view.deadlineAt)}
      serverTime={Date.parse(view.serverTime)}
      error={error}
      instruction={
        pool.stage === "registered"
          ? view.canChangeDeck
            ? "Choose your deck and battlefield, then confirm preparation."
            : "Your registered deck is locked for game one. Choose your battlefield."
          : pool.stage === "draw"
            ? "After a draw, keep the same deck and battlefield."
            : "Click a card to move it. At 0:00, your unchanged deck is used automatically."
      }
      onConfirm={(deck) =>
        void send({
          type: "confirm_preparation",
          selection: { deck: normalize(deck), battlefield },
        })
      }
      controls={
        <>
          <MatchSessionRecovery />
          <Group justify="space-between" align="end">
            <NativeSelect
              label="Battlefield"
              value={battlefield}
              onChange={(event) => setBattlefield(event.currentTarget.value)}
              disabled={
                busy ||
                view.locked ||
                view.phase !== "selecting" ||
                pool.stage === "draw" ||
                pool.matchFormat === "best_of_1"
              }
              data={availableStandardBattlefields(pool).map((value) => ({
                value,
                label: card(value).name,
              }))}
            />
            <Text size="sm">
              {view.locked ? "Your deck is confirmed." : "Choose your deck and battlefield."}{" "}
              {view.opponentReady ? "Opponent ready." : "Opponent preparing…"}
            </Text>
          </Group>
          {order.stage === "choosing" &&
            view.phase === "choosing-first-player" &&
            (order.chooserId === view.playerId ? (
              <Group mt="sm">
                <Button
                  disabled={busy}
                  onClick={() =>
                    void send({
                      type: "choose_preparation_first_player",
                      firstPlayerId: view.playerId,
                    })
                  }
                >
                  Play first
                </Button>
                <Button
                  variant="default"
                  disabled={busy}
                  onClick={() =>
                    void send({
                      type: "choose_preparation_first_player",
                      firstPlayerId: view.opponent.playerId,
                    })
                  }
                >
                  Play second
                </Button>
              </Group>
            ) : (
              <Alert mt="sm">Your opponent is choosing who plays first.</Alert>
            ))}
          {order.stage === "chosen" && (
            <Text size="sm" mt="sm">
              {order.firstPlayerId === view.playerId
                ? "You play first."
                : "Your opponent plays first."}
            </Text>
          )}
        </>
      }
    />
  );
}
