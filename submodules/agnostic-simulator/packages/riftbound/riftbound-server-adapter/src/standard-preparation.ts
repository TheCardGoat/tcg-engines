import { createRiftboundCatalogIndex } from "@tcg/riftbound-cards";
import {
  inspectRiftboundDeckRegistration,
  matchesRiftboundLegendDomains,
} from "@tcg/riftbound-decks";
import { riftboundConstructedPolicy, type RiftboundCatalog } from "@tcg/riftbound-types";
import type { GamePregameAdapter, PregameDeckInput } from "@tcg/shared/game-adapter";
import {
  availableStandardBattlefields,
  standardPoolSchema,
  standardSelectionSchema,
  type RiftboundStandardDeck,
  type RiftboundStandardPool,
  type RiftboundStandardSelection,
} from "./standard-preparation-contract";
const sorted = (ids: readonly string[]) => [...ids].sort();
const same = (a: readonly string[], b: readonly string[]) =>
  JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const poolCards = (deck: RiftboundStandardDeck) => [deck.champion, ...deck.main, ...deck.sideboard];
const entries = (ids: readonly string[], pool: RiftboundStandardPool) =>
  [...new Set(ids)].map((canonicalId) => ({
    canonicalId,
    printingId:
      pool.printings.find((entry) => entry.canonicalId === canonicalId)?.printingId ?? canonicalId,
    quantity: ids.filter((id) => id === canonicalId).length,
  }));

/** Catalog legality is shared; manual preparation does not require implemented card abilities. */
export function validateStandardPreparation(
  catalog: RiftboundCatalog,
  pool: RiftboundStandardPool,
  selection: RiftboundStandardSelection,
) {
  const deck = selection.deck;
  const issues: { code: string; message: string }[] = inspectRiftboundDeckRegistration(
    {
      legend: entries([deck.legend], pool)[0]!,
      mainDeck: entries([deck.champion, ...deck.main], pool),
      runes: entries(deck.runes, pool),
      battlefields: entries(deck.battlefields, pool),
      sideboard: entries(deck.sideboard, pool),
      bench: [],
    },
    deck.champion,
    catalog,
    "standard",
    pool.banList ?? "2026-09-18",
  ).map(({ code, message }) => ({ code, message }));
  const add = (code: string, message: string) => issues.push({ code, message });
  const index = createRiftboundCatalogIndex(catalog);
  const legend = index.getCard(deck.legend);
  for (const id of new Set([...poolCards(deck), ...deck.runes, ...deck.battlefields])) {
    const card = index.getCard(id);
    if (card && legend && !matchesRiftboundLegendDomains(card, legend))
      add("domain", `${card.name} has a domain outside your Legend's identity.`);
  }
  if (!same(poolCards(deck), poolCards(pool.registered)))
    add("pool", "Use every registered main-deck and sideboard card exactly once.");
  if (
    deck.legend !== pool.registered.legend ||
    !same(deck.runes, pool.registered.runes) ||
    !same(deck.battlefields, pool.registered.battlefields)
  )
    add("registration", "Your legend, runes and registered battlefields cannot change.");
  if (
    deck.main.length !== pool.registered.main.length ||
    deck.sideboard.length !== pool.registered.sideboard.length
  )
    add("exchange", "Exchange main-deck and sideboard cards one for one.");
  if (
    pool.stage !== "sideboarding" &&
    (deck.champion !== pool.previous.deck.champion ||
      !same(deck.main, pool.previous.deck.main) ||
      !same(deck.sideboard, pool.previous.deck.sideboard))
  )
    add(
      "locked-deck",
      pool.stage === "draw"
        ? "Keep the same deck after a drawn game."
        : "Use your registered deck for the first game.",
    );
  if (!availableStandardBattlefields(pool).includes(selection.battlefield))
    add("battlefield", "Choose an available registered battlefield.");
  return { valid: issues.length === 0, issues };
}

export function createRiftboundStandardPregame(catalog: RiftboundCatalog): GamePregameAdapter {
  const index = createRiftboundCatalogIndex(catalog);
  const validate = (pool: RiftboundStandardPool, selection: RiftboundStandardSelection) =>
    validateStandardPreparation(catalog, pool, selection);
  const createPool = (
    input: PregameDeckInput,
    context?: { readonly matchFormat: string },
  ): RiftboundStandardPool => {
    if (input.formatId !== "standard" || typeof input.declarations?.chosenChampionId !== "string")
      throw new Error("A registered Standard deck with a chosen champion is required.");
    const sections: Record<string, string[]> = {};
    const printings: RiftboundStandardPool["printings"] = [];
    for (const entry of [...input.mainDeck, ...input.inventory]) {
      const card = index.getCard(entry.cardId);
      if (
        !card ||
        !entry.sectionId ||
        !["legend", "main", "rune", "battlefield", "side"].includes(entry.sectionId) ||
        !Number.isSafeInteger(entry.quantity) ||
        entry.quantity < 1 ||
        entry.quantity > 100
      )
        throw new Error("Invalid registered Riftbound card or section.");
      (sections[entry.sectionId] ??= []).push(
        ...Array<string>(entry.quantity).fill(card.canonicalId),
      );
      const printing =
        entry.printingId ??
        (card.printings.some((p) => p.id === entry.cardId) ? entry.cardId : card.printings[0]?.id);
      if (!printing || !card.printings.some((p) => p.id === printing))
        throw new Error("Invalid registered printing.");
      printings.push({
        canonicalId: card.canonicalId,
        printingId: printing,
        quantity: entry.quantity,
      });
    }
    const champion = index.getCard(input.declarations.chosenChampionId)?.canonicalId;
    const main = [...(sections.main ?? [])];
    if (!champion || !main.includes(champion) || sections.legend?.length !== 1)
      throw new Error("The chosen champion must be in the registered main deck.");
    main.splice(main.indexOf(champion), 1);
    const deck: RiftboundStandardDeck = {
      legend: sections.legend[0]!,
      champion,
      main,
      runes: sections.rune ?? [],
      battlefields: sections.battlefield ?? [],
      sideboard: sections.side ?? [],
    };
    const matchFormat = context?.matchFormat ?? "best_of_3";
    const battlefieldIndex =
      matchFormat === "best_of_1"
        ? crypto.getRandomValues(new Uint32Array(1))[0]! % deck.battlefields.length
        : 0;
    const selection = { deck, battlefield: deck.battlefields[battlefieldIndex] ?? "" };
    const pool: RiftboundStandardPool = {
      banList: riftboundConstructedPolicy.updatedAt,
      matchFormat,
      stage: matchFormat === "best_of_1" ? "sideboarding" : "registered",
      registered: deck,
      previous: selection,
      usedBattlefields: [],
      printings,
    };
    const result = validate(pool, selection);
    if (!result.valid) throw new Error(result.issues.map((i) => i.message).join(" "));
    return standardPoolSchema.parse(pool);
  };
  return {
    kind: "riftbound-standard",
    deadlineMs: 180000,
    firstPlayerChoiceMs: 60000,
    defaultFormatId: "standard",
    chooseAfterSelection: true,
    chooseAfterSelectionForFormat: (format) => format !== "best_of_1",
    selectionTimeoutPolicy: "default-and-start",
    turnOrderPolicy: "random-then-loser-choice",
    appliesTo: ({ decks }) =>
      decks.length === 2 &&
      decks.every(
        (deck) =>
          deck.formatId === "standard" && typeof deck.declarations?.chosenChampionId === "string",
      ),
    createPool,
    parsePool: (value) => standardPoolSchema.parse(value),
    parseSelection: (value) => standardSelectionSchema.parse(value),
    projectPoolForPlayer: (value) => standardPoolSchema.parse(value),
    createDefaultSelection: (value) => {
      const pool = standardPoolSchema.parse(value);
      return {
        ...pool.previous,
        battlefield: availableStandardBattlefields(pool)[0] ?? pool.previous.battlefield,
      };
    },
    nextGamePool: (value, chosen, context) => {
      const pool = standardPoolSchema.parse(value),
        previous = standardSelectionSchema.parse(chosen);
      return {
        ...pool,
        stage: context?.drawn ? "draw" : "sideboarding",
        previous,
        usedBattlefields: context?.drawn
          ? pool.usedBattlefields
          : [...new Set([...pool.usedBattlefields, previous.battlefield])],
      };
    },
    validateSelection: (pool, selection) =>
      validate(standardPoolSchema.parse(pool), standardSelectionSchema.parse(selection)),
    reconcileSelection: (value, chosen) => {
      const pool = standardPoolSchema.parse(value),
        selection = standardSelectionSchema.parse(chosen),
        validation = validate(pool, selection);
      const fallback = {
        ...pool.previous,
        battlefield: availableStandardBattlefields(pool)[0] ?? pool.previous.battlefield,
      };
      return validation.valid
        ? { selection, validation }
        : { selection: fallback, validation: validate(pool, fallback) };
    },
    materializeDeck: (value, chosen) => {
      const pool = standardPoolSchema.parse(value),
        selection = standardSelectionSchema.parse(chosen),
        validation = validate(pool, selection);
      if (!validation.valid) throw new Error(validation.issues.map((i) => i.message).join(" "));
      const deck = selection.deck;
      const allocations = pool.printings.map((p) => ({ ...p }));
      return (
        [
          ["legend", [deck.legend]],
          ["main", [deck.champion, ...deck.main]],
          ["rune", deck.runes],
          ["battlefield", deck.battlefields],
        ] as const
      ).flatMap(([sectionId, ids]) =>
        ids.map((cardId) => {
          const allocation = allocations.find((p) => p.canonicalId === cardId && p.quantity > 0);
          if (!allocation) throw new Error("Missing registered printing allocation.");
          allocation.quantity--;
          return { cardId, qty: 1, sectionId, printingId: allocation.printingId };
        }),
      );
    },
    materializeGameContext: (seats) => ({
      kind: "riftbound-standard-preparation",
      schemaVersion: 1,
      seats: Object.fromEntries(
        seats.map(({ playerId, pool: value, selection: chosen }) => {
          const pool = standardPoolSchema.parse(value),
            selection = standardSelectionSchema.parse(chosen);
          if (!validate(pool, selection).valid) throw new Error("Invalid preparation selection.");
          return [
            playerId,
            {
              banList: pool.banList ?? "2026-09-18",
              champion: selection.deck.champion,
              battlefield: selection.battlefield,
              usedBattlefields: pool.usedBattlefields,
            },
          ];
        }),
      ),
    }),
  };
}
