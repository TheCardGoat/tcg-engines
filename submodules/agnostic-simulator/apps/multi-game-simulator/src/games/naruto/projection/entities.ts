/**
 * CardInstance/CharacterInstance/SupportInstance -> SimulatorEntity projection.
 * Hidden information (opponent hand, opponent set supports, decks) is masked
 * here: `face: "hidden"`, generic title, no image. Every entity carries
 * `data-board-uid` so the AttackArrow can locate its DOM node.
 */

import type { CardDefinition } from "@tcg-engines/naruto-cards";
import {
  cardOf,
  chainLinkOf,
  characterHealth,
  effectivePower,
  leaderUid,
} from "@tcg-engines/naruto-engine";
import type {
  CardInstance,
  CharacterInstance,
  GameState,
  PlayerId,
  SupportInstance,
} from "@tcg-engines/naruto-engine";
import type { SimulatorEntity, SimulatorMetadataItem } from "@tcg/simulator-contract";

import { CARD_BACK_URL, cardImageUrl, cardName } from "./labels.ts";
import { hiddenProjectionId } from "./visibility.ts";

export function printedCardDetails(
  card: CardDefinition | undefined | null,
): SimulatorEntity["details"] {
  if (!card) return undefined;
  return {
    rules: [
      ...card.skills.map((skill, index) => ({
        id: String(index),
        kind: "ability" as const,
        label: skill.labels.join(", "),
        text: skill.text,
      })),
      ...(card.support
        ? [
            {
              id: "support",
              kind: "ability" as const,
              label: card.support.name,
              text: card.support.text,
            },
          ]
        : []),
    ],
  };
}

function stat(label: string, value: string | number | null | undefined): SimulatorMetadataItem[] {
  return value === null || value === undefined ? [] : [{ label, value: String(value) }];
}

function hiddenEntity(
  id: string,
  ownerId: PlayerId,
  kind: SimulatorEntity["kind"],
): SimulatorEntity {
  return {
    id,
    title: "Hidden card",
    subtitle: "Hidden card",
    kind,
    ownerId,
    face: "hidden",
    states: ["hidden"],
    stats: [],
    traits: [],
    backImageUrl: CARD_BACK_URL,
    dataAttributes: { "data-board-uid": id },
  };
}

export function leaderEntity(state: GameState, owner: PlayerId): SimulatorEntity {
  const player = state.players[owner];
  const card = cardOf({ uid: leaderUid(owner), cardId: player.leaderId });
  const id = leaderUid(owner);
  return {
    id,
    title: card?.nameEn ?? player.leaderId,
    subtitle: "Leader",
    kind: "leader",
    ownerId: owner,
    face: "public",
    states: player.leaderRested ? ["rested"] : ["ready"],
    stats: [...stat("Life", player.life), ...stat("Power", card?.power)],
    traits: [...(card?.traits ?? [])],
    details: printedCardDetails(card),
    imageUrl: cardImageUrl(player.leaderId),
    dataAttributes: {
      "data-board-uid": id,
      "data-life": player.life,
      "data-rested": player.leaderRested,
      "data-power": card?.power ?? 0,
    },
  };
}

export function characterEntity(
  state: GameState,
  owner: PlayerId,
  character: CharacterInstance,
  slotIndex: number,
): SimulatorEntity {
  const card = cardOf(character);
  const power = effectivePower(character, state.turn);
  const health = characterHealth(character);
  const chainLink = chainLinkOf(state, character.uid);
  const doubled = character.powerDoubledUntilTurn >= state.turn;
  const decorations: NonNullable<SimulatorEntity["decorations"]> = [];
  if (character.damage > 0) {
    decorations.push({
      id: "damage",
      slot: "top-end",
      ariaLabel: `${character.damage} damage`,
      content: { kind: "text", text: `-${character.damage}` },
      tone: "negative",
    });
  }
  if (character.powerBonus > 0) {
    decorations.push({
      id: "power-bonus",
      slot: "top-start",
      ariaLabel: `${character.powerBonus} bonus power`,
      content: { kind: "text", text: `+${character.powerBonus}` },
      tone: "positive",
    });
  }
  if (chainLink !== null) {
    decorations.push({
      id: "chain-link",
      slot: "bottom-start",
      ariaLabel: `Chain link ${chainLink}`,
      content: { kind: "text", text: `#${chainLink}` },
      tone: "warning",
    });
  }
  return {
    id: character.uid,
    title: cardName(character.cardId),
    subtitle: card?.cardType === "ex_character" ? "EX Character" : "Character",
    kind: "character",
    ownerId: owner,
    face: "public",
    states: character.rested ? ["rested"] : ["ready"],
    stats: [
      ...stat("Power", power),
      ...stat("Damage", character.damage > 0 ? character.damage : null),
      ...stat("Health", health),
    ],
    traits: [...(card?.traits ?? [])],
    details: printedCardDetails(card),
    imageUrl: cardImageUrl(character.cardId),
    decorations: decorations.length > 0 ? decorations : undefined,
    frameStyle: doubled ? { color: "#eb6101", pattern: "doubled" } : undefined,
    dataAttributes: {
      "data-board-uid": character.uid,
      "data-slot-index": slotIndex,
      "data-power": power,
      "data-damage": character.damage,
      "data-rested": character.rested,
      "data-doubled": doubled,
      "data-chain": chainLink ?? undefined,
    },
  };
}

export function supportEntity(
  state: GameState,
  owner: PlayerId,
  support: SupportInstance,
  slotIndex: number,
  viewer: PlayerId,
): SimulatorEntity {
  const revealed = support.revealed === true;
  const visible = revealed || owner === viewer;
  if (!visible) {
    const hidden = hiddenEntity(
      hiddenProjectionId(viewer, owner, "support", slotIndex),
      owner,
      "card",
    );
    hidden.subtitle = "Set support";
    hidden.dataAttributes = {
      ...hidden.dataAttributes,
      "data-slot-index": slotIndex,
      "data-support": true,
    };
    return hidden;
  }
  const card = cardOf(support);
  const chainLink = chainLinkOf(state, support.uid);
  return {
    id: support.uid,
    title: card?.support?.name ?? cardName(support.cardId),
    subtitle: revealed ? `Support (link ${chainLink ?? "-"})` : "Set support",
    kind: "card",
    ownerId: owner,
    face: "public",
    states: revealed ? ["active"] : ["hidden"],
    stats: stat("Cost", card?.support?.cost),
    traits: [...(card?.traits ?? [])],
    details: printedCardDetails(card),
    imageUrl: cardImageUrl(support.cardId),
    backImageUrl: CARD_BACK_URL,
    decorations:
      chainLink !== null
        ? [
            {
              id: "chain-link",
              slot: "bottom-start",
              ariaLabel: `Chain link ${chainLink}`,
              content: { kind: "text", text: `#${chainLink}` },
              tone: "warning",
            },
          ]
        : undefined,
    dataAttributes: {
      "data-board-uid": support.uid,
      "data-slot-index": slotIndex,
      "data-support": true,
      "data-revealed": revealed,
      "data-chain": chainLink ?? undefined,
    },
  };
}

export function handCardEntity(
  owner: PlayerId,
  instance: CardInstance,
  viewer: PlayerId,
  position: number,
): SimulatorEntity {
  if (owner !== viewer) {
    const hidden = hiddenEntity(hiddenProjectionId(viewer, owner, "hand", position), owner, "card");
    hidden.subtitle = "Hand";
    return hidden;
  }
  const card = cardOf(instance);
  const typeLabel =
    card?.cardType === "ex_character"
      ? "EX Character"
      : card?.cardType === "character"
        ? "Character"
        : card?.support
          ? "Support"
          : "Card";
  return {
    id: instance.uid,
    title: cardName(instance.cardId),
    subtitle: typeLabel,
    kind: "card",
    ownerId: owner,
    face: "public",
    states: ["ready"],
    stats: [
      ...stat("Power", card?.power),
      ...stat("Damage", card?.damage),
      ...stat("Health", card?.health),
    ],
    traits: [...(card?.traits ?? [])],
    details: printedCardDetails(card),
    imageUrl: cardImageUrl(instance.cardId),
    backImageUrl: CARD_BACK_URL,
    dataAttributes: { "data-board-uid": instance.uid, "data-hand": true },
  };
}

export function trashCardEntity(owner: PlayerId, instance: CardInstance): SimulatorEntity {
  const card = cardOf(instance);
  return {
    id: instance.uid,
    title: cardName(instance.cardId),
    subtitle: "Trash",
    kind: "card",
    ownerId: owner,
    face: "public",
    states: ["ready"],
    stats: [...stat("Power", card?.power), ...stat("Health", card?.health)],
    traits: [...(card?.traits ?? [])],
    details: printedCardDetails(card),
    imageUrl: cardImageUrl(instance.cardId),
    dataAttributes: { "data-board-uid": instance.uid },
  };
}

export function summonEntity(state: GameState, owner: PlayerId): SimulatorEntity {
  const summon = state.players[owner].summon;
  const card = cardOf(summon);
  return {
    id: summon.uid,
    title: cardName(summon.cardId),
    subtitle: "Summon",
    kind: "card",
    ownerId: owner,
    face: "public",
    states: summon.rested ? ["rested"] : ["ready"],
    stats: [...stat("Power", card?.power), ...stat("Health", card?.health)],
    traits: [...(card?.traits ?? [])],
    details: printedCardDetails(card),
    imageUrl: cardImageUrl(summon.cardId),
    dataAttributes: { "data-board-uid": summon.uid, "data-rested": summon.rested },
  };
}

/** Flat entity list for the whole state (both seats, viewer-masked). */
export function projectEntities(state: GameState, viewer: PlayerId): SimulatorEntity[] {
  const entities: SimulatorEntity[] = [];
  for (const owner of ["p1", "p2"] as const) {
    const player = state.players[owner];
    entities.push(leaderEntity(state, owner));
    entities.push(summonEntity(state, owner));
    player.characters.forEach((character, index) => {
      if (character) entities.push(characterEntity(state, owner, character, index));
    });
    player.supports.forEach((support, index) => {
      if (support) entities.push(supportEntity(state, owner, support, index, viewer));
    });
    for (const [position, instance] of player.hand.entries()) {
      entities.push(handCardEntity(owner, instance, viewer, position));
    }
    const topTrash = player.trash[player.trash.length - 1];
    if (topTrash) entities.push(trashCardEntity(owner, topTrash));
  }
  return entities;
}
