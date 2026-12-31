import { z } from "zod";
import { equippedIds, presentedEquipment } from "./pregame-equipment";
import { useState } from "react";
import { Paper } from "@mantine/core";
import { MatchSessionRecovery } from "../../simulator/MatchSessionRecovery";
import type { MatchSession } from "@tcg/game-page-contract";

import {
  resolveFabEquipmentSelection,
  presentFabEquipment,
  type FabPregameCardPool,
} from "@tcg/flesh-and-blood-engine/simulator";
import { SimulatorRouteStatus } from "@tcg/simulator-ui";
import { useMatchSession } from "../../simulator/MatchSessionProvider";
import { FabPregameSideboard } from "./FabPregameSideboard";
import { FabFirstPlayerChoice } from "./FabFirstPlayerChoice";

type PreparationSession = Extract<MatchSession, { phase: "preparation" }>;

const selectionSchema = z.strictObject({
  equipment: equippedIds,
  deck: z.array(
    z.strictObject({ canonicalId: z.string().min(1), quantity: z.number().int().positive() }),
  ),
});
const projectionPool = z.object({
  format: z.enum(["cc", "silverAge", "ll", "blitz", "shapeshifter"]),
  heroId: z.string().min(1),
  entries: z.array(
    z.object({
      canonicalId: z.string().min(1),
      quantity: z.number().int().positive(),
      source: z.enum(["equipment", "main", "inventory"]),
    }),
  ),
  cardDefinitions: z.record(
    z.string(),
    z.object({ canonicalId: z.string().min(1) }).and(
      z.union([
        z.object({
          base: z.object({
            names: z.array(z.string()),
            typeBox: z.object({ types: z.array(z.string()) }),
            keywords: z.array(z.unknown()),
          }),
        }),
        z.object({ types: z.array(z.string()) }),
      ]),
    ),
  ),
});
function isProjectedPool(value: unknown): value is FabPregameCardPool {
  // The simulator consumes the original engine definitions, including abilities.
  const parsed = projectionPool.safeParse(value);
  if (!parsed.success) return false;
  const { cardDefinitions, entries, heroId } = parsed.data;
  return (
    cardDefinitions[heroId]?.canonicalId === heroId &&
    entries.every(({ canonicalId }) => cardDefinitions[canonicalId]?.canonicalId === canonicalId)
  );
}
function parsePregameProjection(view: PreparationSession["preparation"]) {
  const { pool, selectionStage, player, opponent } = view;
  if (!isProjectedPool(pool)) return null;
  const selection = selectionSchema.safeParse(view.selection);
  if (!selection.success) return null;
  const own = presentedEquipment.optional().safeParse(player.presented);
  const other = presentedEquipment.optional().safeParse(opponent.presented);
  if (!own.success || !other.success) return null;
  if (selectionStage === "final") {
    if (view.turnOrder.stage !== "chosen" || !own.data || !other.data) return null;
    const locked = resolveFabEquipmentSelection(pool, selection.data.equipment);
    if (locked.status === "rejected") return null;
    const expected = presentFabEquipment(pool, locked.equipment);
    if (
      own.data.equipment.length !== expected.length ||
      own.data.equipment.some((card) => {
        const match = expected.find(({ slot }) => slot === card.slot);
        if (!match) return true;
        if ("faceDown" in card) return !("faceDown" in match);
        return !("canonicalId" in match) || card.canonicalId !== match.canonicalId;
      })
    )
      return null;
  } else if (own.data || other.data) return null;
  return {
    ...view,
    pool,
    selection: selection.data,
    player: { ...player, presented: own.data },
    opponent: { ...opponent, presented: other.data },
  };
}

export function FabPreparationPage({ session }: { session: PreparationSession }) {
  const { submitPreparation, error: recoveryError } = useMatchSession();
  const [error, setError] = useState<string | null>(null);
  const pregame = parsePregameProjection(session.preparation);
  if (!pregame)
    return (
      <SimulatorRouteStatus
        title="Preparation unavailable"
        message="The server returned an invalid preparation view."
      />
    );
  const submit = async (
    _suffix: string,
    body: { gameId?: string; firstPlayerId: string } | { gameId?: string; selection: unknown },
  ) => {
    setError(null);
    try {
      const result = await submitPreparation(
        "firstPlayerId" in body
          ? { type: "choose_preparation_first_player", firstPlayerId: body.firstPlayerId }
          : { type: "confirm_preparation", selection: body.selection },
      );
      if (result.status === "rejected") throw new Error(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save preparation.");
      throw cause;
    }
  };
  return (
    <div className="flex h-dvh min-h-0 flex-col [&_.fab-sideboard]:h-auto [&_.fab-sideboard]:flex-1">
      {error ? <div role="alert">{error}</div> : null}
      {pregame.turnOrder.stage === "chosen" && recoveryError && (
        <Paper p="sm" className="shrink-0">
          <MatchSessionRecovery />
        </Paper>
      )}
      <FabPregameSideboard
        key={`${pregame.gameId}:${pregame.selectionStage ?? "initial"}`}
        selectionStage={pregame.turnOrder.stage === "choosing" ? "initial" : pregame.selectionStage}
        opponentFirst={
          pregame.turnOrder.stage === "chosen" &&
          pregame.turnOrder.firstPlayerId !== pregame.playerId
        }
        pool={pregame.pool}
        initialSelection={pregame.selection}
        player={pregame.player}
        opponent={pregame.opponent}
        deadline={Date.parse(pregame.deadlineAt)}
        opponentReady={pregame.opponentReady}
        locked={pregame.locked}
        onConfirm={(selection) => {
          void submit("", { gameId: pregame.gameId, selection }).catch(() => {});
        }}
        onLeave={() => window.location.assign("/flesh-and-blood/simulator")}
        turnOrderLabel={
          pregame.turnOrder.stage === "choosing"
            ? "Choosing turn order"
            : pregame.turnOrder.firstPlayerId === pregame.playerId
              ? "You go first"
              : "You go second"
        }
        turnOrderBlocking={
          pregame.turnOrder.stage === "choosing" && pregame.turnOrder.chooserId === pregame.playerId
        }
        turnOrderDialog={
          pregame.turnOrder.stage === "choosing" ? (
            <FabFirstPlayerChoice
              player={pregame.player}
              opponent={pregame.opponent}
              deadline={Date.parse(pregame.deadlineAt)}
              canChoose={pregame.turnOrder.chooserId === pregame.playerId}
              recovery={<MatchSessionRecovery />}
              onChoose={(goFirst) =>
                submit("/first-player", {
                  gameId: pregame.gameId,
                  firstPlayerId: goFirst ? pregame.playerId : pregame.opponent.playerId,
                })
              }
            />
          ) : undefined
        }
      />
    </div>
  );
}
