import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { isMarkedCard, type MarkInspection } from "./marked-cards.ts";
import type { StandardEvent } from "./standard-event.ts";
import type { DeckList, GameState, PlayerId } from "./types.ts";

type Presentation =
  | { kind: "official"; printedLanguage?: string }
  | { kind: "proxy"; issuance: string }
  | {
      kind: "alter";
      alteredOrObscured?: readonly ("name" | "might" | "mightBonus" | "cost")[];
      unrecognizableArt?: boolean;
      substantialAdvice?: boolean;
      offensiveMaterial?: boolean;
      outsideRiotIP?: boolean;
    };

interface SleeveConfiguration {
  /** Each layer's physical design, from innermost to outermost. */
  layers: readonly string[];
  orientation: "upright" | "inverted";
}

/** Physical observations before the Chosen Champion enters hand or Main Deck (422.2.b). */
export interface ChampionSleeveEntry {
  destination: "hand" | "deck";
  mainDeck: SleeveConfiguration | null;
  champion: SleeveConfiguration | null;
}

function identicalConfiguration(a: SleeveConfiguration, b: SleeveConfiguration): boolean {
  return (
    a.orientation === b.orientation &&
    a.layers.length === b.layers.length &&
    a.layers.every((layer, i) => layer === b.layers[i])
  );
}

export function championSleeveMatches(entry: ChampionSleeveEntry): boolean {
  if (entry.destination !== "hand" && entry.destination !== "deck") return false;
  const { mainDeck, champion } = entry;
  if (mainDeck === null || champion === null) return mainDeck === null && champion === null;
  for (const sleeve of [mainDeck, champion])
    if (
      !sleeve ||
      !["upright", "inverted"].includes(sleeve.orientation) ||
      !Array.isArray(sleeve.layers) ||
      !sleeve.layers.length ||
      !sleeve.layers.every((layer) => typeof layer === "string" && layer.trim())
    )
      return false;
  return identicalConfiguration(mainDeck, champion);
}

export interface PhysicalCardInspection {
  entrant: string;
  section: keyof DeckList;
  slot: number;
  presentation: Presentation;
  /** Omitted when the sleeve was not inspected; null means the card is unsleeved. */
  sleeve?: {
    configuration?: SleeveConfiguration;
    opaqueBack: boolean;
    highlyReflectiveBack?: boolean;
    holographicPattern?: boolean;
  } | null;
  markInspection?: MarkInspection;
  rejectedByHeadJudge?: boolean;
  /** An earlier broadcast inspection instructed this slot's alter to be replaced. */
  officialUnalteredRequired?: boolean;
}

export interface PairingCardInspection {
  /** Low-OPL head judge decision under 422.6. */
  sleevesRequired?: boolean;
  /** The judge's decision for this particular broadcast pairing. */
  broadcast?: { disallowAlters?: boolean; disallowOutsideRiotIP?: boolean };
  cards: readonly PhysicalCardInspection[];
}

export interface PhysicalBoardObservation {
  instance: string;
  /** Signed degrees from facing the controller; null if orientation cannot be distinguished. */
  rotation: number | null;
  /** The host identifiable from the placement of the card or its indicator. */
  attachedTo?: string | null;
  /** Number of buffs unambiguously indicated; null means the marker is ambiguous. */
  buffsShown?: number | null;
  tokenRepresentation?: { cardObject: boolean; clearTo: readonly PlayerId[] };
}

type TableSide = "left" | "right";

/** Depth is measured away from this player. An empty row has no depth. */
export interface PhysicalZoneLayout {
  player: PlayerId;
  farthestRuneDepth: number | null;
  nearestNonruneDepth: number | null;
  mainDeckSide: TableSide;
  trashSide: TableSide;
  mainDeckBesideTrash: boolean;
  runeDeckSide: TableSide;
  legendSide: TableSide;
  championSide: TableSide;
  legendBetweenNonrunesAndChampion: boolean;
}

export function zoneLayoutIssue(layout: PhysicalZoneLayout): string | undefined {
  if (
    ![
      layout.mainDeckSide,
      layout.trashSide,
      layout.runeDeckSide,
      layout.legendSide,
      layout.championSide,
    ].every((side) => side === "left" || side === "right")
  )
    return "Identify the left or right side of each zone";
  const { farthestRuneDepth, nearestNonruneDepth } = layout;
  if (![farthestRuneDepth, nearestNonruneDepth].every((n) => n === null || Number.isFinite(n)))
    return "Identify the depths of the occupied rows";
  if (
    farthestRuneDepth !== null &&
    nearestNonruneDepth !== null &&
    farthestRuneDepth >= nearestNonruneDepth
  )
    return "Place runes closer to their controller than nonrunes";
  if (layout.mainDeckSide !== layout.trashSide || !layout.mainDeckBesideTrash)
    return "Place the Main Deck and trash together on one side";
  if (layout.legendSide !== layout.championSide || !layout.legendBetweenNonrunesAndChampion)
    return "Place the legend between nonrunes and the Chosen Champion on the champion's side";
}

/** Tournament 508.7–508.10. Compare the reported table with live game objects. */
export function boardLayoutIssue(
  game: GameState,
  observations: readonly PhysicalBoardObservation[],
): string | undefined {
  const rotations = new Map<PlayerId, number>();
  const inspected = new Set<string>();
  for (const observation of observations) {
    const card = game.cards[observation.instance];
    if (!card || card.zone !== "board" || inspected.has(card.id))
      return "Identify each inspected board object once";
    inspected.add(card.id);
    if ((card.attachedTo?.id ?? null) !== (observation.attachedTo ?? null))
      return "Make the attachment's host clearly identifiable";
    if (observation.buffsShown === null || (observation.buffsShown ?? 0) !== card.buff)
      return "Represent the unit's buffs unambiguously";
    if (getGameplayCard(card.cardId).token) {
      const token = observation.tokenRepresentation;
      if (
        token?.cardObject !== true ||
        !Array.isArray(token.clearTo) ||
        !token.clearTo.includes("p1") ||
        !token.clearTo.includes("p2")
      )
        return "Use a token card object understandable and discernible to both players";
    }
    const angle = observation.rotation;
    if (angle === null || (card.ready ? angle !== 0 : angle !== 90 && angle !== -90))
      return "Show the object's current ready or exhausted state";
    if (!card.ready) {
      const previous = rotations.get(card.controller);
      if (previous !== undefined && angle !== previous)
        return "Rotate exhausted objects consistently";
      rotations.set(card.controller, angle);
    }
  }
}

export type ProxyReason =
  | { kind: "unusable" }
  | {
      kind: "decklistCorrection" | "presentationCorrection" | "markedCardReplacement";
      replacementUnavailableInTime: true;
    };

export interface OfficialProxy {
  id: string;
  entrant: string;
  cardId: string;
  reason: ProxyReason;
}

/** Trusted official action. One authorization represents one physical proxy in this event. */
export function issueTournamentProxy(
  event: StandardEvent,
  official: "headJudge" | "judge",
  proxy: OfficialProxy,
): StandardEvent {
  if (official !== "headJudge") throw Error("Only the head judge may issue a proxy");
  if (!event.entrants.some((entry) => entry.id === proxy.entrant)) throw Error("Unknown entrant");
  getGameplayCard(proxy.cardId);
  if (!proxy.id.trim() || event.officialProxies?.some((issued) => issued.id === proxy.id))
    throw Error("Provide a new physical proxy identifier");
  if (
    proxy.reason.kind !== "unusable" &&
    (!["decklistCorrection", "presentationCorrection", "markedCardReplacement"].includes(
      proxy.reason.kind,
    ) ||
      proxy.reason.replacementUnavailableInTime !== true)
  )
    throw Error("Establish that a timely replacement is unavailable");
  return { ...event, officialProxies: [...(event.officialProxies ?? []), structuredClone(proxy)] };
}

/** Compare only the sleeves the judge inspected, within one entrant's deck. */
function checkDeckSleeves(cards: readonly PhysicalCardInspection[]): void {
  const observed = new Map<string, { sleeved: boolean; configuration?: SleeveConfiguration }>();
  for (const { entrant, section, sleeve } of cards) {
    if (sleeve === undefined || (section !== "main" && section !== "runes")) continue;
    const key = JSON.stringify([entrant, section]);
    const previous = observed.get(key);
    const current = sleeve?.configuration;
    if (current && (!current.layers.length || current.layers.some((layer) => !layer.trim())))
      throw Error("Identify the inspected sleeve layers");
    if (previous && previous.sleeved !== (sleeve !== null))
      throw Error("Sleeve every card in the same deck consistently");
    const reference = previous?.configuration;
    if (reference && current && !identicalConfiguration(reference, current))
      throw Error("Match sleeve designs, layers and orientation within the deck");
    observed.set(key, { sleeved: sleeve !== null, configuration: current ?? reference });
  }
}

/** Judge observations refer to individual physical slots; game actions keep the registered identity. */
export function checkPairingPhysicalCards(
  event: StandardEvent,
  seats: readonly [string, string],
  inspection: PairingCardInspection,
): void {
  const slots = new Set<string>(),
    proxies = new Set<string>();
  for (const card of inspection.cards) {
    if (!seats.includes(card.entrant)) throw Error("Inspect a player in this pairing");
    const deck = event.entrants.find((e) => e.id === card.entrant)?.deck;
    const section = deck?.[card.section];
    const id =
      typeof section === "string" ? (card.slot === 0 ? section : undefined) : section?.[card.slot];
    if (!Number.isSafeInteger(card.slot) || !id) throw Error("Identify a registered deck slot");
    const key = JSON.stringify([card.entrant, card.section, card.slot]);
    if (slots.has(key)) throw Error("Duplicate card inspection");
    slots.add(key);
    if (card.rejectedByHeadJudge) throw Error("The head judge rejected this physical card");
    if (card.markInspection && isMarkedCard(card.markInspection))
      throw Error("Present an unmarked card or sleeve");
    const highOpl = event.level === "competitive" || event.level === "professional";
    const requiredSection = ["main", "champion", "runes", "battlefields"].includes(card.section);
    if (card.sleeve === null && requiredSection && (highOpl || inspection.sleevesRequired))
      throw Error("Present this card in a sleeve");
    if (card.sleeve && !card.sleeve.opaqueBack) throw Error("Present an opaque-backed sleeve");
    if (highOpl && (card.sleeve?.highlyReflectiveBack || card.sleeve?.holographicPattern))
      throw Error("Replace the reflective or holographic sleeve at high OPL");
    const physical = card.presentation;
    if (physical.kind === "official") continue;
    if (inspection.broadcast && card.officialUnalteredRequired)
      throw Error("Present the official unaltered card before broadcast gameplay");
    if (physical.kind === "proxy") {
      const issued = event.officialProxies?.find((p) => p.id === physical.issuance);
      if (
        !issued ||
        issued.entrant !== card.entrant ||
        proxies.has(issued.id) ||
        getGameplayCard(issued.cardId).name !== getGameplayCard(id).name
      )
        throw Error("Present a distinct official proxy for this card and entrant");
      proxies.add(issued.id);
      continue;
    }
    if (physical.kind !== "alter") throw Error("Identify the physical card");
    if (
      physical.alteredOrObscured?.length ||
      physical.unrecognizableArt ||
      physical.substantialAdvice ||
      physical.offensiveMaterial
    )
      throw Error("Present a competition-legal replacement for this alter");
    if (
      inspection.broadcast?.disallowAlters ||
      (inspection.broadcast?.disallowOutsideRiotIP && physical.outsideRiotIP)
    )
      throw Error("Present the official unaltered card before broadcast gameplay");
  }
  checkDeckSleeves(inspection.cards);
}
