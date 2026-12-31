import type { CardColor, CardType } from "@tcg/cyberpunk-types";
import type { FilteredCardView, FilteredMatchView, FilteredPlayerView } from "../../view/filter.ts";

/**
 * Observation encoding for the OpenSpiel bridge.
 *
 * The tensor is a compact fixed-size vector of public state aggregates plus
 * the viewer's own private hand, encoded entirely from the viewer's
 * `FilteredMatchView` — opponent hand identities, deck orders, and face-down
 * contents never enter the encoder, so information hygiene is structural.
 *
 * v1 favors simplicity over richness: seat-relative aggregates, a hand
 * histogram, and a one-hot block describing the viewer's own prompt. The
 * layout is versioned so later encoders can add per-card slots without
 * silently changing trained models.
 */

const PHASES = ["setup", "start", "main", "end"] as const;
const PROMPT_STATUS = ["idle", "action", "choice", "waiting"] as const;
const CHOICE_TYPES = [
  "scry",
  "revealDestination",
  "chooseTarget",
  "chooseEffect",
  "chooseTrigger",
  "chooseGigsToSteal",
  "preventGigSteal",
  "chooseCardToPlay",
  "chooseCardToMove",
  "chooseCardType",
  "gainGig",
  "redirectDefeat",
  "chooseSacrificialGear",
  "chooseFirstPlayer",
] as const;
const COLORS = ["blue", "green", "red", "yellow"] as const;
const CARD_TYPES = ["unit", "gear", "program"] as const;

const COST_BINS = 8;
const GLOBAL_FEATURES = PHASES.length + 7;
export const SEAT_FEATURES = 17;
const HAND_FEATURES = COST_BINS + COLORS.length + CARD_TYPES.length;
/* status one-hot + choice-present flag + choice-type one-hot + moves count +
 * play candidates count + actor-is-viewer flag. */
const PROMPT_FEATURES = PROMPT_STATUS.length + 1 + CHOICE_TYPES.length + 3;

/* v2 appended blocks: per-card field slots, gig-dice values, fixer details
 * and match-state extras. Field slots carry might/ready(spent)/damage/type —
 * the per-card information v1's aggregates erased. */
const FIELD_SLOTS = 6;
const GIG_SLOTS = 7;
const FIELD_SLOT_FEATURES = 10; // power, spent, damage, face-down, 3x type, attacked, stole-gigs, gear count
const GIG_SLOT_FEATURES = 3; // die value, face-down, occupied
const SEAT_EXTRA_FEATURES = 5; // fixer face-down, fixer spent, gig power sum, gig mean power, gig face-down
const GLOBAL_EXTRA_FEATURES = 6; // played-type histogram x3, two empty-fixer flags, own combat priority hold

export const OBSERVATION_SIZE =
  GLOBAL_FEATURES +
  2 * SEAT_FEATURES +
  HAND_FEATURES +
  PROMPT_FEATURES +
  2 * SEAT_EXTRA_FEATURES +
  2 * FIELD_SLOTS * FIELD_SLOT_FEATURES +
  2 * GIG_SLOTS * GIG_SLOT_FEATURES +
  GLOBAL_EXTRA_FEATURES;
export const OBSERVATION_SHAPE = [OBSERVATION_SIZE];

/** Named ranges of the observation vector; exported for debugging and docs. */
export const OBSERVATION_LAYOUT = {
  global: { offset: 0, size: GLOBAL_FEATURES },
  /** First seat block is the viewer, second the rival. */
  seats: {
    offset: GLOBAL_FEATURES,
    size: 2 * SEAT_FEATURES,
  },
  hand: {
    offset: GLOBAL_FEATURES + 2 * SEAT_FEATURES,
    size: HAND_FEATURES,
  },
  prompt: {
    offset: GLOBAL_FEATURES + 2 * SEAT_FEATURES + HAND_FEATURES,
    size: PROMPT_FEATURES,
  },
  seatExtras: {
    offset: GLOBAL_FEATURES + 2 * SEAT_FEATURES + HAND_FEATURES + PROMPT_FEATURES,
    size: 2 * SEAT_EXTRA_FEATURES,
  },
  fieldSlots: {
    offset:
      GLOBAL_FEATURES +
      2 * SEAT_FEATURES +
      HAND_FEATURES +
      PROMPT_FEATURES +
      2 * SEAT_EXTRA_FEATURES,
    size: 2 * FIELD_SLOTS * FIELD_SLOT_FEATURES,
  },
  gigSlots: {
    offset:
      GLOBAL_FEATURES +
      2 * SEAT_FEATURES +
      HAND_FEATURES +
      PROMPT_FEATURES +
      2 * SEAT_EXTRA_FEATURES +
      2 * FIELD_SLOTS * FIELD_SLOT_FEATURES,
    size: 2 * GIG_SLOTS * GIG_SLOT_FEATURES,
  },
  globalExtras: {
    offset:
      GLOBAL_FEATURES +
      2 * SEAT_FEATURES +
      HAND_FEATURES +
      PROMPT_FEATURES +
      2 * SEAT_EXTRA_FEATURES +
      2 * FIELD_SLOTS * FIELD_SLOT_FEATURES +
      2 * GIG_SLOTS * GIG_SLOT_FEATURES,
    size: GLOBAL_EXTRA_FEATURES,
  },
} as const;

/** The original 82-feature prefix includes phase and prompt state. */
export const LEGACY_OBSERVATION_PREFIX_SIZE = OBSERVATION_LAYOUT.seatExtras.offset;

/** Ordinary main-phase decisions, including a rival's combat response.
 * Setup decisions and pending effect/gig choices keep their own distribution.
 * Active-player equality is deliberately not a condition: priority can belong
 * to the rival during the main phase. */
export function isOrdinaryActionObservation(tensor: ArrayLike<number>): boolean {
  return (
    tensor.length >= LEGACY_OBSERVATION_PREFIX_SIZE &&
    tensor[1 + PHASES.indexOf("main")]! > 0.5 &&
    tensor[OBSERVATION_LAYOUT.prompt.offset + PROMPT_STATUS.indexOf("action")]! > 0.5 &&
    tensor[OBSERVATION_LAYOUT.prompt.offset + PROMPT_STATUS.length]! < 0.5
  );
}

const zoneCards = (player: FilteredPlayerView, zone: string): FilteredCardView[] => {
  const value = player.zones[zone];
  return Array.isArray(value) ? value : [];
};

const zoneCount = (player: FilteredPlayerView, zone: string): number => {
  const value = player.zones[zone];
  return Array.isArray(value) ? value.length : typeof value === "number" ? value : 0;
};

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const zeroFeatures = (length: number): number[] => Array.from({ length }, () => 0);

const seatFeatures = (player: FilteredPlayerView | undefined): number[] => {
  if (!player) return zeroFeatures(SEAT_FEATURES);
  const field = zoneCards(player, "field");
  return [
    clamp01(player.streetCred / 30),
    clamp01(player.availableEddies / 6),
    clamp01(player.eddies / 10),
    clamp01(player.gigCount / 7),
    clamp01(player.fixerCount / 6),
    clamp01(field.length / 6),
    clamp01(field.reduce((sum, card) => sum + card.effectivePower, 0) / 50),
    clamp01(field.filter((card) => card.spent).length / 6),
    clamp01(zoneCount(player, "legendArea") / 3),
    clamp01(zoneCount(player, "hand") / 10),
    clamp01(zoneCount(player, "deck") / 40),
    clamp01(zoneCount(player, "trash") / 50),
    clamp01(zoneCount(player, "removedFromGame") / 10),
    clamp01(zoneCount(player, "eddieArea") / 12),
    player.soldThisTurn ? 1 : 0,
    player.calledLegendThisTurn ? 1 : 0,
    player.calledLegendThisRivalTurn ? 1 : 0,
  ];
};

const handFeatures = (view: FilteredMatchView, viewer: string): number[] => {
  const own = view.players[viewer];
  const hand = own ? zoneCards(own, "hand") : [];
  const tensor = zeroFeatures(HAND_FEATURES);
  for (const card of hand) {
    const cost = card.effectiveCost ?? card.cost ?? 0;
    tensor[Math.min(Math.max(cost, 0), COST_BINS - 1)] += 1;
    const colorIndex = COLORS.indexOf((card.color ?? "") as (typeof COLORS)[number]);
    if (colorIndex >= 0) tensor[COST_BINS + colorIndex] += 1;
    const typeIndex = CARD_TYPES.indexOf((card.type ?? "") as (typeof CARD_TYPES)[number]);
    if (typeIndex >= 0) tensor[COST_BINS + COLORS.length + typeIndex] += 1;
  }
  // Normalize raw counts so magnitudes stay comparable across features.
  for (let index = 0; index < COST_BINS; index++) tensor[index] = clamp01(tensor[index] / 6);
  for (let index = COST_BINS; index < HAND_FEATURES; index++)
    tensor[index] = clamp01(tensor[index] / 10);
  return tensor;
};

const promptFeatures = (view: FilteredMatchView, viewer: string): number[] => {
  const tensor = zeroFeatures(PROMPT_FEATURES);
  const prompt = view.prompt;
  if (!prompt) return tensor;
  const statusIndex = PROMPT_STATUS.indexOf(prompt.status as (typeof PROMPT_STATUS)[number]);
  if (statusIndex >= 0) tensor[statusIndex] = 1;
  let index = PROMPT_STATUS.length;
  if (prompt.choice) {
    tensor[index] = 1;
    const typeIndex = CHOICE_TYPES.indexOf(prompt.choice.type as (typeof CHOICE_TYPES)[number]);
    if (typeIndex >= 0) tensor[index + 1 + typeIndex] = 1;
  }
  index += 1 + CHOICE_TYPES.length;
  tensor[index] = clamp01(prompt.availableMoves.length / 24);
  const playMove = prompt.availableMoves.find((move) => move.moveId === "playCard");
  const playCandidates =
    playMove && playMove.inputSpec.type === "playCard" ? playMove.inputSpec.candidates.length : 0;
  tensor[index + 1] = clamp01(playCandidates / 10);
  tensor[index + 2] = view.activePlayerId === viewer ? 1 : 0;
  return tensor;
};

const seatExtraFeatures = (player: FilteredPlayerView | undefined): number[] => {
  if (!player) return zeroFeatures(SEAT_EXTRA_FEATURES);
  const fixers = zoneCards(player, "fixerArea");
  const gigs = zoneCards(player, "gigArea");
  const gigPowers = gigs.map((gig) => gig.effectivePower);
  const gigSum = gigPowers.reduce((sum, value) => sum + value, 0);
  return [
    clamp01(fixers.filter((fixer) => fixer.faceDown).length / 6),
    clamp01(fixers.filter((fixer) => fixer.spent).length / 6),
    clamp01(gigSum / 30),
    clamp01((gigPowers.length ? gigSum / gigPowers.length : 0) / 6),
    clamp01(gigs.filter((gig) => gig.faceDown).length / 7),
  ];
};

const fieldSlotFeatures = (player: FilteredPlayerView | undefined, slot: number): number[] => {
  const tensor = zeroFeatures(FIELD_SLOT_FEATURES);
  const card = player ? zoneCards(player, "field")[slot] : undefined;
  if (!card) return tensor;
  tensor[0] = clamp01(card.effectivePower / 8);
  tensor[1] = card.spent ? 1 : 0;
  tensor[2] = clamp01(card.damage / 5);
  tensor[3] = card.faceDown ? 1 : 0;
  const typeIndex = CARD_TYPES.indexOf((card.type ?? "") as (typeof CARD_TYPES)[number]);
  if (typeIndex >= 0) tensor[4 + typeIndex] = 1;
  tensor[7] = card.hasAttackedThisTurn ? 1 : 0;
  tensor[8] = card.hasStolenGigThisTurn ? 1 : 0;
  tensor[9] = clamp01(card.attachedGearIds.length / 3);
  return tensor;
};

const gigSlotFeatures = (player: FilteredPlayerView | undefined, slot: number): number[] => {
  const tensor = zeroFeatures(GIG_SLOT_FEATURES);
  const gig = player ? zoneCards(player, "gigArea")[slot] : undefined;
  if (!gig) return tensor;
  // gigArea entries are the gig dice; effectivePower is the current die value.
  tensor[0] = clamp01(gig.effectivePower / 6);
  tensor[1] = gig.faceDown ? 1 : 0;
  tensor[2] = 1;
  return tensor;
};

const globalExtraFeatures = (view: FilteredMatchView, viewer: string): number[] => {
  const played = view.playedCardTypesThisTurn ?? {};
  const tensor: number[] = [];
  for (const type of CARD_TYPES) {
    tensor.push(clamp01((played[type]?.length ?? 0) / 6));
  }
  tensor.push(view.previousTurnBeganWithEmptyFixer ? 1 : 0);
  tensor.push(view.turnBeganWithEmptyFixer ? 1 : 0);
  const own = view.players[viewer];
  tensor.push(own?.combatPriority === "hold" ? 1 : 0);
  return tensor;
};

/** Encode the viewer's filtered view into the fixed-size observation tensor. */
export function encodeObservation(view: FilteredMatchView, viewer: string): number[] {
  const tensor = zeroFeatures(OBSERVATION_SIZE);
  let index = 0;
  const push = (...values: number[]) => {
    for (const value of values) tensor[index++] = value;
  };

  const phaseOneHot = zeroFeatures(PHASES.length);
  const phaseIndex = PHASES.indexOf(view.gamePhase as (typeof PHASES)[number]);
  if (phaseIndex >= 0) phaseOneHot[phaseIndex] = 1;
  push(
    clamp01(view.turnNumber / 40),
    ...phaseOneHot,
    view.overtimeActive ? 1 : 0,
    view.attackState ? 1 : 0,
    view.activePlayerId === viewer ? 1 : 0,
    view.gameEnded ? 1 : 0,
    view.gameEnded && view.winnerId === viewer ? 1 : 0,
    view.gameEnded && view.winnerId && view.winnerId !== viewer ? 1 : 0,
  );

  // The bridge's seats are literally p1/p2; real engine seats need the rival
  // derived from the view so rival features do not silently zero out.
  const rivalId =
    Object.keys(view.players).find((id) => id !== viewer) ?? (viewer === "p1" ? "p2" : "p1");
  push(...seatFeatures(view.players[viewer]));
  push(...seatFeatures(view.players[rivalId]));
  push(...handFeatures(view, viewer));
  push(...promptFeatures(view, viewer));
  // v2 appended blocks (see OBSERVATION_LAYOUT): per-card field slots, gig
  // dice, fixer details, match-state extras.
  for (const player of [view.players[viewer], view.players[rivalId]]) {
    push(...seatExtraFeatures(player));
  }
  for (const player of [view.players[viewer], view.players[rivalId]]) {
    for (let slot = 0; slot < FIELD_SLOTS; slot++) push(...fieldSlotFeatures(player, slot));
  }
  for (const player of [view.players[viewer], view.players[rivalId]]) {
    for (let slot = 0; slot < GIG_SLOTS; slot++) push(...gigSlotFeatures(player, slot));
  }
  push(...globalExtraFeatures(view, viewer));
  return tensor;
}

const describeCard = (card: FilteredCardView): string => {
  if (card.cardName === null) return "face-down card";
  const power = card.type === "unit" ? ` ${card.effectivePower}pw` : "";
  return `${card.cardName} (${card.type} ${card.effectiveCost ?? card.cost ?? "?"}e${power})`;
};

const fieldText = (player: FilteredPlayerView): string =>
  zoneCards(player, "field")
    .map(
      (card) =>
        `${card.cardName ?? "hidden"}@${card.effectivePower}${card.spent ? " spent" : ""}${
          card.damage ? ` dmg${card.damage}` : ""
        }`,
    )
    .join(" ") || "-";

/** Compact deterministic text observation; safe to log — public info + own hand. */
export function encodeObservationString(view: FilteredMatchView, viewer: string): string {
  // The bridge's seats are literally p1/p2; real engine seats need the rival
  // derived from the view so rival features do not silently zero out.
  const rivalId =
    Object.keys(view.players).find((id) => id !== viewer) ?? (viewer === "p1" ? "p2" : "p1");
  const me = view.players[viewer];
  const rival = view.players[rivalId];
  const handCount = (player: FilteredPlayerView | undefined): number =>
    player ? zoneCount(player, "hand") : 0;
  const deckCount = (player: FilteredPlayerView | undefined): number =>
    player ? zoneCount(player, "deck") : 0;
  const lines: string[] = [];
  lines.push(
    `turn=${view.turnNumber} phase=${view.gamePhase} active=${view.activePlayerId} ` +
      `cred=${me?.streetCred ?? 0}:${rival?.streetCred ?? 0} gigs=${me?.gigCount ?? 0}:${rival?.gigCount ?? 0} ` +
      `eddies=${me?.availableEddies ?? 0}:${rival?.availableEddies ?? 0} ` +
      `hands=${handCount(me)}:${handCount(rival)} decks=${deckCount(me)}:${deckCount(rival)}` +
      `${view.overtimeActive ? " OVERTIME" : ""}`,
  );
  lines.push(`field(${viewer}): ${me ? fieldText(me) : "-"}`);
  lines.push(`field(${rivalId}): ${rival ? fieldText(rival) : "-"}`);
  const hand = me ? zoneCards(me, "hand") : [];
  lines.push(`hand(${viewer}): ${hand.map(describeCard).join(", ") || "-"}`);
  const prompt = view.prompt;
  if (prompt.choice) {
    lines.push(`choice: ${prompt.choice.type} (mine)`);
  } else if (prompt.availableMoves.length) {
    lines.push(`moves: ${prompt.availableMoves.map((move) => move.moveId).join(", ")}`);
  } else {
    lines.push(`status: ${prompt.status}`);
  }
  if (view.attackState) lines.push("attack: active");
  lines.push(`winner: ${view.winnerId ?? "-"}`);
  return lines.join("\n");
}

/** Exported for tests: the closed vocabularies behind the one-hot blocks. */
export const OBSERVATION_VOCAB = { PHASES, PROMPT_STATUS, CHOICE_TYPES, COLORS, CARD_TYPES };
export type ObsCardColor = CardColor;
export type ObsCardType = CardType;
