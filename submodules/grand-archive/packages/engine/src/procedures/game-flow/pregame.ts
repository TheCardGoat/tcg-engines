import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import { flattenGrandArchiveAbilities, grandArchiveObjectFace } from "../../game/card-runtime.ts";
import { shuffleGrandArchiveObjects } from "../../game/random.ts";
import { grandArchiveDefinitionMatchesCardFilter } from "../effects/evaluation.ts";

interface FieldStart {
  readonly cardId: GrandArchiveObjectId;
  readonly from: "material-deck" | "main-deck";
  readonly revealId?: GrandArchiveObjectId;
}

/** The same ownership, timing and card checks apply to enumeration and execution. */
export function grandArchivePregameFieldStarts(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): readonly FieldStart[] {
  const pregame = state.pregame;
  if (
    state.status !== "pregame" ||
    !pregame ||
    state.turnOrder[pregame.currentPlayerIndex] !== playerId
  )
    return [];
  const zones = state.zones[playerId];
  if (pregame.stage === "player-actions") {
    return zones["material-deck"].flatMap((cardId): FieldStart[] => {
      const object = state.objects[cardId];
      if (!object || object.ownerId !== playerId || object.zone !== "material-deck") return [];
      const face = grandArchiveObjectFace(program, object);
      const available = flattenGrandArchiveAbilities(face.abilities).some(
        (ability) =>
          ability.kind === "game-setup" &&
          ability.rule.kind === "optional-start-on-field" &&
          ability.rule.from === "material-deck" &&
          ability.rule.condition === "source-in-starting-deck",
      );
      return available ? [{ cardId, from: "material-deck" }] : [];
    });
  }
  if (pregame.stage !== "pre-shuffle") return [];
  const source = state.objects[pregame.startingChampionIds[playerId]];
  if (!source || source.zone !== "material-deck" || source.ownerId !== playerId) return [];
  const evaluation = { program, state, controllerId: playerId, sourceId: source.id, bindings: {} };
  const spirits = state.players[playerId].startingDeckDefinitionIds["material-deck"].filter((id) =>
    grandArchiveDefinitionMatchesCardFilter(id, { kind: "subtype", oneOf: ["SPIRIT"] }, evaluation),
  );
  if (spirits.length !== 1 || spirits[0] !== source.definitionId) return [];
  const choices: FieldStart[] = [];
  for (const ability of flattenGrandArchiveAbilities(
    grandArchiveObjectFace(program, source).abilities,
  )) {
    if (ability.kind !== "game-setup" || ability.rule.kind !== "pre-shuffle") continue;
    const rule = ability.rule;
    for (const cardId of zones[rule.from]) {
      const object = state.objects[cardId];
      if (
        object?.zone === rule.from &&
        object.ownerId === playerId &&
        grandArchiveDefinitionMatchesCardFilter(object.definitionId, rule.filter, evaluation)
      ) {
        choices.push({ cardId, from: rule.from, revealId: source.id });
      }
    }
  }
  return choices;
}

/** Complete this player's optional pre-shuffle action. Shuffle all remaining cards
 * exactly once, only after every player has acted. Starting deck records stay intact. */
export function grandArchivePreShuffleEvents(
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  choice?: FieldStart,
): GrandArchiveProposedEvent[] {
  const pregame = state.pregame;
  if (
    !pregame ||
    pregame.stage !== "pre-shuffle" ||
    state.turnOrder[pregame.currentPlayerIndex] !== playerId
  )
    throw new Error("Missing pre-shuffle action turn");
  const events: GrandArchiveProposedEvent[] = [];
  const cause = { kind: "rule", rule: "pre-shuffle" } as const;
  if (choice) {
    if (choice.from !== "main-deck" || !choice.revealId)
      throw new Error("Missing pre-shuffle permission");
    events.push(
      { type: "card-revealed", objectId: choice.revealId, playerId, actorId: playerId, cause },
      {
        type: "object-moved",
        objectId: choice.cardId,
        from: choice.from,
        to: "field",
        newControllerId: playerId,
        actorId: playerId,
        cause,
      },
    );
  }
  const playerIndex = pregame.currentPlayerIndex + 1;
  const next = state.turnOrder[playerIndex];
  if (next)
    return [
      ...events,
      { type: "pregame-player-advanced", playerId: next, playerIndex, actorId: playerId, cause },
    ];
  let random = state.random;
  for (const owner of state.turnOrder) {
    const remaining = state.zones[owner]["main-deck"].filter((id) => id !== choice?.cardId);
    const shuffled = shuffleGrandArchiveObjects(remaining, random);
    random = shuffled.random;
    events.push({
      type: "zone-reordered",
      playerId: owner,
      zone: "main-deck",
      objectIds: shuffled.value,
      cause,
    });
  }
  events.push(
    { type: "random-state-changed", random, cause },
    { type: "pregame-decks-shuffled", cause },
  );
  return events;
}
