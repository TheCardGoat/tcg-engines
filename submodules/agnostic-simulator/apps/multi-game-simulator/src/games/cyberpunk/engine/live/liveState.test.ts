import { describe, expect, test } from "vitest";
import {
  CyberpunkTestEngine,
  applyOpeningHand,
  defOf,
  getEffectivePower,
  clearCardRegistry,
  getCardRegistry,
  setCardRegistry,
  type FilteredCardView,
} from "@tcg/cyberpunk-engine";
import { VIEWER_UNKNOWN_CARD_DEFINITION_ID } from "./viewerPlaceholders";
import {
  welcomeToNightCityRetailFloorIt,
  welcomeToNightCityRetailSwordwiseHuscle,
  welcomeToNightCityRetailFieldOperator,
  welcomeToNightCityRetailMandibularUpgrade,
} from "@tcg/cyberpunk-cards";

import { DEFAULT_SCENARIO, P1, P2, getScenario } from "../fixtures/scenarios";
import {
  createLiveMatchViewerEngine,
  isFilteredMatchView,
  viewerProjectionToMatchState,
} from "./liveState";
import { visibleDeckCount } from "../zoneViews";

describe("Cyberpunk live viewer projections", () => {
  test.each(["gigArea", "fixerArea"] as const)(
    "does not rehydrate a %s die as a card from a card zone or prompt",
    (zone) => {
      const source = getScenario("fightResultBeforeDefeats").build();
      const projection = source.getFilteredView(P2);
      const choice = projection.prompt.choice;
      if (choice?.type !== "scry") throw new Error("Expected River scry");
      const revealed = choice.payload.revealedCards?.[0];
      if (!revealed) throw new Error("Expected a revealed card");
      const die: FilteredCardView = {
        ...revealed,
        instanceId: "projected-die",
        definitionId: "d6",
        zone,
        power: 4,
      };
      const player = projection.players[String(P2)]!;
      player.zones[zone] = [die];
      // A generic projection entry can carry either a card or a die. Even
      // malformed card lists must not register that die in the card index.
      player.zones.trash = [die];
      choice.payload.revealedCards = [...(choice.payload.revealedCards ?? []), die];

      const state = viewerProjectionToMatchState(projection);
      expect(state.G.gigDice[die.instanceId]).toMatchObject({
        dieType: "d6",
        faceValue: 4,
        location: zone,
        ownerId: P2,
      });
      expect(state.G.players[String(P2)]![zone]).toContain(die.instanceId);
      expect(state.G.cardIndex[die.instanceId]).toBeUndefined();
      expect(state.G.players[String(P2)]!.zones.trash).not.toContain(die.instanceId);
      expect(state.G.cardIndex[revealed.instanceId]?.definitionId).toBe(revealed.definitionId);
    },
  );

  test("shows both card and delayed effects after hydrating a live order choice", () => {
    const source = getScenario("pendingFightEffectOrder").build();
    const viewer = createLiveMatchViewerEngine(source.getFilteredView(P1), "pending-fight-order");
    const choice = viewer.getPrompt(P1).choice;
    expect(choice?.type).toBe("chooseTrigger");
    if (choice?.type !== "chooseTrigger") throw new Error("Expected fight effect order");
    expect(choice.payload.options.map((option) => option.cardName).sort()).toEqual([
      "Maelstrom Zealots",
      "Safety Override",
    ]);
    expect(choice.payload.options.every((option) => option.abilityText.length > 0)).toBe(true);
  });

  test("preserves a fight result and its authoritative rival", () => {
    const source = CyberpunkTestEngine.createWithFixture(
      { field: [{ card: welcomeToNightCityRetailSwordwiseHuscle, spent: false, hasLag: false }] },
      { field: [{ card: welcomeToNightCityRetailFieldOperator, spent: true, hasLag: false }] },
    );
    source.attackUnit(
      welcomeToNightCityRetailSwordwiseHuscle,
      welcomeToNightCityRetailFieldOperator,
      { as: P1 },
    );
    source.resolveAttack({ as: P1 });
    source.resolveAttack({ as: P2, pass: true });
    source.resolveAttack({ as: P1 });
    const projection = source.getFilteredView(P2);
    expect(projection.attackState?.step).toBe("fightResult");
    const state = viewerProjectionToMatchState(projection, "fight-result-projection");
    expect(state.G.attackState).toEqual(projection.attackState);
    expect(state.G.attackState).not.toBe(projection.attackState);
    expect(state.G.attackState?.rivalId).toBe(P2);
  });

  test("preserves River choice IDs after the fight has completed", () => {
    const source = getScenario("fightResultBeforeDefeats").build();
    const projection = source.getFilteredView(P2);
    expect(projection.attackState).toBeNull();
    expect(projection.prompt.choice?.type).toBe("scry");
    const state = viewerProjectionToMatchState(projection, "fight-result-projection");
    expect(state.G.attackState).toEqual(projection.attackState);
    expect(state.G.turnMetadata.pendingChoice).toBeUndefined();
    // Private resolution context belongs to the server. The public prompt
    // carries the complete selectable IDs for the chooser instead.
    const choice = projection.prompt.choice;
    if (choice?.type !== "scry") throw new Error("Expected River scry");
    expect(choice.payload.destinations[0].eligibleCardIds).toEqual(choice.payload.revealedCardIds);
  });

  test.each(["cold", "unrelated"])(
    "hydrates bootstrap without a preinstalled catalog (%s)",
    (mode) => {
      const source = getScenario(DEFAULT_SCENARIO).build();
      const projection = source.getFilteredView(P1);
      if (mode === "cold") clearCardRegistry();
      else setCardRegistry({ get: () => undefined, *entries() {}, size: 0 });
      const state = viewerProjectionToMatchState(projection, "cold-bootstrap");
      expect(state.ctx.stateID).toBe(projection.stateID);
      expect(createLiveMatchViewerEngine(state).getState().ctx.stateID).toBe(projection.stateID);
    },
  );

  test("hydrates the renderer from a viewer-safe server projection", () => {
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    const expectedOwnHand = projection.players[String(P1)]?.zones.hand;
    const expectedRivalHand = projection.players[String(P2)]?.zones.hand;

    expect(isFilteredMatchView(projection)).toBe(true);
    expect(Array.isArray(expectedOwnHand)).toBe(true);
    expect(typeof expectedRivalHand).toBe("number");

    const state = viewerProjectionToMatchState(projection, "match-projection-test");
    expect(state.ctx.matchId).toBe("match-projection-test");
    expect(state.ctx.stateID).toBe(projection.stateID);
    expect(state.G.overtime).toBe(projection.overtimeActive);
    expect(state.G.turnMetadata.previousTurnBeganWithEmptyFixer).toBe(
      projection.previousTurnBeganWithEmptyFixer,
    );
    expect(state.G.turnMetadata.turnBeganWithEmptyFixer).toBe(projection.turnBeganWithEmptyFixer);
    expect(state.G.players[String(P1)]?.zones.hand).toHaveLength(
      Array.isArray(expectedOwnHand) ? expectedOwnHand.length : 0,
    );
    expect(state.G.players[String(P2)]?.zones.hand).toHaveLength(
      typeof expectedRivalHand === "number" ? expectedRivalHand : 0,
    );

    const viewer = createLiveMatchViewerEngine(projection, "match-projection-test");
    expect(viewer.getState().ctx.stateID).toBe(projection.stateID);
    expect(viewer.getState().G.turnMetadata.activePlayerId).toBe(projection.activePlayerId);
  });

  test("does not turn a concealed pre-choice deck into a face-down opening hand", () => {
    const source = CyberpunkTestEngine.createWithFixture(
      {},
      {},
      { skipSetup: false, autoChooseFirstPlayer: false, seed: "live-opening-concealed" },
    );
    const pending = source.getState().G.turnMetadata.pendingChoice;
    expect(pending?.type).toBe("chooseFirstPlayer");
    if (pending?.type !== "chooseFirstPlayer") throw new Error("expected chooseFirstPlayer");

    const projection = source.getFilteredView(pending.chooserId);
    const viewer = createLiveMatchViewerEngine(projection, "live-opening-concealed");
    const hydrated = viewer.getState();
    expect(hydrated.G.turnMetadata.pendingChoice?.type).toBe("chooseFirstPlayer");
    expect(hydrated.ctx.stateID).toBe(projection.stateID);
    for (const playerId of hydrated.ctx.playerIds) {
      const player = hydrated.G.players[String(playerId)]!;
      expect(player.zones.hand).toHaveLength(0);
      expect(player.zones.deck).toHaveLength(0);
      const projectedDeck = projection.players[String(playerId)]?.zones.deck;
      expect(typeof projectedDeck).toBe("number");
      expect((projectedDeck as number) > 0).toBe(true);
      expect(visibleDeckCount(player.zones.deck.length, projectedDeck)).toBe(projectedDeck);
    }
    expect(
      Object.values(hydrated.G.cardIndex).some(
        (card) => card.zone === "deck" && card.definitionId === VIEWER_UNKNOWN_CARD_DEFINITION_ID,
      ),
    ).toBe(false);

    const before = hydrated.ctx.playerIds.map((id) => ({
      hand: [...hydrated.G.players[id]!.zones.hand],
      deck: [...hydrated.G.players[id]!.zones.deck],
    }));
    applyOpeningHand(hydrated, pending.chooserId);
    expect(
      hydrated.ctx.playerIds.map((id) => ({
        hand: [...hydrated.G.players[id]!.zones.hand],
        deck: [...hydrated.G.players[id]!.zones.deck],
      })),
    ).toEqual(before);
  });

  test("keeps the chooser's real hand after they decide to go first", () => {
    const source = CyberpunkTestEngine.createWithFixture(
      {},
      {},
      { skipSetup: false, autoChooseFirstPlayer: false, seed: "live-opening-go-first" },
    );
    const pending = source.getState().G.turnMetadata.pendingChoice;
    if (pending?.type !== "chooseFirstPlayer") throw new Error("expected chooseFirstPlayer");
    const chooser = pending.chooserId;
    source.resolveFirstPlayer(true, { as: chooser });

    const projection = source.getFilteredView(chooser);
    const projectedHand = projection.players[String(chooser)]?.zones.hand;
    expect(Array.isArray(projectedHand)).toBe(true);
    if (!Array.isArray(projectedHand)) return;

    const rivalId = source.getOpponentOf(chooser);
    expect(typeof projection.players[String(rivalId)]?.zones.hand).toBe("number");
    expect(projection.players[String(rivalId)]?.zones.hand).toBe(6);

    const viewer = createLiveMatchViewerEngine(projection, "live-opening-go-first");
    const hand = viewer.getState().G.players[String(chooser)]?.zones.hand ?? [];
    expect(hand).toHaveLength(6);
    expect(viewer.getState().ctx.stateID).toBe(projection.stateID);
    for (const cardId of hand) {
      const card = viewer.getState().G.cardIndex[String(cardId)];
      expect(card?.definitionId).not.toBe(VIEWER_UNKNOWN_CARD_DEFINITION_ID);
      expect(card?.definitionId.length).toBeGreaterThan(0);
      expect(card?.definitionId.startsWith("viewer:")).toBe(false);
      expect(card?.meta.faceDown).toBe(false);
    }
    const dealt = hand.map(String);
    applyOpeningHand(viewer.getState(), chooser);
    expect((viewer.getState().G.players[String(chooser)]?.zones.hand ?? []).map(String)).toEqual(
      dealt,
    );
  });

  test("keeps the rival as first player when the viewer chooses to go second", () => {
    const source = CyberpunkTestEngine.createWithFixture(
      {},
      {},
      { skipSetup: false, autoChooseFirstPlayer: false, seed: "live-opening-go-second" },
    );
    const pending = source.getState().G.turnMetadata.pendingChoice;
    if (pending?.type !== "chooseFirstPlayer") throw new Error("expected chooseFirstPlayer");
    const chooser = pending.chooserId;
    const rivalId = source.getOpponentOf(chooser);
    source.resolveFirstPlayer(false, { as: chooser });

    const projection = source.getFilteredView(chooser);
    expect(projection.players[String(chooser)]?.firstPlayer).toBe(false);
    expect(projection.players[String(rivalId)]?.firstPlayer).toBe(true);

    const viewer = createLiveMatchViewerEngine(projection, "live-opening-go-second");
    const state = viewer.getState();
    expect(state.G.turnMetadata.activePlayerId).toBe(rivalId);
    expect(state.G.players[String(chooser)]?.firstPlayer).toBe(false);
    expect(state.G.players[String(rivalId)]?.firstPlayer).toBe(true);
  });

  test("preserves public Eddie orientation and turn-scoped action flags", () => {
    const source = CyberpunkTestEngine.createWithFixture({
      hand: [welcomeToNightCityRetailFloorIt],
      eddies: 0,
    });
    source.sellCard(welcomeToNightCityRetailFloorIt, { as: P1 });
    const faceDownLegend = source.getFaceDownLegends(P1)[0];
    if (!faceDownLegend) throw new Error("Expected a face-down Legend fixture.");
    source.callLegend(faceDownLegend, { as: P1 });

    const sourcePlayer = source.getState().G.players[String(P1)];
    const sourceEddie = source.getCardsInZone("eddieArea", P1)[0];
    expect(sourcePlayer).toMatchObject({
      soldThisTurn: true,
      calledLegendThisTurn: true,
      calledLegendThisRivalTurn: false,
    });
    expect(sourceEddie?.meta.spent).toBe(true);

    const projection = source.getFilteredView(P1);
    const projectedPlayer = projection.players[String(P1)];
    const projectedEddies = projectedPlayer?.zones.eddieArea;
    expect(projectedPlayer).toMatchObject({
      soldThisTurn: true,
      calledLegendThisTurn: true,
      calledLegendThisRivalTurn: false,
    });
    expect(Array.isArray(projectedEddies)).toBe(true);
    expect(Array.isArray(projectedEddies) ? projectedEddies[0] : null).toMatchObject({
      cardName: "Floor It",
      faceDown: true,
      revealed: true,
      spent: true,
    });

    const hydrated = viewerProjectionToMatchState(projection, "spent-eddie-projection-test");
    const hydratedPlayer = hydrated.G.players[String(P1)];
    const hydratedEddieId = hydratedPlayer?.zones.eddieArea[0];
    expect(hydratedPlayer).toMatchObject({
      soldThisTurn: true,
      calledLegendThisTurn: true,
      calledLegendThisRivalTurn: false,
    });
    expect(hydratedEddieId).toBeDefined();
    expect(hydrated.G.cardIndex[String(hydratedEddieId)]?.meta).toMatchObject({
      faceDown: true,
      revealed: true,
      spent: true,
    });
  });

  test("keeps a sold card public across undo and sell again, then uses unknown next turn", () => {
    const source = CyberpunkTestEngine.createWithFixture({
      hand: [welcomeToNightCityRetailMandibularUpgrade],
      eddies: 0,
    });
    const mandibular = source.getCardsInZone("hand", P1)[0];
    expect(mandibular).toBeDefined();
    const firstSell = source.sellCard(mandibular!, { as: P1 });
    expect(firstSell.moveLogs.find((log) => log.type === "sellCard")).toMatchObject({
      cardName: "Mandibular Upgrade",
    });

    const soldViewer = createLiveMatchViewerEngine(
      source.getFilteredView(P2),
      "sold-mandibular-projection-test",
    );
    const soldId = soldViewer.getState().G.players[String(P1)]?.zones.eddieArea[0];
    const soldCard = soldViewer.getState().G.cardIndex[String(soldId)];
    expect(defOf(soldCard).displayName).toBe("Mandibular Upgrade");
    expect(defOf(soldCard).displayName).not.toBe("Animals Wrecker");
    expect(soldCard?.meta).toMatchObject({ faceDown: true, revealed: true });

    expect(source.undo()).toBe(true);
    const undoneViewer = createLiveMatchViewerEngine(
      source.getFilteredView(P1),
      "undone-mandibular-projection-test",
    );
    const restoredId = undoneViewer.getState().G.players[String(P1)]?.zones.hand[0];
    const restoredCard = undoneViewer.getState().G.cardIndex[String(restoredId)];
    expect(defOf(restoredCard).displayName).toBe("Mandibular Upgrade");

    const secondSell = source.sellCard(mandibular!, { as: P1 });
    expect(secondSell.moveLogs.find((log) => log.type === "sellCard")).toMatchObject({
      cardName: "Mandibular Upgrade",
    });
    const soldAgainViewer = createLiveMatchViewerEngine(
      source.getFilteredView(P2),
      "sold-again-mandibular-projection-test",
    );
    const soldAgainId = soldAgainViewer.getState().G.players[String(P1)]?.zones.eddieArea[0];
    const soldAgainCard = soldAgainViewer.getState().G.cardIndex[String(soldAgainId)];
    expect(defOf(soldAgainCard).displayName).toBe("Mandibular Upgrade");
    expect(soldAgainCard?.meta).toMatchObject({ faceDown: true, revealed: true });

    source.completeTurn({ as: P1 });
    const nextTurnViewer = createLiveMatchViewerEngine(
      source.getFilteredView(P2),
      "next-turn-mandibular-projection-test",
    );
    const hiddenId = nextTurnViewer.getState().G.players[String(P1)]?.zones.eddieArea[0];
    const hiddenCard = nextTurnViewer.getState().G.cardIndex[String(hiddenId)];
    expect(defOf(hiddenCard).displayName).toBe("Unknown Card");
    expect(defOf(hiddenCard).displayName).not.toBe("Animals Wrecker");
  });

  test("does not count equipped Gear power twice when hydrating projected effective power", () => {
    const source = getScenario("legendVStreetkidEquippedPower").build();
    const projection = source.getFilteredView(P1);
    const projectedField = projection.players[String(P1)]?.zones.field;
    expect(Array.isArray(projectedField)).toBe(true);
    const projectedV = Array.isArray(projectedField)
      ? projectedField.find((card) => card.cardName === "V")
      : undefined;
    expect(projectedV).toMatchObject({
      power: 6,
      effectivePower: 8,
    });
    if (!projectedV) throw new Error("Expected projected V: Streetkid in the field.");
    expect(projectedV.attachedGearIds).toHaveLength(1);

    const state = viewerProjectionToMatchState(projection, "equipped-power-projection-test");
    const hydratedV = state.G.cardIndex[projectedV.instanceId];
    expect(hydratedV?.meta.powerModifier).toBe(0);
    expect(getEffectivePower(state, projectedV.instanceId)).toBe(8);
  });

  test("registers searchDeck-revealed deck cards so choice surfaces resolve them", () => {
    // Real searchDeck prompt: Three Mouths, One Desire reveals the top 3 deck
    // cards, which the zone projection collapses to a count for their owner.
    // Regression: the projection must rehydrate those prompt-embedded views
    // into cardIndex even though no zone array carries them.
    const source = getScenario("retailReleaseSep2026ScrapedCardsQa").build();
    const state = source.getState();
    const threeMouthsId = (state.G.players[String(P1)]?.zones.hand ?? []).find((instanceId) => {
      const instance = state.G.cardIndex[instanceId];
      return defOf(instance).slug === "three-mouths-one-desire";
    });
    expect(threeMouthsId).toBeDefined();
    source.asPlayerOne().playCard(threeMouthsId!);

    const projection = source.getFilteredView(P1);
    const ownZones = projection.players[String(P1)]?.zones;
    expect(typeof ownZones?.deck).toBe("number");

    const choice = projection.prompt.choice;
    expect(choice?.type).toBe("scry");
    if (choice?.type !== "scry") return;
    const revealed = choice.payload.revealedCards;
    expect(revealed).toHaveLength(3);

    // The revealed cards live inside the count-collapsed deck: no projected
    // zone array carries them, so the zone walk alone cannot register them.
    for (const player of Object.values(projection.players)) {
      for (const zone of Object.values(player.zones)) {
        if (!Array.isArray(zone)) continue;
        const zoneIds = new Set(zone.map((card) => String(card.instanceId)));
        for (const card of revealed) {
          expect(zoneIds.has(String(card.instanceId))).toBe(false);
        }
      }
    }

    const projected = viewerProjectionToMatchState(projection, "match-deck-reveal-test");
    for (const card of revealed) {
      const instance = projected.G.cardIndex[String(card.instanceId)];
      expect(instance, `deck card ${card.instanceId} missing from cardIndex`).toBeDefined();
      expect(instance.definitionId).toBe(card.definitionId);
      expect(defOf(instance).name).toBeTruthy();
    }
  });

  test("hydrates pendingChoice from the prompt so board target clicks select", () => {
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    const fieldCards = projection.players[String(P1)]?.zones.field;
    expect(Array.isArray(fieldCards)).toBe(true);
    const targetId = String((fieldCards as FilteredCardView[])[0]!.instanceId);

    projection.prompt = {
      ...projection.prompt,
      status: "choice",
      choice: {
        type: "chooseTarget",
        chooserId: String(P1),
        payload: {
          type: "effectTarget",
          targetKind: "card",
          min: 1,
          max: 1,
          eligibleIds: [targetId],
          cards: [],
        },
      },
    };

    const state = viewerProjectionToMatchState(projection, "match-choice-test");
    const choice = state.G.turnMetadata.pendingChoice;
    expect(choice?.type).toBe("chooseTarget");
    if (choice?.type !== "chooseTarget") return;
    expect(String(choice.chooserId)).toBe(String(P1));
    expect(choice.payload.type).toBe("effectTarget");
    expect(choice.payload.targetKind).toBe("card");
    expect(choice.payload.min).toBe(1);
    expect(choice.payload.max).toBe(1);
    expect(choice.payload.eligibleIds?.map(String)).toEqual([targetId]);
  });

  test("hydrates a defeat-redirect prompt without fabricating an empty player id", () => {
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    const ownField = projection.players[String(P1)]?.zones.field;
    expect(Array.isArray(ownField)).toBe(true);
    const [protectedCard, replacementCard] = ownField as FilteredCardView[];
    expect(protectedCard).toBeDefined();
    expect(replacementCard).toBeDefined();

    projection.prompt = {
      ...projection.prompt,
      status: "choice",
      choice: {
        type: "redirectDefeat",
        chooserId: String(P1),
        payload: {
          protectedCardId: String(protectedCard!.instanceId),
          replacementCardId: String(replacementCard!.instanceId),
          cost: 1,
          fightPlayerId: String(P2),
        },
      },
    };

    const state = viewerProjectionToMatchState(projection, "match-redirect-defeat-test");
    const choice = state.G.turnMetadata.pendingChoice;
    expect(choice?.type).toBe("redirectDefeat");
    if (choice?.type !== "redirectDefeat") return;
    expect(choice.payload.continuation.kind).toBe("fight");
    if (choice.payload.continuation.kind === "fight") {
      expect(String(choice.payload.continuation.fightPlayerId)).toBe(String(P2));
    }
  });

  test("leaves pendingChoice unset when the prompt carries no choice", () => {
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    projection.prompt = { ...projection.prompt, status: "action", choice: null };

    const state = viewerProjectionToMatchState(projection, "match-no-choice-test");
    expect(state.G.turnMetadata.pendingChoice).toBeUndefined();
  });

  test("hydrates rival face-down legends with a legend-type placeholder so they render the legend card back", () => {
    // While a rival legend is still face-down, the server redacts it to
    // definitionId "" / type null (see filterZoneCards in the engine view
    // filter). The legend zone is public knowledge, so the viewer's
    // placeholder must still resolve to a legend-type definition — otherwise
    // CardImage falls back to the generic card back instead of the legend one.
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    const rivalLegends = projection.players[String(P2)]?.zones.legendArea;
    expect(Array.isArray(rivalLegends)).toBe(true);
    const redactedLegend: FilteredCardView = {
      instanceId: "ci_redacted-rival-legend" as FilteredCardView["instanceId"],
      definitionId: "",
      cardName: null,
      zone: "legendArea",
      faceDown: true,
      revealed: false,
      spent: false,
      damage: 0,
      power: 0,
      effectivePower: 0,
      cost: null,
      effectiveCost: null,
      costEffects: [],
      activeEffects: [],
      type: null,
      classifications: [],
      hasSellTag: false,
      attachedGearIds: [],
      attachedToId: null,
      hasLag: false,
      hasAttackedThisTurn: false,
      hasStolenGigThisTurn: false,
      grantedRules: [],
      keywords: [],
      triggerHints: [],
      abilityHints: [],
    };
    projection.players[String(P2)]!.zones.legendArea = [redactedLegend];

    const state = createLiveMatchViewerEngine(projection, "match-legend-back-test").getState();
    const instance = state.G.cardIndex[String(redactedLegend.instanceId)];
    expect(instance, "redacted rival legend missing from cardIndex").toBeDefined();
    expect(defOf(instance).type).toBe("legend");
  });

  test("renders a face-up card without a definitionId as unknown instead of a real card", () => {
    // Regression (live-lobby "Animals Wrecker" report): missing identity must
    // fail closed to an honest placeholder, never a plausible catalog card.
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    const ownHand = projection.players[String(P1)]?.zones.hand;
    expect(Array.isArray(ownHand)).toBe(true);

    const corruptFaceUpCard: FilteredCardView = {
      ...(Array.isArray(ownHand) ? ownHand[0]! : ({} as FilteredCardView)),
      instanceId: "ci_corrupt-face-up" as FilteredCardView["instanceId"],
      definitionId: "",
      cardName: null,
      faceDown: false,
      revealed: false,
    };
    projection.players[String(P1)]!.zones.hand = [corruptFaceUpCard];

    const viewer = createLiveMatchViewerEngine(projection, "match-corrupt-face-up-test");
    const instance = viewer.getState().G.cardIndex[String(corruptFaceUpCard.instanceId)];
    expect(defOf(instance).displayName).toBe("Unknown Card");
    expect(defOf(instance).displayName).not.toBe("Animals Wrecker");
  });

  test("a count-collapsed deck stays a count the opening deal cannot draw", () => {
    const source = getScenario(DEFAULT_SCENARIO).build();
    const projection = source.getFilteredView(P1);
    const ownDeckCount = projection.players[String(P1)]?.zones.deck;
    expect(typeof ownDeckCount).toBe("number");
    expect((ownDeckCount as number) > 0).toBe(true);

    // A fresh live route hydrates this projection before the viewer engine
    // installs its production catalog. Projection must use its explicit
    // catalog dependency without reading or mutating the ambient registry.
    const previousCatalog = getCardRegistry();
    clearCardRegistry();

    try {
      const state = viewerProjectionToMatchState(projection, "match-hidden-deck-test");
      const deck = state.G.players[String(P1)]?.zones.deck ?? [];
      expect(deck).toHaveLength(0);
      expect(visibleDeckCount(deck.length, ownDeckCount)).toBe(ownDeckCount);
      expect(
        Object.values(state.G.cardIndex).some(
          (card) => card.zone === "deck" && card.definitionId === VIEWER_UNKNOWN_CARD_DEFINITION_ID,
        ),
      ).toBe(false);
      const deckBefore = [...deck];
      const handBefore = [...(state.G.players[String(P1)]?.zones.hand ?? [])];
      applyOpeningHand(state, P1);
      expect(state.G.players[String(P1)]?.zones.deck ?? []).toEqual(deckBefore);
      expect(state.G.players[String(P1)]?.zones.hand ?? []).toEqual(handBefore);
      expect(() => getCardRegistry()).toThrow(/Card registry not initialized/);
    } finally {
      setCardRegistry(previousCatalog);
    }
  });
});
