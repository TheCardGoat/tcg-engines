import type { RiftboundClientMatchStateV1, RiftboundTableZone } from "./state.js";
import {
  cardController,
  cardLocation,
  manualBranch,
  manualRevision,
  type ManualOperation,
  type RiftboundTabletopBatch,
} from "./manual.js";

/** A preview is inert. Only an explicit confirmation submits its captured batch. */
export interface TabletopHelperProposal {
  readonly actorId: string;
  readonly title: string;
  readonly details: readonly string[];
  readonly batch: RiftboundTabletopBatch;
}

export function prepareTabletopHelper(
  state: RiftboundClientMatchStateV1,
  actorId: string,
  title: string,
  details: readonly string[],
  operations: ManualOperation[],
): TabletopHelperProposal {
  if (
    (state.runtimeProfile !== undefined && state.runtimeProfile !== "manual-tabletop") ||
    !state.players.includes(actorId) ||
    state.terminal
  )
    throw new Error("Helpers require an active assisted tabletop seat");
  return {
    actorId,
    title,
    details: [...details],
    batch: {
      type: "tabletop",
      expectedRevision: manualRevision(state),
      branchId: manualBranch(state),
      declaration: title,
      operations: structuredClone(operations),
    },
  };
}

export function helperIsCurrent(
  state: RiftboundClientMatchStateV1,
  actorId: string,
  proposal: TabletopHelperProposal,
): boolean {
  return (
    !state.terminal &&
    (state.runtimeProfile === undefined || state.runtimeProfile === "manual-tabletop") &&
    actorId === proposal.actorId &&
    manualBranch(state) === proposal.batch.branchId &&
    manualRevision(state) === proposal.batch.expectedRevision
  );
}

export function prepareMulliganHelper(
  state: RiftboundClientMatchStateV1,
  actorId: string,
  cardIds: string[],
): TabletopHelperProposal {
  if (
    cardIds.length > 2 ||
    new Set(cardIds).size !== cardIds.length ||
    cardIds.some((id) => {
      const card = state.cards[id];
      return !card || card.ownerId !== actorId || card.zone !== "hand";
    })
  )
    throw new Error("Select up to two cards from your hand");
  return prepareTabletopHelper(
    state,
    actorId,
    `Mulligan: replace ${cardIds.length} card(s)`,
    [
      cardIds.length
        ? `Selected: ${cardIds.map((id) => state.cardDefinitions[state.cards[id]!.cardId]?.name ?? "Card").join(", ")}.`
        : "Keep your current hand.",
      "Draw replacements, then put the selected cards on the bottom in random order.",
      "This does not start a turn or resolve card effects.",
    ],
    [{ kind: "mulligan", cardIds: [...cardIds], order: [...cardIds] }],
  );
}

export function prepareTokenHelper(
  state: RiftboundClientMatchStateV1,
  actorId: string,
  input: {
    tokenId: string;
    count: number;
    zone: RiftboundTableZone;
    ready: boolean;
    might: number;
    unit?: boolean;
    sourceId?: string;
    temporary?: boolean;
    id: string;
  },
): TabletopHelperProposal {
  if (!Number.isSafeInteger(input.count) || input.count < 1 || input.count > 20)
    throw new Error("Choose between 1 and 20 tokens");
  if (!Number.isSafeInteger(input.might) || input.might < 0 || input.might > 999)
    throw new Error("Choose a nonnegative Might value");
  const token = state.cardDefinitions[input.tokenId];
  if (!token || !input.tokenId.startsWith("manual-token-")) throw new Error("Choose a token");
  if (input.sourceId) {
    const source = state.cards[input.sourceId];
    if (!source || source.face !== "up" || ["hand", "deck", "runeDeck"].includes(source.zone))
      throw new Error("Choose a visible source on the table");
  }
  const operations: ManualOperation[] = [];
  for (let index = 0; index < input.count; index++) {
    const id = `${input.id}:${index}`;
    operations.push({
      kind: "token",
      id,
      cardId: input.tokenId,
      sourceId: input.sourceId,
      zone: input.zone,
      locationId: actorId,
      ready: input.ready,
    });
    operations.push({
      kind: "annotate",
      cardId: id,
      might: input.might,
      buff: 0,
      damage: 0,
      labels: input.temporary ? [{ text: "Temporary" }] : [],
    });
    if (input.unit !== false)
      operations.push({
        kind: "source_link",
        cardId: id,
        sourceId: input.sourceId,
        unitMight: input.might,
      });
  }
  return prepareTabletopHelper(
    state,
    actorId,
    `Create ${input.count} ${token.name} token(s)`,
    [
      `${input.ready ? "Ready" : "Exhausted"} ${input.unit === false ? "" : `· Might ${input.might} `}· ${input.zone === "play" ? "Battlefield 1" : input.zone === "battlefieldTwo" ? "Battlefield 2" : input.zone === "battlefieldThree" ? "Battlefield 3" : "Your base"}`,
      "Only these tokens and markers will be added. Resolve any other effects separately.",
    ],
    operations,
  );
}

/** Copy labels follow the visible board pile order and are shared by editor and review. */
export function manualDamageCardLabel(state: RiftboundClientMatchStateV1, id: string): string {
  const card = state.cards[id];
  if (!card || card.face !== "up") return "Card";
  const name = state.cardDefinitions[card.cardId]?.name ?? "Card";
  const zones = ["base", "play", "battlefieldTwo", "battlefieldThree"];
  const copies = Object.values(state.cards)
    .filter(
      (other) =>
        cardController(other) === cardController(card) &&
        other.face === "up" &&
        zones.includes(other.zone) &&
        (state.cardDefinitions[other.cardId]?.name ?? "Card") === name,
    )
    .sort((left, right) => {
      const zone = zones.indexOf(left.zone) - zones.indexOf(right.zone);
      if (zone) return zone;
      const location = cardLocation(left).localeCompare(cardLocation(right));
      if (location) return location;
      const order = state.zoneOrder[`${cardLocation(left)}:${left.zone}`] ?? [];
      const leftIndex = order.indexOf(left.id),
        rightIndex = order.indexOf(right.id);
      return (
        (leftIndex < 0 ? Infinity : leftIndex) - (rightIndex < 0 ? Infinity : rightIndex) ||
        left.id.localeCompare(right.id)
      );
    });
  return copies.length > 1
    ? `${name} · copy ${copies.findIndex((copy) => copy.id === id) + 1}`
    : name;
}

/** Each player records the damage agreed for their own units. No lethal cleanup or scoring. */
export function prepareDamageHelper(
  state: RiftboundClientMatchStateV1,
  actorId: string,
  damage: Record<string, number>,
): TabletopHelperProposal {
  const operations: ManualOperation[] = Object.entries(damage).map(([cardId, value]) => {
    const c = state.cards[cardId];
    if (
      !c ||
      cardController(c) !== actorId ||
      c.face !== "up" ||
      !["base", "play", "battlefieldTwo", "battlefieldThree"].includes(c.zone)
    )
      throw new Error("Record damage only on your face-up board cards");
    if (!Number.isSafeInteger(value) || value < 0 || value > 999)
      throw new Error("Damage must be a nonnegative integer");
    return {
      kind: "annotate",
      cardId,
      might: c.mightOverride ?? null,
      buff: c.buff ?? 0,
      damage: value,
      labels: c.labels ?? [],
    };
  });
  if (!operations.length) throw new Error("Select at least one card");
  return prepareTabletopHelper(
    state,
    actorId,
    "Record agreed damage",
    Object.entries(damage).map(
      ([id, value]) =>
        `${manualDamageCardLabel(state, id)} · ${state.cards[id]!.zone === "base" ? "Base" : state.cards[id]!.zone === "play" ? "Battlefield 1" : state.cards[id]!.zone === "battlefieldTwo" ? "Battlefield 2" : "Battlefield 3"}: ${value} total damage`,
    ),
    operations,
  );
}
