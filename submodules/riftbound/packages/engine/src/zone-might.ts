import { might, other, units } from "./queries.ts";
import type { GameState, Location, PlayerId } from "./types.ts";

export interface ZoneMightPreview {
  player: PlayerId;
  location: Location;
  current: number;
  units: number;
  destinations: { location: Location; attack: number; defense: number }[];
}

/** Public board units only. These are standing-effect estimates, not move legality
 * or trigger resolution. The same `might` query supplies actual combat Might.
 * All units in the source group move together; destination allies affect auras
 * and alone conditions but are not added to the source group's total. */
export function zoneMightPreviews(state: GameState): ZoneMightPreview[] {
  const result: ZoneMightPreview[] = [];
  for (const player of ["p1", "p2"] as const) {
    for (const location of [`${player}:base` as const, ...state.battlefields.map((f) => f.id)]) {
      const group = units(state, player, location).filter((card) => !card.attachedTo);
      if (!group.length) continue;
      const ids = new Set(group.map((card) => card.id));
      const destinations = location.endsWith(":base")
        ? state.battlefields.map((field) => field.id)
        : [location];
      result.push({
        player,
        location,
        units: group.length,
        current: group.reduce((sum, card) => sum + might(state, card), 0),
        destinations: destinations.map((destination) => {
          const estimate = (attacking: boolean) => {
            const preview = structuredClone(state);
            for (const card of Object.values(preview.cards)) {
              if (ids.has(card.id) || (card.attachedTo && ids.has(card.attachedTo.id))) {
                card.location = destination;
              }
            }
            preview.showdown = {
              location: destination,
              attacker: attacking ? player : other(player),
              defender: attacking ? other(player) : player,
              focus: player,
              passes: 0,
              combat: true,
              assignments: {},
            };
            return group.reduce((sum, card) => sum + might(preview, preview.cards[card.id]!), 0);
          };
          return { location: destination, attack: estimate(true), defense: estimate(false) };
        }),
      });
    }
  }
  return result;
}
