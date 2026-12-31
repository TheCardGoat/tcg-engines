import { getRiftboundCardName, riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import {
  createRiftboundClientMatchStateV1,
  type RiftboundClientCardDefinitionV1,
} from "@tcg/riftbound-tabletop";
import { createRuneResourceFixture } from "./fixtures/manual-fixture-state";
/** Presentation setup only. No deck legality or gameplay resolver is invoked. */
export function createManualPracticeFixture(seats = 2) {
  const state = createRuneResourceFixture("mixed");
  if (seats !== 4) return state;
  const originals = Object.values(state.cards);
  state.players.push("p3", "p4");
  state.teams = { p1: "Dawn", p3: "Dawn", p2: "Dusk", p4: "Dusk" };
  for (const [player, source] of [
    ["p3", "p1"],
    ["p4", "p2"],
  ] as const) {
    for (const prior of originals.filter((c) => c.ownerId === source)) {
      const c = structuredClone(prior);
      c.id = `${player}:${prior.id}`;
      c.ownerId = player;
      c.controllerId = player;
      c.locationId = player;
      state.cards[c.id] = c;
      (state.zoneOrder[`${player}:${c.zone}`] ??= []).push(c.id);
    }
    state.runePools ??= {};
    state.runePools[player] = { energy: 0, power: {} };
    state.scores ??= {};
    state.scores[player] = 0;
  }
  return state;
}

/** Manual-only QA setup: empty hands, three fields, and a Champion still in each main deck. */
export function createManualOpeningFixture() {
  const main = [
    "ogs-007-024",
    ...Array.from({ length: 13 }, () => ["ogn-136-298", "ogn-137-298", "ogs-013-024"]).flat(),
  ];
  const registered = [
    "ogs-023-024",
    "ogn-280-298",
    "ogn-297-298",
    "ogn-282-298",
    ...main,
    ...Array.from({ length: 12 }, () => "ogn-126-298"),
  ];
  const cardInstances: Record<string, string> = {};
  const owners: Record<string, string[]> = { p1: [], p2: [] };
  const definitions: Record<string, RiftboundClientCardDefinitionV1> = {};
  for (const player of ["p1", "p2"])
    for (const [index, cardId] of registered.entries()) {
      const id = `opening:${player}:${index}`;
      cardInstances[id] = cardId;
      owners[player]!.push(id);
      if (!definitions[cardId]) {
        const card = riftboundCardsByCanonicalId.get(cardId);
        if (!card) throw new Error(`Missing opening fixture card: ${cardId}`);
        definitions[cardId] = {
          name: getRiftboundCardName(cardId, card.name),
          cardType: card.cardType,
          domains: [...card.domains],
          tags: [...card.tags],
          energy: card.energy,
          power: card.power,
          might: card.might,
          rulesText: card.rulesTextPlain,
          imageUrl: card.printings[0]?.imageUrl,
        };
      }
    }
  return createRiftboundClientMatchStateV1(["p1", "p2"], { cardInstances, owners }, definitions);
}
