import { riftboundBoardProfiles, type RiftboundBoardProfile } from "./board-layout";
import { sameTableSide, cardController, cardLocation } from "@tcg/riftbound-tabletop";
import { cardMight } from "./card-might";
import type { RiftboundClientMatchStateV1, RiftboundTableZone } from "@tcg/riftbound-tabletop";

export interface RiftboundArenaZone {
  id: string;
  zone: RiftboundTableZone;
  ownerId: string;
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

/** Stable within each group; damage drafts never participate in board ordering. */
export function combatFormation<T extends { id: string; hiddenAt?: unknown }>(
  cards: T[],
  ranks?: ReadonlyMap<string, number>,
): T[] {
  if (!ranks) return cards;
  return [...cards].sort((a, b) => (ranks.get(a.id) ?? 1) - (ranks.get(b.id) ?? 1));
}

export function formationBreaks<T extends { id: string; hiddenAt?: unknown }>(
  cards: T[],
  ranks?: ReadonlyMap<string, number>,
): number[] {
  return cards.map((card, index) => {
    const previous = cards[index - 1];
    return previous &&
      !previous.hiddenAt &&
      !card.hiddenAt &&
      ranks?.has(previous.id) &&
      ranks.has(card.id) &&
      ranks.get(previous.id) !== ranks.get(card.id)
      ? 1
      : 0;
  });
}

/** Automated fields bind to locations. Legacy manual tables bind to seats. */
export function battlefieldCard(state: RiftboundClientMatchStateV1, zone: RiftboundTableZone) {
  const identities = Object.values(state.cards).filter((card) => card.zone === "battlefields");
  const bound = identities.find((card) => card.battlefieldZone === zone);
  if (bound || identities.some((card) => card.battlefieldZone)) return bound;
  const index = ["play", "battlefieldTwo", "battlefieldThree"].indexOf(zone);
  const owner = state.players[index];
  const cards = owner ? arenaZoneCards(state, owner, "battlefields") : [];
  return cards.find((card) => card.face === "up") ?? cards[0];
}

/** Classify the measured board, including short landscape phones above 380px. */
export function arenaViewportLayout(width: number, height: number) {
  const wide = width >= 600 && height > 0 && height <= 540 && width / height >= 1.35;
  const portraitTablet = width >= 680 && width < 1000 && height > width;
  return { wide, portraitTablet, compact: !wide && width > 0 && (width < 680 || portraitTablet) };
}

/** Keep additional locations between the two starting fields in a duel. */
export function battlefieldOrder(state: RiftboundClientMatchStateV1): RiftboundTableZone[] {
  if (state.players.length > 2) return ["play", "battlefieldTwo", "battlefieldThree"];
  return Object.values(state.cards).some(
    (c) => c.zone === "battlefieldThree" || c.battlefieldZone === "battlefieldThree",
  )
    ? ["play", "battlefieldThree", "battlefieldTwo"]
    : ["play", "battlefieldTwo"];
}

export function arenaZones(
  state: RiftboundClientMatchStateV1,
  viewerId: string,
  profile: RiftboundBoardProfile = riftboundBoardProfiles(battlefieldOrder(state).length)[0]!,
  scale?: number,
  combat?: { zone: string; short: boolean },
): RiftboundArenaZone[] {
  const boardWidth = profile.width;
  const fieldOrder = battlefieldOrder(state);
  // A battlefield stays with the player who brought it, independent of control or turn order.
  const rightField = fieldOrder.at(-1)!;
  const rightOwner = battlefieldCard(state, rightField)?.ownerId ?? state.players[1];
  const fields =
    state.players.length === 2 && rightOwner === viewerId ? [...fieldOrder].reverse() : fieldOrder;
  const gap = profile.gutter;
  const fieldWidth = profile.fieldWidth;
  const active =
    combat && fields.length === 2 && fields.find((zone) => `shared:${zone}` === combat.zone);
  // Width responds to the largest visible army before, during and after a showdown. Keep
  // at least 40% of the field area for an occupied neighbor and 25% for an empty landmark.
  const frontage = (zone: RiftboundTableZone) => {
    let near = 0,
      far = 0;
    for (const card of arenaZoneCards(state, "shared", zone)) {
      if (card.attachedTo) continue;
      if (sameTableSide(state, cardController(card), viewerId)) near++;
      else far++;
    }
    return Math.max(near, far);
  };
  let wider: RiftboundTableZone | undefined;
  let extraWidth = 0,
    topExtension = 0;
  if (fields.length === 2 && !profile.baseInset) {
    const first = frontage(fields[0]!);
    const second = frontage(fields[1]!);
    const largest = Math.max(first, second);
    const smallest = Math.min(first, second);
    if (largest >= 4 && largest > smallest) {
      wider = first > second ? fields[0] : fields[1];
      const weight = Math.max(2, smallest);
      extraWidth =
        fieldWidth * Math.min(smallest ? 0.2 : 0.5, (largest - weight) / (largest + weight));
    }
    // The larger army can use an empty opposing base without moving either hand or
    // cutting into the occupied local base. On short boards with an empty local
    // base the expanded board profile already has this space.
    if (
      active &&
      active === wider &&
      scale &&
      (!combat.short || arenaZoneCards(state, viewerId, "base").length > 0) &&
      (fieldWidth + extraWidth) * scale < 780 &&
      state.players.every(
        (id) => sameTableSide(state, id, viewerId) || !arenaZoneCards(state, id, "base").length,
      )
    ) {
      topExtension = Math.min(profile.baseDepth * 0.72, (combat.short ? 35 : 92) / scale);
    }
  }
  let fieldLeft = -boardWidth / 2 + gap;
  const zones: RiftboundArenaZone[] = fields.map((zone) => {
    const width = fieldWidth + (zone === wider ? extraWidth : -extraWidth);
    const extension = zone === active ? topExtension : 0;
    const x = fieldLeft + width / 2;
    fieldLeft += width + gap;
    return {
      id: `shared:${zone}`,
      zone,
      ownerId: "shared",
      label:
        battlefieldCard(state, zone)?.cardId === "unl-t01"
          ? "Baron Pit"
          : `Battlefield ${zone === "play" ? "I" : zone === "battlefieldTwo" ? "II" : "III"}`,
      x,
      z: extension ? -extension / 2 : 0,
      width,
      depth: profile.fieldDepth + extension,
    };
  });
  for (const ownerId of state.players) {
    const own = ownerId === viewerId;
    const local = sameTableSide(state, ownerId, viewerId);
    const sidePlayers = state.players.filter((id) => sameTableSide(state, id, viewerId) === local);
    const sideIndex = sidePlayers.indexOf(ownerId);
    const sign = local ? 1 : -1;
    // Runes occupy the first 26%. Use the rest up to the two deck piles,
    // mirrored for the opponent, instead of reserving a symmetric center lane.
    const pileSpace = Math.max(
      boardWidth * 0.13,
      Math.min(boardWidth * 0.25, scale ? 96 / scale : 0),
    );
    const baseWidth = profile.baseInset
      ? boardWidth - profile.baseInset - (profile.baseStart ?? profile.baseInset)
      : boardWidth * 0.73 - pileSpace;
    const baseCenterX = profile.baseInset
      ? ((profile.baseStart ?? profile.baseInset) - profile.baseInset) / 2
      : (sign * (boardWidth * 0.27 - pileSpace)) / 2;
    zones.push({
      id: `${ownerId}:base`,
      zone: "base",
      ownerId,
      label: own ? "Your base" : `${ownerId} base`,
      x:
        baseCenterX + (sideIndex - (sidePlayers.length - 1) / 2) * (baseWidth / sidePlayers.length),
      z: sign * profile.baseCenter,
      width: baseWidth / sidePlayers.length,
      depth: profile.baseDepth,
    });
    // Identity destinations remain available to manual moves. Their visible tabs
    // attach to field bounds in screen space and do not affect camera framing.
    zones.push({
      id: `${ownerId}:battlefields`,
      zone: "battlefields",
      ownerId,
      label: local ? "Your battlefield" : "Opponent battlefield",
      x: sign * -(boardWidth / 2 + 1.2),
      z: 0,
      width: 1.7,
      depth: 1.6,
    });
  }
  return zones;
}
export function arenaZoneId(ownerId: string, zone: RiftboundTableZone) {
  return `${zone === "play" || zone === "battlefieldTwo" || zone === "battlefieldThree" ? "shared" : ownerId}:${zone}`;
}

/** Preserve the game's explicit pile order, including after draw/shuffle/move. */
export function orderedZoneCards(
  state: RiftboundClientMatchStateV1,
  ownerId: string,
  zone: RiftboundTableZone,
) {
  const cards = Object.values(state.cards).filter(
    (card) => cardLocation(card) === ownerId && card.zone === zone,
  );
  const order = state.zoneOrder[`${ownerId}:${zone}`] ?? [];
  const rank = new Map(order.map((id, index) => [id, index]));
  return cards.sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
}

/** The two play destinations contain cards owned by either player. */
export function arenaZoneCards(
  state: RiftboundClientMatchStateV1,
  ownerId: string,
  zone: RiftboundTableZone,
) {
  return (ownerId === "shared" ? state.players : [ownerId]).flatMap((player) =>
    orderedZoneCards(state, player, zone),
  );
}

/** On a shallow field, fit a lone unit beside its text. Reserving an empty
 * opposing row would consume almost the whole field once its gear is tucked. */
export function shallowSingleUnitFields(
  state: RiftboundClientMatchStateV1,
  zones: RiftboundArenaZone[],
  scale: number,
  clashZone?: string,
) {
  return new Set(
    zones
      .filter(
        (zone) =>
          zone.ownerId === "shared" &&
          zone.id !== clashZone &&
          zone.x !== 0 &&
          zone.depth * scale < 120 &&
          zone.width * scale >= 170 &&
          arenaZoneCards(state, "shared", zone.zone).filter((unit) => !unit.attachedTo).length ===
            1,
      )
      .map((zone) => zone.id),
  );
}

/** Public tabletop totals: printed might plus explicitly recorded might adjustments. */
export function battlefieldTotals(
  state: RiftboundClientMatchStateV1,
  player: string,
  zone: RiftboundTableZone,
) {
  const location =
    zone === "base"
      ? `${player}:base`
      : zone === "play"
        ? "battlefield:0"
        : zone === "battlefieldTwo"
          ? "battlefield:1"
          : zone === "battlefieldThree"
            ? "battlefield:2"
            : undefined;
  const authoritative = state.zoneMightPreviews?.find(
    (entry) => entry.player === player && entry.location === location,
  );
  if (authoritative)
    return { units: authoritative.units, might: authoritative.current, unknownUnits: false };
  let units = 0;
  let might = 0;
  let unknownUnits = false;
  let unknownMight = false;
  for (const card of Object.values(state.cards).filter(
    (c) => cardController(c) === player && c.zone === zone,
  )) {
    const definition = state.cardDefinitions[card.cardId];
    if (card.hiddenAt || card.attachedTo) continue;
    if (card.face === "down" || !definition) {
      unknownUnits = true;
      unknownMight = true;
      continue;
    }
    if (!(card.animationOverride?.cardType ?? definition.cardType).toLowerCase().endsWith("unit"))
      continue;
    units++;
    const value = cardMight(card, definition, state);
    if (value === undefined) unknownMight = true;
    else might += value;
  }
  return { units, might: unknownMight ? null : might, unknownUnits };
}

/** Reserve the slots nearest the center gap for Hidden cards, independently of pile order. */
export function arrangeBattlefieldCards<T extends { hiddenAt?: unknown }>(
  cards: T[],
  zone: "play" | "battlefieldTwo" | "battlefieldThree",
  columns: number,
  fromRight = zone === "play",
): T[] {
  const hidden = cards.filter((card) => card.hiddenAt);
  if (!hidden.length) return cards;
  const visible = cards.filter((card) => !card.hiddenAt);
  const slots = cards
    .map((_, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const rowLength = Math.min(columns, cards.length - row * columns);
      return { index, row, distance: fromRight ? rowLength - 1 - column : column };
    })
    .sort((a, b) => a.distance - b.distance || a.row - b.row);
  const reserved = new Map(
    slots.slice(0, hidden.length).map((slot, index) => [slot.index, hidden[index]!]),
  );
  let visibleIndex = 0;
  return cards.map((_, index) => reserved.get(index) ?? visible[visibleIndex++]!);
}
