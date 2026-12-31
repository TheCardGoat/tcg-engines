import { describe, expect, it } from "vitest";
import { buildCyberpunkInteractionView } from "@tcg/cyberpunk-server-adapter/interaction-protocol";
import { INTERACTION_PROTOCOL_VERSION, type EngineInteractionView } from "@tcg/protocol";
import { defOf, type ActiveEffect } from "@tcg/cyberpunk-engine";
import { viewerProjectionToMatchState } from "./live/liveState";

import { DEFAULT_SCENARIO, getScenario, P1, P2 } from "./fixtures/scenarios.js";
import {
  cyberpunkCardZoneToSimulatorZone,
  projectEntityForCard,
  projectEntityForAnimationEntity,
  projectSimulator,
  projectToHarnessFixture,
  type Side,
} from "./projectSimulator.js";

function buildOpeningFixture() {
  const engine = getScenario(DEFAULT_SCENARIO).build();
  const matchState = engine.getState();
  const interactionViews = {
    player: buildCyberpunkInteractionView({
      actorId: "player",
      stateVersion: matchState.ctx.stateID,
      prompt: engine.getPrompt(P1),
    }),
    opponent: buildCyberpunkInteractionView({
      actorId: "opponent",
      stateVersion: matchState.ctx.stateID,
      prompt: engine.getPrompt(P2),
    }),
  } as const;
  return { matchState, interactionViews };
}

describe("projectSimulator", () => {
  it("animates concealed cards absent from the viewer state as anonymous card backs", () => {
    const source = getScenario(DEFAULT_SCENARIO).build();
    const concealedId = String(source.getState().G.players[String(P2)]!.zones.deck[0]);
    const matchState = viewerProjectionToMatchState(source.getFilteredView(P1));
    expect(matchState.G.cardIndex[concealedId]).toBeUndefined();

    const visual = projectEntityForAnimationEntity(concealedId, matchState, "player", "hidden");
    expect(visual).toMatchObject({
      id: "hidden-card",
      kind: "card",
      face: "hidden",
    });
    expect(visual?.backImageUrl).toContain("card-back.webp");
    expect(JSON.stringify(visual)).not.toContain(concealedId);
    expect(projectEntityForAnimationEntity(concealedId, matchState, "player", "public")).toBeNull();
  });

  it("uses printed icon markers instead of executable trigger text in card details", () => {
    const engine = getScenario("retailGearLegendBench").build();
    const matchState = engine.getState();
    const placide = Object.values(matchState.G.cardIndex).find(
      (card) => defOf(card).slug === "placide-voodoo-sentinel",
    );
    expect(placide).toBeDefined();

    const entity = projectEntityForCard(String(placide!.instanceId), matchState, "player");
    expect(entity?.details?.rules).toContainEqual(
      expect.objectContaining({
        id: "printed-rules",
        text: "{Play} {Attack} You may discard 1 Program. If you do, bottom-deck a rival Unit.",
      }),
    );
    expect(entity?.details?.rules.some((rule) => rule.id.startsWith("ability:"))).toBe(false);
    expect(entity?.details?.rules).toContainEqual({
      id: "effective:blocker",
      kind: "ability",
      text: "{Blocker}",
    });
  });

  it("keeps printed keyword markers without duplicate keyword badges", () => {
    const matchState = getScenario("openingMain").build().getState();
    for (const [slug, marker] of [
      ["floor-it", "{Quick}"],
      ["secondhand-bombus", "{Blocker}"],
    ]) {
      const card = Object.values(matchState.G.cardIndex).find((card) => defOf(card).slug === slug);
      expect(card).toBeDefined();
      const rules =
        projectEntityForCard(String(card!.instanceId), matchState, "player")?.details?.rules ?? [];
      expect(rules.some((rule) => rule.text?.toLowerCase().includes(marker.toLowerCase()))).toBe(
        true,
      );
      expect(rules.filter((rule) => rule.kind === "keyword")).toEqual([]);
    }
  });

  it("projects the opening scenario into a shared fixture", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews,
      humanSide: "player" as Side,
    });

    expect(projection.table.seats).toHaveLength(2);
    expect(projection.table.zones.length).toBeGreaterThan(0);
    expect(projection.entities.length).toBeGreaterThan(0);
    expect(projection.boardLayout.sections.length).toBeGreaterThan(0);
  });

  it("produces a harness fixture with required metadata", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const fixture = projectToHarnessFixture({
      matchState,
      viewerSide: "player" as Side,
      interactionViews,
      humanSide: "player" as Side,
    });

    expect(fixture.gameSlug).toBe("cyberpunk");
    expect(fixture.table).toBeDefined();
    expect(fixture.entities).toBeDefined();
    expect(fixture.interactions).toBeDefined();
    expect(fixture.boardLayout).toBeDefined();
  });

  it("resolves a card entity from the engine card index", () => {
    const { matchState } = buildOpeningFixture();
    const firstCardId = Object.keys(matchState.G.cardIndex)[0];
    expect(firstCardId).toBeDefined();

    const entity = projectEntityForCard(firstCardId!, matchState, "player" as Side);
    expect(entity).not.toBeNull();
    expect(entity?.id).toBe(firstCardId);
    expect(entity?.kind).toMatch(/^(card|unit|leader)$/);
  });

  it("projects active seat from turn metadata", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews,
      humanSide: "player" as Side,
    });

    expect(projection.table.seats.map((s) => s.id)).toContain(projection.table.status.activeSeatId);
  });

  it("renders opponent private zones with hidden-backed entities for the viewer", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews,
      humanSide: "player" as Side,
    });

    const entityMap = new Map(projection.entities.map((e) => [e.id, e]));
    for (const zoneId of ["opp-hand", "opp-legendArea", "opp-eddieArea"]) {
      const zone = projection.table.zones.find((candidate) => candidate.id === zoneId);
      expect(zone?.visibility).toBe("private");
      expect(zone?.count).toBeGreaterThanOrEqual(0);
      // Hand and legend zone counts map directly to cards; eddies count is currency.
      if (zoneId !== "opp-eddieArea" && (zone?.count ?? 0) > 0) {
        expect(zone?.entityIds.length).toBeGreaterThan(0);
      }
      for (const entityId of zone?.entityIds ?? []) {
        const entity = entityMap.get(entityId);
        expect(entity).toBeDefined();
        // Hand and eddie cards are always hidden from the viewer.
        if (zoneId === "opp-hand" || zoneId === "opp-eddieArea") {
          expect(entity?.face).toBe("hidden");
        }
      }
    }
  });

  it("conceals a sold card as soon as it enters the Eddie area", () => {
    const engine = getScenario(DEFAULT_SCENARIO).build();
    const sellable = engine.getCardsInZone("hand", P1).find((card) => defOf(card).hasSellTag);
    expect(sellable).toBeDefined();
    engine.sellCard(sellable!, { as: P1 });

    const matchState = engine.getState();
    const eddieIds = matchState.G.players[P1]!.zones.eddieArea.map(String);
    expect(eddieIds.length).toBeGreaterThan(0);

    for (const cardId of eddieIds) {
      for (const viewer of ["player", "opponent"] as const) {
        const entity = projectEntityForCard(cardId, matchState, viewer as Side);
        expect(entity?.face).toBe("hidden");
        expect(entity?.imageUrl).toBeUndefined();
        expect(entity?.title).toBe("Hidden card");
      }
    }
  });

  it("links stack and gig layout blocks to projected zones", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews,
      humanSide: "player" as Side,
    });

    const blocks = projection.boardLayout.sections.flatMap((section) => section.blocks);
    for (const blockId of ["opp-deck", "opp-trash", "p-deck", "p-trash", "p-gig-dice"]) {
      const block = blocks.find((candidate) => candidate.id === blockId);
      expect(block?.zoneId).toBeDefined();
      expect(block?.value).toBeUndefined();
    }
  });

  it("uses player ids consistently for seats and zone ownership", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews,
      humanSide: "player" as Side,
    });

    expect(projection.table.seats.map((seat) => seat.id).sort()).toEqual([P1, P2].sort());
    expect(projection.table.zones.find((zone) => zone.id === "p-hand")?.ownerId).toBe(P1);
  });

  it("projects source-aware mustAttack effects onto the target entity", () => {
    const engine = getScenario("unitWelcomeToNightCityRetailMoxIncitersMustAttack").build();
    const source = engine.getCardsInZone("hand", P1)[0]!;
    const target = engine.getCardsInZone("field", P2)[0]!;
    const matchState = engine.getState();
    matchState.G.activeEffects.push({
      id: "test-must-attack",
      sourceCardId: source.instanceId,
      targetCardId: target.instanceId,
      kind: "grantRule",
      rule: "mustAttack",
      duration: "untilSourceNextTurn",
      expiresAtStartOfTurnForPlayerId: P1,
      origin: "imperative",
      abilityIndex: 1,
    } satisfies ActiveEffect);

    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews: {},
      humanSide: "player" as Side,
    });

    const entity = projection.entities.find((candidate) => candidate.id === target.instanceId);
    expect(
      entity?.decorations?.some(
        (decoration) =>
          decoration.content.kind === "icon" && decoration.content.token === "mustAttack",
      ),
    ).toBe(true);
    expect(entity?.activeEffects).toContainEqual(
      expect.objectContaining({
        id: "test-must-attack",
        targetKind: "entity",
        targetId: target.instanceId,
        sourceEntityId: source.instanceId,
        sourceLabel: "Mox Inciters",
        rule: "mustAttack",
      }),
    );
  });

  it("projects player-scoped active effects onto seats", () => {
    const { matchState } = buildOpeningFixture();
    const source = Object.values(matchState.G.cardIndex)[0]!;
    matchState.G.activeEffects.push({
      id: "test-player-effect",
      sourceCardId: source.instanceId,
      targetCardId: source.instanceId,
      kind: "costModifier",
      playerId: P1,
      duration: "turn",
      origin: "imperative",
      abilityIndex: 0,
    } satisfies ActiveEffect);

    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews: {},
      humanSide: "player" as Side,
    });

    const playerSeat = projection.table.seats.find((seat) => seat.id === P1);
    const sourceDefinition = defOf(source);
    expect(playerSeat?.activeEffects).toContainEqual(
      expect.objectContaining({
        id: "test-player-effect",
        targetKind: "seat",
        targetId: P1,
        sourceEntityId: source.instanceId,
        sourceLabel: sourceDefinition.displayName ?? sourceDefinition.name,
        kind: "costModifier",
      }),
    );

    const sourceEntity = projection.entities.find((entity) => entity.id === source.instanceId);
    expect(
      (sourceEntity?.activeEffects ?? []).some((effect) => effect.id === "test-player-effect"),
    ).toBe(false);
  });

  it("keeps animation zone descriptors aligned with projected zone roles", () => {
    expect(cyberpunkCardZoneToSimulatorZone("resolving", "player")).toMatchObject({
      id: "p-resolving",
      role: "custom",
      visibility: "public",
    });
    expect(cyberpunkCardZoneToSimulatorZone("legendArea", "player").role).toBe("leader");
    expect(cyberpunkCardZoneToSimulatorZone("gigArea", "player").role).toBe("score");
  });

  it("omits multi-required-input actions the shared interaction model cannot submit", () => {
    const { matchState, interactionViews } = buildOpeningFixture();
    const multiInputView: EngineInteractionView = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      gameSlug: "cyberpunk",
      actorId: P1,
      stateVersion: matchState.ctx.stateID,
      status: "ready",
      actions: [
        {
          id: "customMultiInput",
          requestId: "request-1",
          intent: "custom",
          text: { key: "Custom" },
          enabled: true,
          inputs: [
            {
              id: "first",
              kind: "entity-selection",
              entityKinds: ["card"],
              role: "source",
              text: { key: "First" },
              min: 1,
              max: 1,
              ordered: false,
              candidates: [
                { entity: { kind: "card", instanceId: "first", ownerId: P1 }, enabled: true },
              ],
            },
            {
              id: "second",
              kind: "entity-selection",
              entityKinds: ["card"],
              role: "target",
              text: { key: "Second" },
              min: 1,
              max: 1,
              ordered: false,
              candidates: [
                { entity: { kind: "card", instanceId: "second", ownerId: P2 }, enabled: true },
              ],
            },
          ],
        },
      ],
    };

    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews: { ...interactionViews, player: multiInputView },
      humanSide: "player" as Side,
    });

    expect(projection.interactions).toHaveLength(0);
  });

  it("does not project an ordinary attacker against a ready Unit when only another attacker has permission", () => {
    const engine = getScenario("retailWtnc22CombatStealQa").build();
    const matchState = engine.getState();
    const [permittedAttacker, ordinaryAttacker] = engine.getCardsInZone("field", P1);
    const readyDefender = engine
      .getCardsInZone("field", P2)
      .find((card) => defOf(card).displayName === "Corpo Security");
    expect(permittedAttacker).toBeDefined();
    expect(ordinaryAttacker).toBeDefined();
    expect(readyDefender).toBeDefined();
    readyDefender!.meta.spent = false;
    matchState.G.activeEffects.push({
      id: "ready-unit-permission",
      sourceCardId: permittedAttacker!.instanceId,
      targetCardId: permittedAttacker!.instanceId,
      kind: "grantRule",
      rule: "canAttackReadyUnits",
      duration: "turn",
      origin: "imperative",
      abilityIndex: 0,
    } satisfies ActiveEffect);

    const view: EngineInteractionView = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      gameSlug: "cyberpunk",
      actorId: P1,
      stateVersion: matchState.ctx.stateID,
      status: "ready",
      actions: [
        {
          id: "attackUnit",
          requestId: "attack-ready-unit",
          intent: "attack",
          text: { key: "Attack a Unit" },
          enabled: true,
          inputs: [
            {
              id: "attackerId",
              kind: "entity-selection",
              entityKinds: ["card"],
              role: "from",
              text: { key: "Attacker" },
              min: 1,
              max: 1,
              ordered: false,
              candidates: [permittedAttacker!, ordinaryAttacker!].map((card) => ({
                entity: { kind: "card", instanceId: card.instanceId, ownerId: P1 },
                enabled: true,
              })),
            },
            {
              id: "defenderId",
              kind: "entity-selection",
              entityKinds: ["card"],
              role: "to",
              text: { key: "Defender" },
              min: 1,
              max: 1,
              ordered: false,
              candidates: [
                {
                  entity: { kind: "card", instanceId: readyDefender!.instanceId, ownerId: P2 },
                  enabled: true,
                },
              ],
            },
          ],
        },
      ],
    };

    const projection = projectSimulator({
      matchState,
      viewerSide: "player" as Side,
      interactionViews: { player: view },
      humanSide: "player" as Side,
    });
    const interaction = projection.interactions.find((candidate) => candidate.id === "attackUnit");
    expect(interaction?.input.candidateEntityIds).toEqual([
      `${permittedAttacker!.instanceId}->${readyDefender!.instanceId}`,
    ]);
  });
});
