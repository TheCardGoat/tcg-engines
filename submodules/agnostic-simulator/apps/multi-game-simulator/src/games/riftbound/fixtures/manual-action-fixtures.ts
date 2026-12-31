import cases from "./manual-action-cases.json";
import extraCards from "./manual-extra-cards.json";
import { officialRiftboundFixtureCards, officialBoardFixtureCards } from "./officialFixtureCards";
import { runeFixtureCards } from "./runeFixtureCards";
import {
  assertTableIntegrity,
  createRiftboundClientMatchStateV1,
  manualState,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionV1,
  type RiftboundClientMatchActionInputV1,
  type RiftboundClientCardDefinitionV1,
  type RiftboundTableZone,
  type ManualOperation,
} from "@tcg/riftbound-tabletop";

export interface ManualBrowserFixture {
  id: string;
  title: string;
  setup: string;
  gesture: string;
  match: {
    kind: string;
    fields: Record<string, unknown>;
    minimumItems?: Partial<Record<string, number>>;
  };
  sound: string[];
  motion: string;
}
export const manualBrowserFixtures: readonly ManualBrowserFixture[] = cases;
export const manualFixturePath = "/riftbound/simulator/tests/manual-actions";

/** Small reproducible tables. Setup is never counted as player evidence. */
export function createManualBrowserFixture(
  fixture: ManualBrowserFixture,
): RiftboundClientMatchStateV1 {
  const definitions: Record<string, RiftboundClientCardDefinitionV1> = { ...extraCards };
  for (const c of [
    ...officialRiftboundFixtureCards,
    ...officialBoardFixtureCards,
    ...runeFixtureCards,
  ])
    definitions[c.id] = c.definition;
  const players: [string, string, ...string[]] =
    fixture.setup === "four" ? ["p1", "p2", "p3", "p4"] : ["p1", "p2"];
  const instances: Record<string, string> = {},
    owners: Record<string, string[]> = {};
  const placements: { id: string; zone: RiftboundTableZone }[] = [];
  const add = (player: string, suffix: string, cardId: string, zone: RiftboundTableZone) => {
    const id = player + "-" + suffix;
    instances[id] = cardId;
    (owners[player] ??= []).push(id);
    placements.push({ id, zone });
  };
  for (const player of players) {
    const rival = player === "p2" || player === "p4";
    add(player, "unit", "ogn-056-298", "base");
    add(player, "rival", rival ? "ogn-230-298" : "ogn-066a-298", "play");
    add(player, "hand-unit", "ogn-119a-298", "hand");
    add(player, "spell", "ogn-004-298", "hand");
    add(player, "gear", "ogn-017-298", "base");
    add(player, "legend", "ogn-299-298", "legend");
    add(player, "champion", rival ? "ogn-148-298" : "ogn-066a-298", "champion");
    add(player, "field", rival ? "ogn-297-298" : "ogn-280-298", "battlefields");
    add(player, "trash", "ogn-107-298", "discard");
    for (let i = 0; i < 6; i++)
      add(player, "deck-" + i, officialRiftboundFixtureCards[i]!.id, "deck");
    for (let i = 0; i < 8; i++)
      add(player, "rune-" + i, runeFixtureCards[i % 6]!.id, i < 4 ? "runes" : "runeDeck");
  }
  let state = createRiftboundClientMatchStateV1(
    players,
    { cardInstances: instances, owners },
    definitions,
    fixture.setup === "four" ? { teams: { p1: "Dawn", p3: "Dawn", p2: "Dusk", p4: "Dusk" } } : {},
  );
  // Fixture placements are seed data; all interactions after mount use public actions.
  state.zoneOrder = {};
  for (const { id, zone } of placements) {
    const c = state.cards[id]!;
    c.zone = zone;
    c.locationId = c.ownerId;
    c.controllerId = c.ownerId;
    c.face = zone === "deck" || zone === "runeDeck" ? "down" : "up";
    (state.zoneOrder[c.ownerId + ":" + zone] ??= []).push(id);
  }
  manualState(state).preferences = Object.fromEntries(
    players.map((player) => [
      player,
      { stopAtBeginning: false, skipDraw: false, confirmHold: false, showXp: false },
    ]),
  );
  let seedSequence = 0;
  const apply = (operations: ManualOperation[], actorId = "p1") => {
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "tabletop",
      actorId,
      actionId: "seed-" + seedSequence++,
      at: 0,
      expectedRevision: manualState(state).revision,
      branchId: manualState(state).branchId,
      operations,
    });
  };
  if (fixture.setup === "peek")
    apply([{ kind: "inspect", id: "fixture-look", zone: "deck", edge: "top", count: 3 }]);
  if (["chain", "approved", "arrows"].includes(fixture.setup)) {
    apply([
      {
        kind: "chain_add",
        id: "fixture-spell",
        physicalCardId: "p1-spell",
        text: "Cleave · manually apply effects",
      },
    ]);
    if (fixture.setup === "approved")
      for (const actorId of players)
        apply([{ kind: "chain_approve", id: "fixture-spell", approved: true }], actorId);
    if (fixture.setup === "arrows")
      apply([{ kind: "arrow", id: "fixture-arrow", source: "fixture-spell", target: "p2-rival" }]);
  }
  if (fixture.setup === "annotations")
    apply([
      {
        kind: "annotate",
        cardId: "p1-unit",
        might: 0,
        buff: 2,
        damage: 1,
        labels: [{ text: "Shield", count: 2 }],
      },
    ]);
  if (fixture.setup === "linked")
    apply([
      {
        kind: "move",
        sources: [{ id: "p1-unit", zone: "base", locationId: "p1" }],
        zone: "banished",
        locationId: "p1",
        placement: "top",
        ready: true,
        hidden: false,
        keepAnnotations: false,
        linkSourceId: "p1-legend",
      },
    ]);
  if (["focus", "four"].includes(fixture.setup))
    apply([
      { kind: "focus", id: "fixture-focus", field: "play", command: "open", score: 0, draw: 0 },
    ]);
  if (fixture.setup === "pool")
    state.runePools = { p1: { energy: 2, power: { Fury: 1, Universal: 1 } } };
  if (fixture.setup === "turn") state.turn = { number: 1, actorId: "p1", startedAt: 0 };
  if (fixture.setup === "beginning") {
    apply([
      {
        kind: "preferences",
        stopAtBeginning: true,
        skipDraw: false,
        showXp: false,
        confirmHold: false,
      },
      {
        kind: "routine",
        id: "fixture-beginning",
        command: "start",
        channel: 2,
        draw: 1,
        holdPoints: 0,
        clearBuffs: false,
      },
    ]);
  }
  state.activity = [];
  assertTableIntegrity(state);
  return state;
}

/** Match submitted intent, not a fixture button or a label printed on screen. */
export function matchesManualFixture(
  fixture: ManualBrowserFixture,
  action: RiftboundClientMatchActionInputV1 | { type: "rewind" | "forward" | "recovery_response" },
) {
  const partial = (actual: unknown, expected: unknown): boolean => {
    if (expected !== null && typeof expected === "object")
      return (
        actual !== null &&
        typeof actual === "object" &&
        Object.entries(expected).every(([key, value]) => partial(Reflect.get(actual, key), value))
      );
    return actual === expected;
  };
  const matches = (value: object) =>
    partial(value, fixture.match.fields) &&
    Object.entries(fixture.match.minimumItems ?? {}).every(([key, count]) => {
      const items = Reflect.get(value, key);
      return count === undefined || (Array.isArray(items) && items.length >= count);
    });
  if (action.type === fixture.match.kind && matches(action)) return true;
  if (action.type === "tabletop")
    return action.operations.some((op) => op.kind === fixture.match.kind && matches(op));
  return false;
}

export interface ManualFixtureTransition {
  action: string;
  actor: string;
  matched: boolean;
  conserved: boolean;
  changes: { id: string; from?: string; to?: string; face?: string; rotation?: number }[];
}
export function describeManualFixtureTransition(
  fixture: ManualBrowserFixture,
  action: RiftboundClientMatchActionV1,
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
): ManualFixtureTransition {
  assertTableIntegrity(after);
  return {
    action:
      action.type === "tabletop" ? action.operations.map((op) => op.kind).join(", ") : action.type,
    actor: action.actorId,
    matched: matchesManualFixture(fixture, action),
    conserved: true,
    changes: Object.values(after.cards)
      .filter((c) => {
        const old = before.cards[c.id];
        return !old || old.zone !== c.zone || old.face !== c.face || old.rotation !== c.rotation;
      })
      .map((c) => ({
        id: c.id,
        from: before.cards[c.id]?.zone,
        to: c.zone,
        face: c.face,
        rotation: c.rotation,
      })),
  };
}
