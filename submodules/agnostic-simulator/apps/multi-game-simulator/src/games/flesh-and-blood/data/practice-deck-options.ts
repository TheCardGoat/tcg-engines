/** Current and historical tournament lists for local practice. */
import { fleshAndBloodDeckCardLibrary } from "@tcg/flesh-and-blood-cards/deck-library";
import { reviewFabPracticeDecks, type FabDeckFormat } from "@tcg/flesh-and-blood-engine/simulator";

/** Player-facing format bucket for the practice deck picker. */
export type FabPracticeDeckFormatGroup =
  | "classic-constructed"
  | "blitz"
  | "living-legend"
  | "silver-age";

export interface FabPracticeDeckOption {
  readonly id: string;
  readonly label: string;
  readonly historical: boolean;
  readonly description: string;
  readonly formatGroup: FabPracticeDeckFormatGroup;
  readonly source: "tournament-text";
}

export const FAB_PRACTICE_DECK_FORMAT_GROUP_LABEL: Record<FabPracticeDeckFormatGroup, string> = {
  "classic-constructed": "Classic Constructed",
  blitz: "Blitz",
  "living-legend": "Living Legend",
  "silver-age": "Silver Age",
};

/** Ordered groups shown in the practice selects (skip empty). */
export const FAB_PRACTICE_DECK_FORMAT_GROUP_ORDER: readonly FabPracticeDeckFormatGroup[] = [
  "classic-constructed",
  "blitz",
  "living-legend",
  "silver-age",
];

function formatGroupForTextFormat(format: FabDeckFormat): FabPracticeDeckFormatGroup {
  switch (format) {
    case "classic-constructed":
      return "classic-constructed";
    case "silver-age":
      return "silver-age";
    default: {
      const _exhaustive: never = format;
      return _exhaustive;
    }
  }
}

export const FAB_PRACTICE_DECK_OPTIONS: readonly FabPracticeDeckOption[] = reviewFabPracticeDecks(
  fleshAndBloodDeckCardLibrary,
)
  .filter(({ valid, historical }) => valid || historical)
  .map(({ deck, label, historical, issues }) => ({
    id: deck.id,
    label,
    historical,
    description: historical
      ? [...new Set(issues.map(({ message }) => message))].join(" ")
      : deck.description,
    formatGroup: formatGroupForTextFormat(deck.format),
    source: "tournament-text",
  }));

export function getFabPracticeDeckOption(deckId: string): FabPracticeDeckOption | undefined {
  return FAB_PRACTICE_DECK_OPTIONS.find((deck) => deck.id === deckId);
}

export function getFabPracticeDeckOptionsByFormatGroup(
  group: FabPracticeDeckFormatGroup,
): readonly FabPracticeDeckOption[] {
  return FAB_PRACTICE_DECK_OPTIONS.filter((deck) => deck.formatGroup === group);
}

/** Non-empty format groups in display order for `<optgroup>` rendering. */
export function listFabPracticeDeckOptionGroups(): readonly {
  readonly group: FabPracticeDeckFormatGroup;
  readonly label: string;
  readonly options: readonly FabPracticeDeckOption[];
}[] {
  return FAB_PRACTICE_DECK_FORMAT_GROUP_ORDER.flatMap((group) => {
    const options = getFabPracticeDeckOptionsByFormatGroup(group);
    if (options.length === 0) return [];
    return [
      {
        group,
        label: FAB_PRACTICE_DECK_FORMAT_GROUP_LABEL[group],
        options,
      },
    ];
  });
}

/**
 * Pick a random Classic Constructed tournament deck id for practice open.
 * Keep historical event lists available only by explicit selection.
 * Optional `excludeIds` avoids mirroring the other seat when enough CC lists exist.
 */
export function pickRandomClassicConstructedDeckId(
  random: () => number = Math.random,
  excludeIds: readonly string[] = [],
): string {
  const all = getFabPracticeDeckOptionsByFormatGroup("classic-constructed").filter(
    (deck) => !deck.historical,
  );
  if (all.length === 0) throw new Error("No current Classic Constructed practice decks.");

  const available = all.filter((option) => !excludeIds.includes(option.id));
  const pool = available.length > 0 ? available : all;
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index]!.id;
}

/** Random player + bot Classic Constructed seats (prefer distinct when possible). */
export function pickRandomClassicConstructedMatchup(random: () => number = Math.random): {
  readonly playerDeckId: string;
  readonly botDeckId: string;
} {
  const playerDeckId = pickRandomClassicConstructedDeckId(random);
  const botDeckId = pickRandomClassicConstructedDeckId(random, [playerDeckId]);
  return { playerDeckId, botDeckId };
}
