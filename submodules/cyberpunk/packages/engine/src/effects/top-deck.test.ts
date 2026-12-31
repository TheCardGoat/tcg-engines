import { describe, expect, it } from "vite-plus/test";
import { createMockGear, createMockProgram, createMockUnit } from "../testing/card-mocks.ts";
import { CyberpunkTestEngine, P1, P2 } from "../testing/test-engine.ts";

describe("top-deck effects (CR 11.16.1)", () => {
  it("puts rival Units and their Gear in a randomized batch on their owner's deck", () => {
    const one = createMockUnit({ name: "First" });
    const two = createMockUnit({ name: "Second" });
    const gear = createMockGear({ name: "Gear" });
    const existing = createMockUnit({ name: "Existing deck" });
    const program = createMockProgram({
      abilities: [
        {
          kind: "triggered",
          text: "Top-deck rival Units",
          trigger: { trigger: "play" },
          effects: [
            {
              effect: "moveCard",
              target: {
                selector: "card",
                controller: "rival",
                zones: ["field"],
                cardTypes: ["unit"],
              },
              destination: "deckTop",
            },
          ],
        },
      ],
    });
    const engine = CyberpunkTestEngine.createWithFixture(
      { hand: [program], eddies: 1 },
      { field: [{ card: one, attachedGears: [gear] }, { card: two }], deck: [existing] },
      { seed: "top-deck-batch", preserveDeckOrder: true },
    );
    engine.playCard(program, { as: P1 });
    expect(engine.getCardsInZone("field", P2)).toHaveLength(0);
    const deck = engine.getCardsInZone("deck", P2);
    expect(
      deck
        .slice(0, 3)
        .map((card) => card.definitionId)
        .sort(),
    ).toEqual([one.id, two.id, gear.id].sort());
    expect(deck[3]?.definitionId).toBe(existing.id);
    expect(deck.slice(0, 3).map((card) => card.definitionId)).not.toEqual([
      one.id,
      gear.id,
      two.id,
    ]);
    expect(typeof engine.getFilteredView(P1).players[P2]!.zones.deck).toBe("number");
    expect(
      deck
        .slice(0, 3)
        .every((card) => !card.meta.attachedToId && card.meta.attachedGearIds.length === 0),
    ).toBe(true);
  });

  it("lets each owner choose the top-to-bottom order including attached Gear", () => {
    const first = createMockUnit({ name: "First host" });
    const firstGear = createMockGear({ name: "First gear" });
    const second = createMockUnit({ name: "Second host" });
    const secondGear = createMockGear({ name: "Second gear" });
    const program = createMockProgram({
      abilities: [
        {
          kind: "triggered",
          text: "Top-deck all Units in any order",
          trigger: { trigger: "play" },
          effects: [
            {
              effect: "moveCard",
              target: { selector: "card", zones: ["field"], cardTypes: ["unit"] },
              destination: "deckTop",
              order: "playerChoice",
            },
          ],
        },
      ],
    });
    const engine = CyberpunkTestEngine.createWithFixture(
      { hand: [program], eddies: 1, field: [{ card: first, attachedGears: [firstGear] }] },
      { field: [{ card: second, attachedGears: [secondGear] }] },
    );
    const p1Order = [
      engine.findCardId(firstGear, "field", P1),
      engine.findCardId(first, "field", P1),
    ];
    const p2Order = [
      engine.findCardId(second, "field", P2),
      engine.findCardId(secondGear, "field", P2),
    ];
    engine.playCard(program, { as: P1 });
    const firstChoice = engine.getState().G.turnMetadata.pendingChoice;
    if (!firstChoice || firstChoice.type !== "chooseTarget")
      throw new Error("Expected an ordering choice");
    const firstPlayer = firstChoice.chooserId;
    expect(firstPlayer).toBe(P1);
    const secondPlayer = firstPlayer === P1 ? P2 : P1;
    const orderFor = (player: typeof P1) => (player === P1 ? p1Order : p2Order);
    engine.resolveEffectTargetIds(orderFor(firstPlayer), {
      as: firstPlayer,
      allowPendingChoice: true,
      reason: "The other owner must order their cards",
    });
    expect(engine.getCardsInZone("field", P1)).toHaveLength(2);
    expect(engine.getCardsInZone("field", P2)).toHaveLength(2);
    engine.resolveEffectTargetIds(orderFor(secondPlayer), { as: secondPlayer });
    expect(
      engine
        .getCardsInZone("deck", P1)
        .slice(0, 2)
        .map((card) => card.instanceId),
    ).toEqual(p1Order);
    expect(
      engine
        .getCardsInZone("deck", P2)
        .slice(0, 2)
        .map((card) => card.instanceId),
    ).toEqual(p2Order);
    expect(engine.getCardsInZone("field", P1)).toHaveLength(0);
    expect(engine.getCardsInZone("field", P2)).toHaveLength(0);
  });

  it("lets the owner order an optional top-decked host and its attached Gear", () => {
    const host = createMockUnit({ name: "Optional host" });
    const gear = createMockGear({ name: "Optional gear" });
    const program = createMockProgram({
      abilities: [
        {
          kind: "triggered",
          text: "You may top-deck a Unit in any order",
          trigger: { trigger: "play" },
          effects: [
            {
              effect: "moveCard",
              target: {
                selector: "card",
                controller: "rival",
                zones: ["field"],
                cardTypes: ["unit"],
              },
              destination: "deckTop",
              order: "playerChoice",
              optional: true,
            },
          ],
        },
      ],
    });
    const engine = CyberpunkTestEngine.createWithFixture(
      { hand: [program], eddies: 1 },
      { field: [{ card: host, attachedGears: [gear] }] },
    );
    const order = [engine.findCardId(gear, "field", P2), engine.findCardId(host, "field", P2)];
    engine.playCard(program, { as: P1 });
    engine.resolveCardToMove(host, { as: P1 });
    expect(engine.getState().G.turnMetadata.pendingChoice).toMatchObject({
      type: "chooseTarget",
      chooserId: P2,
    });
    engine.resolveEffectTargetIds(order, { as: P2 });
    expect(
      engine
        .getCardsInZone("deck", P2)
        .slice(0, 2)
        .map((card) => card.instanceId),
    ).toEqual(order);
  });

  it("top-decks a played Program after its effect without moving it to trash", () => {
    const played = createMockProgram({
      abilities: [
        {
          kind: "triggered",
          text: "Draw",
          trigger: { trigger: "play" },
          effects: [{ effect: "draw", player: "friendly", amount: 1 }],
        },
      ],
    });
    const host = createMockUnit({
      cost: 1,
      abilities: [
        {
          kind: "triggered",
          text: "Play a Program for free and top-deck it",
          trigger: { trigger: "play" },
          bindings: [
            {
              id: "program",
              target: {
                selector: "card",
                controller: "friendly",
                zones: ["hand"],
                cardTypes: ["program"],
                selection: { mode: "choose", min: 1, max: 1 },
              },
            },
          ],
          effects: [
            {
              effect: "playCard",
              target: { selector: "bound", id: "program" },
              free: true,
              afterResolve: "deckTop",
            },
          ],
        },
      ],
    });
    const drawn = createMockUnit({ name: "drawn" });
    const remaining = createMockUnit({ name: "remaining" });
    const engine = CyberpunkTestEngine.createWithFixture(
      { hand: [host, played], deck: [drawn, remaining], eddies: 1 },
      undefined,
      { preserveDeckOrder: true },
    );
    engine.playCard(host, { as: P1 });
    engine.resolveEffectTarget(played, { as: P1 });
    const id = engine.findCardId(played, "deck", P1);
    expect(
      engine
        .getCardsInZone("deck", P1)
        .slice(0, 2)
        .map((card) => card.definitionId),
    ).toEqual([played.id, remaining.id]);
    expect(engine.getCardsInZone("hand", P1).map((card) => card.definitionId)).toContain(drawn.id);
    expect(
      engine
        .getEvents("cardMoved")
        .filter((event) => event.cardId === id && event.toZone === "trash"),
    ).toHaveLength(0);
  });
});
