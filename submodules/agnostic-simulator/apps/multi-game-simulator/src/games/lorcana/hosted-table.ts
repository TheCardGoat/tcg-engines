import { CardsMapsSchema, type LiveMatchBootstrapV1 } from "@tcg/game-page-contract";
import { getAllCardsByIdSync, getLorcanaCardCatalogSync } from "@tcg/lorcana-cards/cards/sync";
import {
  projectFilteredLorcanaBoard,
  resolveLorcanaStaticResources,
  type FilteredMatchView,
} from "@tcg/lorcana-engine";
import { projectLorcanaTable } from "./board-projection";

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function filtered(value: unknown): value is FilteredMatchView {
  if (!record(value) || !record(value.G) || !record(value.ctx)) return false;
  const ctx = value.ctx;
  return (
    Array.isArray(ctx.playerIds) &&
    ctx.playerIds.length === 2 &&
    ctx.playerIds.every((id) => typeof id === "string") &&
    typeof ctx._stateID === "number" &&
    record(ctx.status) &&
    record(ctx.priority) &&
    record(ctx.random) &&
    record(ctx.zones) &&
    record(ctx.zones.public) &&
    record(ctx.zones.public.zoneSummaries) &&
    record(ctx.zones.reveals)
  );
}

function cardMaps(value: unknown) {
  const result = CardsMapsSchema.safeParse(
    record(value) && "cardsMaps" in value ? value.cardsMaps : value,
  );
  return result.success ? result.data : null;
}

export function projectHostedTable(
  state: unknown,
  resources: unknown,
  actor: string | null,
  participants: LiveMatchBootstrapV1["match"]["participants"],
) {
  const maps = cardMaps(resources);
  if (!maps || !filtered(state) || (actor && !state.ctx.playerIds.some((id) => id === actor)))
    return null;
  const board = projectFilteredLorcanaBoard(
    state,
    actor,
    resolveLorcanaStaticResources({
      cardsMaps: maps,
      cardCatalog: getLorcanaCardCatalogSync(),
    }),
  );
  const result = projectLorcanaTable(board, actor, (id) => getAllCardsByIdSync()[id]);
  for (const seat of result.table.seats) {
    const player = participants.find((player) => player.id === seat.id);
    if (player) seat.label = player.displayName;
  }
  return { board, result };
}
