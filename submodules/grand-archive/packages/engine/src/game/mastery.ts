import type {
  GrandArchiveCounterKind,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import type { GrandArchivePlayerId } from "./identity.ts";
import type {
  GrandArchiveExecutableCard,
  GrandArchiveMatchProgram,
} from "../kernel/match-program.ts";
import { flattenGrandArchiveAbilities } from "./card-runtime.ts";
import type { GrandArchiveMatchState, GrandArchiveMasteryState } from "./model.ts";

function defaultFace(card: GrandArchiveMatchProgram["cardsById"][string]) {
  return card.layout.kind === "single-faced" ? card.layout.face : card.layout.defaultFace;
}

// Match programs are immutable. Index the printed definitions once, keeping
// the same first matching printing even if several share a mastery name.
const masteryDefinitions = new WeakMap<
  GrandArchiveMatchProgram,
  ReadonlyMap<string, GrandArchiveExecutableCard>
>();

export function grandArchiveMasteryDefinition(program: GrandArchiveMatchProgram, name: string) {
  const cached = masteryDefinitions.get(program);
  if (cached) return cached.get(name);
  const definitions = new Map<string, GrandArchiveExecutableCard>();
  for (const card of Object.values(program.cardsById)) {
    if (card.definitionKind !== "mastery-representation") continue;
    const printedName = defaultFace(card).name;
    if (!definitions.has(printedName)) definitions.set(printedName, card);
  }
  masteryDefinitions.set(program, definitions);
  return definitions.get(name);
}

/** The source survives on the stack even after its controller replaces their mastery. */
export function grandArchiveMasterySourceSubtypes(
  program: GrandArchiveMatchProgram,
  source: { readonly name: string } | undefined,
): readonly string[] {
  const definition = source && grandArchiveMasteryDefinition(program, source.name);
  return definition ? defaultFace(definition).typeLine.subtypes : [];
}

export function grandArchivePlayerMastery(
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  name?: string,
): GrandArchiveMasteryState | undefined {
  const mastery = state.players[playerId]?.mastery;
  return mastery && (!name || mastery.name === name) ? mastery : undefined;
}

export function grandArchiveMasteryCounterCount(
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  name: string,
  counter: GrandArchiveCounterKind,
): number {
  const key = typeof counter === "string" ? counter : `named:${counter.named}`;
  return grandArchivePlayerMastery(state, playerId, name)?.counters[key] ?? 0;
}

export function grandArchiveActiveMasteryAbilities(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): readonly GrandArchiveExecutableAbility[] {
  const mastery = grandArchivePlayerMastery(state, playerId);
  if (!mastery) return [];
  const definition = grandArchiveMasteryDefinition(program, mastery.name);
  if (!definition) return [];
  return flattenGrandArchiveAbilities(defaultFace(definition).abilities);
}

export function grandArchiveMasteryTimestamp(
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): number {
  return state.players[playerId]?.mastery?.timestamp ?? 0;
}

/** Original activations of this exact non-object mastery instance; copies never advance Cascade. */
export function grandArchiveMasteryAbilityActivationCount(
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  mastery: GrandArchiveMasteryState,
  abilityId: string,
): number {
  const ids = new Set<string>();
  for (const event of state.eventHistory) {
    if (
      (event.type === "stack-item-added" || event.type === "stack-item-deferred") &&
      event.item.kind === "activated-ability" &&
      !event.item.isCopy &&
      event.item.masterySource?.playerId === playerId &&
      event.item.masterySource.name === mastery.name &&
      event.item.bindings.masterySourceTimestamp === mastery.timestamp &&
      event.item.ability.id === abilityId
    )
      ids.add(event.item.id);
  }
  return ids.size;
}
