import type { GameState, Location, PlayerId } from "../../../packages/engine/src/index.ts";
import {
  board,
  definition,
  might,
  units,
  victoryScore,
} from "../../../packages/engine/src/index.ts";
import { getGameplayCard } from "../../../packages/cards/src/gameplay/index.ts";

/**
 * Observation encoding for the OpenSpiel bridge.
 *
 * The tensor is a compact fixed-size vector of public state aggregates plus
 * the viewer's own private hand. Opponent hand identities, deck orders, and
 * face-down contents are never encoded — those are hidden information and the
 * engine only exposes them through per-viewer projections.
 *
 * v1 favors simplicity over richness: aggregates, one slot per location, an
 * energy-cost histogram for the viewer's hand, and a one-hot block describing
 * the viewer's own active prompt. The layout is versioned so later encoders
 * can add per-card slots without silently changing trained models.
 */

const LOCATION_SLOTS: readonly Location[] = [
  "p1:base",
  "p2:base",
  "battlefield:0",
  "battlefield:1",
];
const PHASES = ["mulligan", "start", "main", "end", "finished"] as const;
const PROMPT_TYPES = [
  "playOrder",
  "damageReplacement",
  "effectPayment",
  "equipPayment",
  "replacementPayment",
  "harmReplacement",
  "deathReplacement",
  "spellChoices",
  "triggerSubject",
  "recycleOrder",
  "payPower",
  "payEnergy",
  "selectCards",
  "inspectReplacement",
  "inspectDeck",
  "targetSubset",
  "finalizePlay",
  "choice",
  "showdown",
  "token",
  "targets",
  "orderTriggers",
  "cards",
  "splitDamage",
  "damage",
] as const;

const LOCATION_FEATURES = 9;
export const PLAYER_FEATURES = 24;
const GLOBAL_FEATURES = 14;
const PROMPT_FEATURES = 1 + PROMPT_TYPES.length + 1;

export const OBSERVATION_SIZE =
  LOCATION_SLOTS.length * LOCATION_FEATURES +
  2 * PLAYER_FEATURES +
  GLOBAL_FEATURES +
  PROMPT_FEATURES;
export const OBSERVATION_SHAPE = [OBSERVATION_SIZE];

/** Named ranges of the observation vector; exported for debugging and docs. */
export const OBSERVATION_LAYOUT = {
  locations: { offset: 0, size: LOCATION_SLOTS.length * LOCATION_FEATURES },
  players: {
    offset: LOCATION_SLOTS.length * LOCATION_FEATURES,
    size: 2 * PLAYER_FEATURES,
  },
  global: {
    offset: LOCATION_SLOTS.length * LOCATION_FEATURES + 2 * PLAYER_FEATURES,
    size: GLOBAL_FEATURES,
  },
  prompt: {
    offset: LOCATION_SLOTS.length * LOCATION_FEATURES + 2 * PLAYER_FEATURES + GLOBAL_FEATURES,
    size: PROMPT_FEATURES,
  },
} as const;

const zeros = (count: number): number[] => Array.from({ length: count }, () => 0);

const costHistogram = (state: GameState, player: PlayerId): number[] => {
  const bins = zeros(8);
  for (const id of state.players[player].hand) {
    const def = definition(state.cards[id]);
    bins[Math.min(def.cost.energy, 7)] += 1;
  }
  return bins;
};

const playerFeatures = (state: GameState, player: PlayerId, viewer: PlayerId): number[] => {
  const p = state.players[player];
  const permanents = board(state, player);
  const army = units(state, player);
  const runes = permanents.filter((card) => definition(card).kind === "rune");
  const own = player === viewer;
  return [
    p.points / 20,
    Math.min(p.energy, 8) / 8,
    p.hand.length / 10,
    p.deck.length / 40,
    p.runeDeck.length / 12,
    p.trash.length / 50,
    army.length / 8,
    army.reduce((sum, card) => sum + might(state, card), 0) / 40,
    army.filter((card) => card.ready).length / 8,
    army.filter((card) => card.stunned).length / 8,
    permanents.filter((card) => definition(card).kind === "gear").length / 4,
    runes.length / 8,
    runes.filter((card) => card.ready).length / 8,
    Math.min(
      Object.values(p.power).reduce((sum, amount) => sum + amount, 0),
      6,
    ) / 6,
    (p.xp ?? 0) / 10,
    Math.min(p.turns, 30) / 30,
    // Private hand identity belongs to its owner only; opponents see nothing.
    ...(own ? costHistogram(state, player) : zeros(8)),
  ];
};

const armyAt = (state: GameState, player: PlayerId, location: Location) =>
  units(state, player).filter((card) => card.location === location);

/** [ctrl p1, ctrl p2, contested, per side: units, might, ready] */
const locationFeatures = (state: GameState, location: Location): number[] => {
  const field = state.battlefields.find((entry) => entry.id === location);
  const controller: PlayerId | undefined = field
    ? (field.controller ?? field.owner)
    : location.startsWith("p1:")
      ? "p1"
      : location.startsWith("p2:")
        ? "p2"
        : undefined;
  const contested = !!field?.contested;
  const features = [controller === "p1" ? 1 : 0, controller === "p2" ? 1 : 0, contested ? 1 : 0];
  for (const player of ["p1", "p2"] as const) {
    const army = armyAt(state, player, location);
    features.push(
      army.length / 8,
      army.reduce((sum, card) => sum + might(state, card), 0) / 40,
      army.filter((card) => card.ready && !card.stunned).length / 8,
    );
  }
  return features;
};

export function encodeObservation(state: GameState, viewer: PlayerId): number[] {
  const tensor = zeros(OBSERVATION_SIZE);
  let index = 0;
  const push = (...values: number[]) => {
    for (const value of values) tensor[index++] = value;
  };

  for (const location of LOCATION_SLOTS) push(...locationFeatures(state, location));
  push(...playerFeatures(state, "p1", viewer));
  push(...playerFeatures(state, "p2", viewer));

  const phaseOneHot = zeros(PHASES.length);
  const phaseIndex = PHASES.indexOf(state.phase as (typeof PHASES)[number]);
  if (phaseIndex >= 0) phaseOneHot[phaseIndex] = 1;
  const winnerOneHot = state.winner ? (state.winner === "p1" ? [1, 0] : [0, 1]) : [0, 0];
  push(
    Math.min(state.turn, 40) / 40,
    ...phaseOneHot,
    Math.min(state.chain.length, 5) / 5,
    state.showdown ? 1 : 0,
    victoryScore(state) / 20,
    state.firstPlayer === "p1" ? 1 : 0,
    state.firstPlayer === "p2" ? 1 : 0,
    state.winner ? 1 : 0,
    ...winnerOneHot,
  );

  const prompt = state.prompt;
  push(prompt && prompt.player === viewer ? 1 : 0);
  if (prompt && prompt.player === viewer) {
    const typeIndex = PROMPT_TYPES.indexOf(prompt.type as (typeof PROMPT_TYPES)[number]);
    const oneHot = zeros(PROMPT_TYPES.length);
    if (typeIndex >= 0) oneHot[typeIndex] = 1;
    push(...oneHot);
    const optionCount =
      "options" in prompt && Array.isArray(prompt.options)
        ? prompt.options.length
        : "cards" in prompt && Array.isArray(prompt.cards)
          ? prompt.cards.length
          : "targets" in prompt && Array.isArray(prompt.targets)
            ? prompt.targets.length
            : 0;
    push(Math.min(optionCount, 8) / 8);
  } else push(...zeros(PROMPT_TYPES.length + 1));

  return tensor;
}

const describeCard = (state: GameState, id: string): string => {
  const card = state.cards[id];
  const def = definition(card);
  const mightText = def.might !== undefined ? ` ${def.might}might` : "";
  return `${def.name} [${def.id}] (${def.kind} ${def.cost.energy}e${mightText})`;
};

/** Compact deterministic text observation; safe to log — public info + own hand. */
export function encodeObservationString(state: GameState, viewer: PlayerId): string {
  const lines: string[] = [];
  const target = victoryScore(state);
  const p1 = state.players.p1;
  const p2 = state.players.p2;
  lines.push(
    `turn=${state.turn} phase=${state.phase} actor=${state.prompt?.player ?? state.priority} ` +
      `score=${p1.points}:${p2.points}/target${target} energy=${p1.energy}:${p2.energy} ` +
      `hands=${p1.hand.length}:${p2.hand.length} decks=${p1.deck.length}:${p2.deck.length}`,
  );
  for (const field of state.battlefields) {
    const parts = [`loc=${field.id} card=${getGameplayCard(field.cardId).name}`];
    for (const player of ["p1", "p2"] as const) {
      const army = armyAt(state, player, field.id).map(
        (card) =>
          `${definition(card).name}@${might(state, card)}${card.ready ? "" : " exhaust"}${
            card.damage ? ` dmg${card.damage}` : ""
          }`,
      );
      parts.push(`${player}[${army.join(" ") || "-"}]`);
    }
    lines.push(parts.join(" "));
  }
  for (const player of ["p1", "p2"] as const) {
    const baseArmy = armyAt(state, player, `${player}:base`).map(
      (card) => `${definition(card).name}@${might(state, card)}`,
    );
    lines.push(`${player}:base ${baseArmy.join(" ") || "-"}`);
  }
  const hand = state.players[viewer].hand.map((id) => describeCard(state, id)).join(", ");
  lines.push(`hand(${viewer}): ${hand || "-"}`);
  if (state.showdown)
    lines.push(
      `showdown loc=${state.showdown.location} attacker=${state.showdown.attacker} combat=${state.showdown.combat}`,
    );
  if (state.chain.length) lines.push(`chain=${state.chain.length}`);
  const prompt = state.prompt;
  lines.push(
    prompt
      ? prompt.player === viewer
        ? `prompt: ${prompt.type}`
        : `prompt(opponent): ${prompt.type}`
      : "prompt: none",
  );
  lines.push(`winner: ${state.winner ?? "-"}`);
  return lines.join("\n");
}
