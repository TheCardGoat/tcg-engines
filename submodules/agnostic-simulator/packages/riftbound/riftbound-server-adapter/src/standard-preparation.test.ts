import { expect, it, vi } from "vitest";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { prepareMulliganHelper, projectManualTable } from "@tcg/riftbound-tabletop";
import {
  createRiftboundAutomatedGameAdapter,
  RIFTBOUND_AUTOMATED_PROFILE,
  createRiftboundGameAdapter,
} from "./index";
import { createRiftboundStandardPregame } from "./standard-preparation";
import { createRiftboundApiAdapter } from "./api";
import {
  standardPoolSchema,
  standardSelectionSchema,
  availableStandardBattlefields,
} from "./standard-preparation-contract";
import {
  automatedRiftboundTestDeckEntries,
  testAkaliDeck as deck,
} from "./testing/automated-fixtures";
import { RiftboundServerEngine } from "./engine";
const adapter = createRiftboundStandardPregame(riftboundCatalog);
const input = {
  formatId: "standard",
  deckVersionId: "registered",
  declarations: { chosenChampionId: deck.champion },
  mainDeck: automatedRiftboundTestDeckEntries(deck).map((entry) => ({
    cardId: entry.cardId,
    quantity: entry.qty,
    sectionId: entry.sectionId,
  })),
  inventory: [],
};
const pool = () => standardPoolSchema.parse(adapter.createPool(input));
it("opts in only registered Standard decks, leaving freeform and other formats alone", () => {
  expect(adapter.selectionTimeoutPolicy).toBe("default-and-start");
  expect(adapter.appliesTo!({ format: "best_of_3", decks: [input, input] })).toBe(true);
  expect(
    adapter.appliesTo!({
      format: "best_of_3",
      decks: [{ ...input, declarations: undefined }, input],
    }),
  ).toBe(false);
  expect(
    adapter.appliesTo!({ format: "best_of_3", decks: [{ ...input, formatId: "freeform" }, input] }),
  ).toBe(false);
});
it("derives practice declarations so hosted seats without a deck document can prepare", () => {
  const manual = createRiftboundApiAdapter(riftboundCatalog);
  const entries = automatedRiftboundTestDeckEntries(deck).map((entry) => ({
    cardId: entry.cardId,
    quantity: entry.qty,
    sectionId: entry.sectionId,
  }));
  const derived = manual.derivePracticePregameDeclarations?.(entries);
  expect(typeof derived?.chosenChampionId).toBe("string");
  expect([deck.champion, ...deck.main]).toContain(derived!.chosenChampionId);
  // The automated profile adapter forwards the same game-owned derivation.
  expect(
    createRiftboundAutomatedGameAdapter(riftboundCatalog).derivePracticePregameDeclarations?.(
      entries,
    )?.chosenChampionId,
  ).toBe(derived!.chosenChampionId);
  // A sectioned practice deck plus the derived declarations is a complete
  // registered input: appliesTo accepts it and preparation materializes.
  const practiceInput = {
    formatId: manual.pregame!.defaultFormatId,
    mainDeck: entries,
    inventory: [],
    declarations: derived!,
  };
  expect(
    manual.pregame!.appliesTo!({ format: "best_of_1", decks: [practiceInput, practiceInput] }),
  ).toBe(true);
  const practicePool = standardPoolSchema.parse(
    manual.pregame!.createPool(practiceInput, { matchFormat: "best_of_1" }),
  );
  const practiceSelection = standardSelectionSchema.parse(
    manual.pregame!.createDefaultSelection(practicePool),
  );
  expect(manual.pregame!.validateSelection(practicePool, practiceSelection).valid).toBe(true);
});
it("preserves registration on game one and permits only conserved one-for-one later exchanges", () => {
  const first = pool(),
    selection = standardSelectionSchema.parse(adapter.createDefaultSelection(first));
  expect(adapter.validateSelection(first, selection).valid).toBe(true);
  const changed = structuredClone(selection);
  changed.deck.sideboard.push(changed.deck.main.pop()!);
  expect(adapter.validateSelection(first, changed).valid).toBe(false);
  const later = adapter.nextGamePool!(first, selection, { drawn: false });
  const next = standardSelectionSchema.parse(adapter.createDefaultSelection(later));
  expect(next.battlefield).not.toBe(selection.battlefield);
  expect(adapter.validateSelection(later, next).valid).toBe(true);
  next.deck.main[0] = next.deck.main.find((id) => id !== next.deck.main[0])!;
  expect(adapter.validateSelection(later, next).issues.some((issue) => issue.code === "pool")).toBe(
    true,
  );
});
it("retains deck and field after a draw, and repairs invalid timeout selections", () => {
  const first = pool(),
    chosen = standardSelectionSchema.parse(adapter.createDefaultSelection(first));
  const drawn = standardPoolSchema.parse(adapter.nextGamePool!(first, chosen, { drawn: true }));
  expect(availableStandardBattlefields(drawn)).toEqual([chosen.battlefield]);
  const invalid = {
    ...chosen,
    battlefield: chosen.deck.battlefields.find((id) => id !== chosen.battlefield)!,
  };
  expect(adapter.validateSelection(drawn, invalid).valid).toBe(false);
  expect(adapter.reconcileSelection(drawn, invalid)).toEqual({
    selection: chosen,
    validation: { valid: true, issues: [] },
  });
});
it("materializes Standard manual opening with chosen identities and private hands, then releases manual play", async () => {
  const gameAdapter = createRiftboundGameAdapter(riftboundCatalog);
  const first = pool(),
    chosen = adapter.createDefaultSelection(first);
  const seats = ["alice", "bob"].map((playerId) => ({ playerId, pool: first, selection: chosen }));
  const maps = gameAdapter.buildCardInstances(
    seats.map((seat) => ({
      owner: seat.playerId,
      deck: [...adapter.materializeDeck(seat.pool, seat.selection)],
    })),
  );
  const engine = await gameAdapter.createServerEngine!({
    gameSlug: "riftbound",
    seed: "standard-test",
    player1Id: "alice",
    player2Id: "bob",
    cardsMaps: maps,
    firstTurnPlayerId: "bob",
    seriesContext: adapter.materializeGameContext!(seats),
  });
  expect(engine).toBeInstanceOf(RiftboundServerEngine);
  if (!(engine instanceof RiftboundServerEngine)) throw new Error("Wrong runtime");
  expect(engine.state.runtimeProfile).toBe("manual-tabletop");
  expect(engine.state.standardOpening?.pending).toEqual(["bob", "alice"]);
  expect(Object.values(engine.state.cards).filter((card) => card.zone === "hand")).toHaveLength(8);
  expect(
    Object.values(engine.state.cards)
      .filter((card) => card.zone === "champion")
      .map((card) => card.cardId),
  ).toEqual([deck.champion, deck.champion]);
  const privateView = projectManualTable(engine.state, "alice");
  expect(
    Object.values(privateView.cards)
      .filter((card) => card.ownerId === "bob" && card.zone === "hand")
      .every((card) => card.cardId === "hidden"),
  ).toBe(true);
  const context = {
    gameId: "g",
    matchId: "m",
    playerId: "bob",
    sourceAuthority: "server" as const,
  };
  for (const actor of ["bob", "alice"]) {
    const proposal = prepareMulliganHelper(projectManualTable(engine.state, actor), actor, []);
    const result = engine.dispatch(
      "tabletop",
      actor,
      { ...proposal.batch, actionId: `keep-${actor}`, actorId: actor, at: 1 },
      context,
    );
    expect(result.success).toBe(true);
  }
  expect(engine.state.standardOpening?.pending).toEqual([]);
  expect(engine.state.manual?.routine).toMatchObject({
    actorId: "bob",
    stage: "beginning",
    draw: 1,
    channel: 2,
  });
  const revision = engine.state.manual!.revision;
  const batch = {
    actionId: "begin",
    expectedRevision: revision,
    branchId: engine.state.manual!.branchId,
    operations: [
      {
        kind: "routine",
        id: "standard-opening",
        command: "continue",
        draw: 1,
        channel: 2,
        holdPoints: 0,
        clearBuffs: false,
      },
    ],
  };
  expect(engine.dispatch("tabletop", "alice", batch, context).success).toBe(false);
  expect(engine.dispatch("tabletop", "bob", batch, context).success).toBe(true);
  expect(
    Object.values(engine.state.cards).filter((c) => c.ownerId === "bob" && c.zone === "hand"),
  ).toHaveLength(5);
  expect(
    Object.values(engine.state.cards).filter((c) => c.ownerId === "bob" && c.zone === "runes"),
  ).toHaveLength(2);
  expect(engine.state.turn.number).toBe(1);
  expect(
    engine.dispatch(
      "tabletop",
      "bob",
      { ...batch, actionId: "repeat", expectedRevision: engine.state.manual!.revision },
      context,
    ).success,
  ).toBe(false);
  expect(engine.state.manual?.routine?.stage).toBe("complete");
});

it("starts automated play from the same locked Standard selections", async () => {
  const gameAdapter = createRiftboundAutomatedGameAdapter(riftboundCatalog);
  const first = pool(),
    chosen = adapter.createDefaultSelection(first);
  const seats = ["alice", "bob"].map((playerId) => ({ playerId, pool: first, selection: chosen }));
  const maps = gameAdapter.buildCardInstances(
    seats.map((seat) => ({
      owner: seat.playerId,
      deck: [...adapter.materializeDeck(seat.pool, seat.selection)],
    })),
  );
  const engine = await gameAdapter.createServerEngine!({
    gameSlug: "riftbound",
    seed: "shared-standard",
    player1Id: "alice",
    player2Id: "bob",
    cardsMaps: maps,
    firstTurnPlayerId: "bob",
    executionProfile: RIFTBOUND_AUTOMATED_PROFILE,
    seriesContext: adapter.materializeGameContext!(seats),
  });
  expect(engine.getActivePlayerId()).toBe("bob");
  expect(
    engine.getInteractionView!("bob")?.actions.some(
      (action) => action.text.params?.label === "mulligan",
    ),
  ).toBe(true);
});

it("accepts a conserved sideboard exchange and materializes the new main deck", () => {
  const reserve = deck.main.find((id) => deck.main.filter((other) => other === id).length === 1)!;
  const registration = {
    ...input,
    mainDeck: [...input.mainDeck, { cardId: reserve, quantity: 1, sectionId: "side" }],
  };
  const first = adapter.createPool(registration);
  const previous = adapter.createDefaultSelection(first);
  const later = adapter.nextGamePool!(first, previous, { drawn: false });
  const selection = standardSelectionSchema.parse(adapter.createDefaultSelection(later));
  const outgoing = selection.deck.main.pop()!;
  selection.deck.main.push(selection.deck.sideboard.pop()!);
  selection.deck.sideboard.push(outgoing);
  expect(adapter.validateSelection(later, selection)).toEqual({ valid: true, issues: [] });
  const materialized = adapter.materializeDeck(later, selection);
  expect(
    materialized
      .filter((entry) => entry.sectionId === "main")
      .reduce((sum, entry) => sum + entry.qty, 0),
  ).toBe(40);
  expect(materialized.some((entry) => entry.cardId === reserve && entry.sectionId === "main")).toBe(
    true,
  );
});

it("keeps Standard preparation available through the lightweight API adapter", () => {
  const api = createRiftboundApiAdapter(riftboundCatalog);
  expect(api.pregame?.createPool(input)).toEqual(adapter.createPool(input));
  expect(api.pregame?.appliesTo?.({ format: "best_of_3", decks: [input, input] })).toBe(true);
});
it("preserves registered printing presentation through the lightweight API adapter", () => {
  const api = createRiftboundApiAdapter(riftboundCatalog);
  const maps = api.buildCardInstances!([
    { owner: "p1", deck: [{ cardId: deck.champion, printingId: "chosen-printing", qty: 1 }] },
  ]);
  expect(maps.cardInstances["p1-instance-0"]).toBe(deck.champion);
  expect(maps.presentation?.printingIdByInstanceId).toEqual({
    "p1-instance-0": "chosen-printing",
  });
});

it("rejects banned cards and off-domain cards in Standard registration", () => {
  const banned = riftboundCatalog.cards.find((card) => card.name === "Called Shot")!;
  expect(() =>
    adapter.createPool({
      ...input,
      mainDeck: [...input.mainDeck, { cardId: banned.canonicalId, quantity: 1, sectionId: "side" }],
    }),
  ).toThrow(/Banned/);
  const legend = riftboundCatalog.cards.find((card) => card.canonicalId === deck.legend)!;
  const offDomain = riftboundCatalog.cards.find(
    (card) =>
      /rune/i.test(card.cardType) &&
      card.domains.some((domain) => !legend.domains.includes(domain)),
  )!;
  expect(() =>
    adapter.createPool({
      ...input,
      mainDeck: [
        ...input.mainDeck.filter((e) => e.sectionId !== "rune"),
        { cardId: offDomain.canonicalId, quantity: 12, sectionId: "rune" },
      ],
    }),
  ).toThrow(/domain/);
});
it("persists a random best-of-one battlefield and permits sideboarding after order selection", () => {
  const random = vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
    if (array instanceof Uint32Array) array[0] = 1;
    return array;
  });
  try {
    const value = standardPoolSchema.parse(adapter.createPool(input, { matchFormat: "best_of_1" }));
    const chosen = standardSelectionSchema.parse(adapter.createDefaultSelection(value));
    expect(value.stage).toBe("sideboarding");
    expect(chosen.battlefield).toBe(value.registered.battlefields[1]);
    expect(availableStandardBattlefields(value)).toEqual([chosen.battlefield]);
    expect(adapter.chooseAfterSelectionForFormat!("best_of_1")).toBe(false);
    expect(adapter.chooseAfterSelectionForFormat!("best_of_3")).toBe(true);
    expect(adapter.createDefaultSelection(value)).toEqual(chosen);
    const reserve = deck.main.find((id) => deck.main.filter((other) => other === id).length === 1)!;
    const registered = {
      ...input,
      mainDeck: [...input.mainDeck, { cardId: reserve, quantity: 1, sectionId: "side" }],
    };
    const exchangePool = adapter.createPool(registered, { matchFormat: "best_of_1" });
    const exchange = standardSelectionSchema.parse(adapter.createDefaultSelection(exchangePool));
    const outgoing = exchange.deck.main.pop()!;
    exchange.deck.main.push(exchange.deck.sideboard.pop()!);
    exchange.deck.sideboard.push(outgoing);
    expect(adapter.validateSelection(exchangePool, exchange).valid).toBe(true);

    expect(
      adapter.validateSelection(value, { ...chosen, battlefield: value.registered.battlefields[0] })
        .valid,
    ).toBe(false);
  } finally {
    random.mockRestore();
  }
});

it("adopts a client-authority match through the lightweight API without recursion", async () => {
  const api = createRiftboundApiAdapter(riftboundCatalog);
  const cardsMaps = api.buildCardInstances!([
    { owner: "p1", deck: [{ cardId: deck.champion, qty: 1 }] },
    { owner: "p2", deck: [{ cardId: deck.champion, qty: 1 }] },
  ]);
  const snapshot = await api.adoptClientAuthoritySnapshot!({
    serializedState: null,
    storedVersion: 0,
    player1Id: "p1",
    player2Id: "p2",
    seed: "api-adoption",
    cardsMaps,
  });
  expect(snapshot?.gameSlug).toBe("riftbound");
  expect(snapshot?.cardsMaps).toEqual(cardsMaps);
});
