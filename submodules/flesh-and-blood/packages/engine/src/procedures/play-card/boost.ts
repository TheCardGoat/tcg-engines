import type { FabEffect } from "@tcg/flesh-and-blood-types";
import type { FabMatchState } from "../../state.ts";
import { appendFabEventGroup } from "../../kernel/event-journal.ts";
import type { FabRulesProcess } from "../../rules/process.ts";
import { compileFabContinuousEffect } from "../../rules/continuous/compiler.ts";
import { nextFabDestinationRef, snapshotObject } from "../../rules/snapshots.ts";
import type { FabEvaluatedObject } from "../../rules/rules-view.ts";

// A self-replacement on the card being paid can add the other deck's top
// card. Keep these simultaneous. Only the acting player paid one boost, and
// the added cards don't themselves propagate the same cost replacement.
function includesOpposingDeck(card: ReturnType<typeof snapshotObject>): boolean {
  return card.current.abilities.some((ability) => {
    if (ability.kind !== "static" || ability.staticKind !== "continuous") return false;
    const effect = ability.effect;
    if (
      effect?.type !== "replacement" ||
      effect.replacementKind !== "self" ||
      effect.replaces.name !== "banish" ||
      effect.replaces.subject !== "self" ||
      effect.replaces.filter?.hasStatus !== "from-boosting" ||
      effect.modification.type !== "banish"
    )
      return false;
    const target = effect.modification.target;
    return (
      target.selector === "object" &&
      target.player === "opponent" &&
      target.zones.length === 1 &&
      target.zones[0] === "deck" &&
      target.position === "top" &&
      target.count === 1
    );
  });
}

export function appendBoostEventGroups(
  process: FabRulesProcess,
  procedure: Extract<FabRulesProcess["procedure"], { readonly kind: "play-card" }>,
  preview: FabMatchState,
  currentObject: FabEvaluatedObject | null,
  currentSubtypes: readonly string[],
  resetOffset: number,
): void {
  if (!procedure.boost) return;
  const hasBoostKeyword =
    currentObject?.current.keywords.some((keyword) => keyword.name === "boost") ?? false;
  if (!hasBoostKeyword) return;
  const deck = preview.containers.zonesByPlayerId[procedure.actorId]!.deck ?? [];
  if (deck.length === 0) return;
  const topDeckId = deck[deck.length - 1]!;
  const banishedCard = snapshotObject(preview, topDeckId, procedure.actorId, "deck");
  const additionalBanished = includesOpposingDeck(banishedCard)
    ? preview.playerIds.flatMap((id) => {
        if (id === procedure.actorId) return [];
        const top = preview.containers.zonesByPlayerId[id]?.deck?.at(-1);
        return top ? [snapshotObject(preview, top, id, "deck")] : [];
      })
    : [];
  const cards = [banishedCard, ...additionalBanished].map((card): typeof banishedCard => ({
    ...card,
    markers: [...card.markers, { kind: "status", value: "from-boosting" }],
  }));
  const boostBanished = cards[0]!;
  appendFabEventGroup(
    process,
    cards.map((card, index) => ({
      name: "banish" as const,
      processId: process.processId,
      cause: {
        kind: "player-command" as const,
        actorId: procedure.actorId,
        command: "begin-play" as const,
      },
      controllerId: procedure.actorId,
      source: procedure.object,
      affected: [card],
      bindings: { boostBanished: card },
      data: {
        object: card,
        destinationRef: nextFabDestinationRef(preview, card, resetOffset + index),
        from: "deck" as const,
        to: "banished" as const,
        reason: "banish" as const,
      },
    })),
  );
  const nonMechanologistCount = cards.filter(
    (card) => !card.current.typeBox.supertypes.includes("Mechanologist"),
  ).length;
  appendFabEventGroup(process, [
    {
      name: "boost",
      processId: process.processId,
      cause: { kind: "player-command", actorId: procedure.actorId, command: "begin-play" },
      controllerId: procedure.actorId,
      source: procedure.object,
      affected: [procedure.object],
      bindings: { boostBanished, boostNonMechanologistCount: nonMechanologistCount },
      data: {
        actorId: procedure.actorId,
        object: procedure.object,
        banished: banishedCard,
        ...(additionalBanished.length ? { additionalBanished } : {}),
      },
    },
  ]);
  const isMechanologist = nonMechanologistCount < cards.length;
  const isAttack = currentSubtypes.includes("Attack");
  if (!isMechanologist || !isAttack) return;
  const effect: FabEffect = {
    type: "grant-property",
    property: { kind: "keyword", keyword: { name: "go-again" } },
    target: { selector: "self" },
    duration: "this-combat-chain",
  };
  const effectId = `${process.processId}:boost:go-again`;
  const compiled = compileFabContinuousEffect({ effectId, effect });
  if (!compiled.ok) return;
  appendFabEventGroup(process, [
    {
      name: "continuous-effect-generated",
      processId: process.processId,
      cause: { kind: "player-command", actorId: procedure.actorId, command: "begin-play" },
      controllerId: procedure.actorId,
      source: procedure.object,
      affected: [procedure.object],
      bindings: {},
      data: {
        effectId,
        controllerId: procedure.actorId,
        source: procedure.object,
        origin: { kind: "layer" },
        effectPath: ["boost"],
        simultaneousGroupId: null,
        atoms: compiled.atoms,
        duration: "this-combat-chain",
        expiresAt: {
          kind: "combat-chain",
          combatNumber: (preview.combat?.chainLinkNumber ?? 0) + 1,
        },
        initialSubjects: [procedure.object.ref],
        futureApplicability: null,
      },
    },
  ]);
}
