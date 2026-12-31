import type { FilteredMatchView, MatchState } from "./core/runtime/types";
import type { MatchStaticResources } from "./core/runtime/static-resources";
import { projectLorcanaBoardView } from "./runtime-game/project-board";

/** Supply only the empty server-only fields required by the native board reader. */
export function restoreFilteredLorcanaState({ G, ctx }: FilteredMatchView): MatchState {
  return {
    G,
    ctx: {
      ...ctx,
      // Views carry no seed. A reader projects or validates and never draws.
      random: { seed: "", state: null, draws: ctx.random.draws },
      zones: {
        ...ctx.zones,
        private: ctx.zones.private ?? { zoneCards: {}, cardIndex: {}, cardMeta: {} },
      },
    },
  };
}

export function projectFilteredLorcanaBoard(
  view: FilteredMatchView,
  playerId: string | null,
  resources: MatchStaticResources,
) {
  return projectLorcanaBoardView(
    restoreFilteredLorcanaState(view),
    playerId === null ? { role: "spectator" } : { role: "player", playerID: playerId },
    resources,
  );
}
