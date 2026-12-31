import {
  bonnard,
  conquest,
  cyberHunter,
  detroit,
  flare,
  getCard,
  gur,
  kilimanjaro,
  kilimanjaroVersatile,
  kheprius,
  krung,
  lagoon,
  machina,
  magnateObs,
  mob,
  overseer,
  pestilence,
  plasmax,
  riggins,
  shadowbladeHA,
  sidearm,
  sonoro,
  torque,
  valenHeal,
  vest,
  vindictive,
  warClub,
  warcry,
  warSecond,
  webberBrave,
  zhaoLi,
} from "@tcg/alpha-clash-cards";
import type { AcCardDefinition } from "@tcg/alpha-clash-types";

/**
 * Official cards the specification suite plays, as definition objects.
 * Contenders stay on the preview set (official Contender health is not ingested).
 */
export const card = {
  riggins,
  krung,
  overseer,
  webberBrave,
  gur,
  kilimanjaro,
  sidearm,
  vest,
  zhaoLi,
  conquest,
  warcry,
  detroit,
  valenHeal,
  bonnard,
  plasmax,
  kheprius,
  cyberHunter,
  mob,
  vindictive,
  flare,
  torque,
  warClub,
  shadowbladeHA,
  machina,
  magnateObs,
  sonoro,
  lagoon,
  kilimanjaroVersatile,
  pestilence,
  warSecond,
} as const satisfies Record<string, AcCardDefinition>;

function copies(definition: AcCardDefinition, count: number): AcCardDefinition[] {
  return Array.from({ length: count }, () => definition);
}

/** Hunters: black/white, exactly 50 (13 names, all <= 4 copies). */
export const HUNTERS_DECK: readonly AcCardDefinition[] = [
  ...copies(card.riggins, 4),
  ...copies(card.krung, 4),
  ...copies(card.overseer, 4),
  ...copies(card.kilimanjaro, 2),
  ...copies(card.webberBrave, 4),
  ...copies(card.warClub, 4),
  ...copies(card.gur, 4),
  ...copies(card.sidearm, 4),
  ...copies(card.vest, 4),
  ...copies(card.zhaoLi, 4),
  ...copies(card.conquest, 4),
  ...copies(card.warcry, 4),
  ...copies(card.detroit, 4),
];

/** Storm: blue/red/green, exactly 50 (14 names, all <= 4 copies). */
export const STORM_DECK: readonly AcCardDefinition[] = [
  ...copies(card.bonnard, 4),
  ...copies(card.plasmax, 4),
  ...copies(card.kheprius, 4),
  ...copies(card.cyberHunter, 4),
  ...copies(card.mob, 4),
  ...copies(card.vindictive, 2),
  ...copies(card.flare, 4),
  ...copies(card.torque, 4),
  ...copies(card.shadowbladeHA, 4),
  ...copies(card.machina, 4),
  ...copies(card.magnateObs, 4),
  ...copies(card.sonoro, 4),
  ...copies(card.lagoon, 4),
];

/**
 * Pad a cast of definitions to an exactly-50 deck using filler copies
 * (never exceeding four copies of any name), or build an arbitrary-size
 * ad-hoc deck when `exact` is false.
 */
export function buildDeck(
  cast: readonly AcCardDefinition[],
  fillers: readonly AcCardDefinition[],
  exact = true,
): AcCardDefinition[] {
  const deck = [...cast];
  const counts = new Map<string, number>();
  for (const definition of deck) {
    counts.set(definition.name, (counts.get(definition.name) ?? 0) + 1);
  }
  for (let index = 0; exact && deck.length < 50; index += 1) {
    const filler = fillers[index % fillers.length];
    if (!filler) throw new Error("buildDeck: empty filler list");
    const name = getCard(filler.id).name;
    const count = counts.get(name) ?? 0;
    if (count >= 4) {
      if (index >= fillers.length * 4) {
        throw new Error(`buildDeck: not enough filler variety to reach 50 (${deck.length} so far)`);
      }
      continue;
    }
    deck.push(filler);
    counts.set(name, count + 1);
  }
  return deck;
}
