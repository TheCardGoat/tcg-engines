import { describe, expect, it } from "vite-plus/test";
import {
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailFieldOperator,
  welcomeToNightCityRetailFoolOnTheHill,
  welcomeToNightCityRetailRidingNomad,
  welcomeToNightCityRetailSketchyRipper,
} from "@tcg/cyberpunk-cards";
import { enMessages, formatActionLog } from "../../logging/index.ts";
import { stripPrivateFields } from "../../logging/private-field.ts";
import { CyberpunkTestEngine, P1, P2 } from "../../testing/index.ts";

describe("Fool on the Hill", () => {
  it("is cataloged from the official retail printing", () => {
    expect(welcomeToNightCityRetailFoolOnTheHill).toMatchObject({
      id: "c5d2fed1-1470-4ac5-9f84-bf66705901ce",
      canonicalId: "fool-on-the-hill",
      slug: "fool-on-the-hill",
      name: "Fool on the Hill",
      displayName: "Fool on the Hill",
      type: "program",
      color: "green",
      classifications: ["Merc"],
      set: {
        code: "welcometonightcityretail",
        name: "Welcome to Night City — Retail",
      },
      printNumber: "099",
      rarity: "Rare",
      legality: "legal",
      hasSellTag: true,
      ram: 3,
      timingTriggers: ["play"],
      cost: 2,
      power: null,
      rulesText:
        "Reveal the top 2 cards of your deck. A Rival chooses whether you add them to your hand or trash them. If you trash them, draw 2.",
      reminderText: ["Discard programs after they resolve."],
    });
    expect(welcomeToNightCityRetailFoolOnTheHill.printings).toEqual([
      {
        id: "7751b719-978b-44b1-a82f-b2881d3a416e",
        artId: "7751b719-978b-44b1-a82f-b2881d3a416e",
        collectorNumber: "099",
        setCode: "welcometonightcityretail",
        rarity: "Rare",
        imageUrl: "https://cdn.tcg.online/public/cyberpunk/cards/welcometonightcityretail/099.webp",
      },
      {
        id: "04511c2f-c766-4d1a-9176-66f913789667",
        artId: "7751b719-978b-44b1-a82f-b2881d3a416e",
        collectorNumber: "β099",
        setCode: "welcometonightcitybeta",
        rarity: "Rare",
        imageUrl: "https://cdn.tcg.online/public/cyberpunk/cards/welcometonightcitybeta/b099.webp",
      },
      {
        id: "6d318bc3-d6dd-4ad7-baa9-5ffb2431343f",
        artId: "7751b719-978b-44b1-a82f-b2881d3a416e",
        collectorNumber: "099",
        setCode: "welcometonightcityretail-fr",
        rarity: "Rare",
        imageUrl:
          "https://cdn.tcg.online/public/cyberpunk/cards/welcometonightcityretail-fr/099.webp",
      },
    ]);
  });

  it("models the printed rival destination choice", () => {
    expect(welcomeToNightCityRetailFoolOnTheHill.rulesText).toBe(
      "Reveal the top 2 cards of your deck. A Rival chooses whether you add them to your hand or trash them. If you trash them, draw 2.",
    );
    expect(welcomeToNightCityRetailFoolOnTheHill.abilities).toEqual([
      expect.objectContaining({
        trigger: { trigger: "play" },
        effects: [
          {
            effect: "rivalRevealChoice",
            player: "friendly",
            lookCount: 2,
            destinations: ["hand", "trash"],
            drawIfDestination: {
              destination: "trash",
              player: "friendly",
              amount: 2,
            },
          },
        ],
      }),
    ]);
    expect(welcomeToNightCityRetailFoolOnTheHill.abilities).toHaveLength(1);
  });

  it("lets the rival add the revealed cards to the caster's hand", () => {
    const engine = CyberpunkTestEngine.createWithFixture(
      {
        hand: [welcomeToNightCityRetailFoolOnTheHill],
        deck: [
          welcomeToNightCityRetailCorpoSecurity,
          welcomeToNightCityRetailFieldOperator,
          welcomeToNightCityRetailRidingNomad,
        ],
        eddies: 2,
      },
      {},
      { preserveDeckOrder: true },
    );

    const playResult = engine.playCard(welcomeToNightCityRetailFoolOnTheHill, { as: P1 });

    const choice = engine.getState().G.turnMetadata.pendingChoice;
    expect(choice?.type).toBe("revealDestination");
    if (!choice || choice.type !== "revealDestination") {
      throw new Error("Expected revealDestination choice.");
    }
    expect(choice.chooserId).toBe(P2);
    expect(
      choice.payload.revealedCardIds.map((id) => engine.getState().G.cardIndex[id]!.definitionId),
    ).toEqual([welcomeToNightCityRetailCorpoSecurity.id, welcomeToNightCityRetailFieldOperator.id]);

    const failure = engine.expectFailure(() => engine.resolveRevealDestination("hand", { as: P1 }));
    expect(failure.errorCode).toBe("NOT_YOUR_CHOICE");

    const revealSteps = playResult.animationScript.steps.filter(
      (step) => step.kind === "cardReveal",
    );
    expect(revealSteps.map((step) => step.cardId)).toEqual(choice.payload.revealedCardIds);
    expect(revealSteps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          viewerId: P2,
          viewerIds: [P1, P2],
          ownerId: P1,
          audience: "private",
        }),
      ]),
    );
    const revealLog = engine
      .getEvents("actionLog")
      .find((log) => log.messageKey === "move.searchDeck.revealNamed");
    expect(revealLog ? formatActionLog(stripPrivateFields(revealLog, P1), enMessages) : "").toBe(
      "Revealed the top 2 cards of the deck: Corpo Security, Field Operator.",
    );
    expect(
      revealLog ? formatActionLog(stripPrivateFields(revealLog, P2), enMessages) : "",
    ).toContain("Corpo Security");
    expect(
      revealLog ? formatActionLog(stripPrivateFields(revealLog, null), enMessages) : "",
    ).not.toContain("Corpo Security");
    const searchLog = playResult.moveLogs.find((log) => log.type === "searchDeck");
    expect(searchLog && stripPrivateFields(searchLog, P1)).toMatchObject({
      revealedCardNames: ["Corpo Security", "Field Operator"],
    });

    const resolveResult = engine.resolveRevealDestination("hand", { as: P2 });

    expect(engine.getCardsInZone("hand", P1).map((card) => card.definitionId)).toEqual([
      welcomeToNightCityRetailCorpoSecurity.id,
      welcomeToNightCityRetailFieldOperator.id,
    ]);
    expect(engine.getCardsInZone("deck", P1)[0]?.definitionId).toBe(
      welcomeToNightCityRetailRidingNomad.id,
    );
    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toEqual([
      welcomeToNightCityRetailFoolOnTheHill.id,
    ]);
    expect(engine.getState().G.turnMetadata.pendingChoice).toBeUndefined();
    expect(engine.getEddies(P1)).toBe(0);

    const moveSteps = resolveResult.animationScript.steps.filter(
      (step) => step.kind === "cardMove",
    );
    expect(moveSteps.map((step) => [step.reason, step.fromZone, step.toZone])).toEqual([
      ["cardMoved", "deck", "hand"],
      ["cardMoved", "deck", "hand"],
      // The staged resolving program settles onto its (already-current) trash
      // zone once the suspended effect finishes.
      ["programResolutionCompleted", "resolving", "trash"],
    ]);
    const actionLog = engine
      .getEvents("actionLog")
      .findLast((event) => event.messageKey === "move.resolveRevealDestination");
    expect(actionLog?.params).toMatchObject({
      chooserId: P2,
      chooserLabel: "Rival",
      destination: "hand",
    });
    expect(actionLog ? formatActionLog(actionLog, enMessages) : "").toBe(
      "Rival chose hand: moved 2 revealed card(s) to hand.",
    );
  });

  it("lets the rival trash the revealed cards so the caster draws two", () => {
    const engine = CyberpunkTestEngine.createWithFixture(
      {
        hand: [welcomeToNightCityRetailFoolOnTheHill],
        deck: [
          welcomeToNightCityRetailCorpoSecurity,
          welcomeToNightCityRetailFieldOperator,
          welcomeToNightCityRetailRidingNomad,
          welcomeToNightCityRetailSketchyRipper,
        ],
        eddies: 2,
      },
      {},
      { preserveDeckOrder: true },
    );

    const playResult = engine.playCard(welcomeToNightCityRetailFoolOnTheHill, { as: P1 });
    const revealSteps = playResult.animationScript.steps.filter(
      (step) => step.kind === "cardReveal",
    );
    expect(revealSteps).toHaveLength(2);

    const resolveResult = engine.resolveRevealDestination("trash", { as: P2 });

    expect(engine.getCardsInZone("trash", P1).map((card) => card.definitionId)).toEqual([
      welcomeToNightCityRetailCorpoSecurity.id,
      welcomeToNightCityRetailFieldOperator.id,
      welcomeToNightCityRetailFoolOnTheHill.id,
    ]);
    expect(engine.getCardsInZone("hand", P1).map((card) => card.definitionId)).toEqual([
      welcomeToNightCityRetailRidingNomad.id,
      welcomeToNightCityRetailSketchyRipper.id,
    ]);
    const remainingDeckDefinitions = engine
      .getCardsInZone("deck", P1)
      .map((card) => card.definitionId);
    expect(remainingDeckDefinitions).not.toContain(welcomeToNightCityRetailCorpoSecurity.id);
    expect(remainingDeckDefinitions).not.toContain(welcomeToNightCityRetailFieldOperator.id);
    expect(remainingDeckDefinitions).not.toContain(welcomeToNightCityRetailRidingNomad.id);
    expect(remainingDeckDefinitions).not.toContain(welcomeToNightCityRetailSketchyRipper.id);

    const moveSteps = resolveResult.animationScript.steps.filter(
      (step) => step.kind === "cardMove",
    );
    expect(moveSteps.map((step) => [step.reason, step.fromZone, step.toZone])).toEqual([
      ["cardMoved", "deck", "trash"],
      ["cardMoved", "deck", "trash"],
      ["programResolutionCompleted", "resolving", "trash"],
    ]);
    const actionLog = engine
      .getEvents("actionLog")
      .findLast((event) => event.messageKey === "move.resolveRevealDestination");
    expect(actionLog?.params).toMatchObject({
      chooserId: P2,
      chooserLabel: "Rival",
      destination: "trash",
    });
    expect(actionLog ? formatActionLog(actionLog, enMessages) : "").toBe(
      "Rival chose trash: moved 2 revealed card(s) to trash.",
    );
    const drawLog = engine
      .getEvents("actionLog")
      .find((log) => log.messageKey === "effect.draw.resolved");
    expect(drawLog?.params).toMatchObject({
      sourceCardName: "Fool on the Hill",
      drawnCount: 2,
    });
    expect(formatActionLog(drawLog!, enMessages)).toBe("Fool on the Hill drew 2 card(s).");
    expect(drawLog?.params.drawnCardNames).toMatchObject({
      __private: true,
      value: "Riding Nomad, Sketchy Ripper",
      visibleTo: [P1],
    });
    expect(engine.getEddies(P1)).toBe(0);
  });
});
