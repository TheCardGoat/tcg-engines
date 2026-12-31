import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import {
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientCardV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { keywordMarkers } from "../card-markers";

type Example = {
  label: string;
  counters?: Record<string, number>;
  rotation?: 0 | 90;
  face?: "up" | "down";
  gear?: number;
};
type Group = {
  owner: string;
  zone: "play" | "battlefieldTwo" | "base";
  label: string;
  examples: Example[];
};
const abilities = Object.entries(keywordMarkers).map(([id, { label }]) => ({
  label,
  counters: { [id]: ["assault", "shield", "deflect", "hunt"].includes(id) ? 2 : 1 },
}));

/** Presentation cases, not claims that these combinations form a legal game state. */
export const cardStateGroups: Group[] = [
  {
    owner: "p1",
    zone: "play",
    label: "P1 · Battlefield I · might",
    examples: [
      { label: "Ready · unmodified" },
      { label: "Rested", rotation: 90 },
      { label: "Buff +1", counters: { buff: 1 } },
      { label: "Might +5", counters: { might: 5 } },
      { label: "Might −2", counters: { might: -2 } },
    ],
  },
  {
    owner: "p2",
    zone: "play",
    label: "P2 · Battlefield I · abilities",
    examples: abilities.slice(0, 5),
  },
  {
    owner: "p1",
    zone: "battlefieldTwo",
    label: "P1 · Battlefield II · statuses",
    examples: [
      { label: "Damage 2", counters: { damage: 2 } },
      { label: "Damage 12", counters: { damage: 12 } },
      { label: "Empowered", counters: { empowered: 1 } },
      { label: "Empowered 12", counters: { empowered: 12 } },
      {
        label: "Stacked statuses",
        counters: { buff: 1, damage: 12, empowered: 1, ganking: 1, shield: 2 },
        gear: 2,
      },
    ],
  },
  {
    owner: "p2",
    zone: "battlefieldTwo",
    label: "P2 · Battlefield II · abilities",
    examples: abilities.slice(5),
  },
  {
    owner: "p1",
    zone: "base",
    label: "P1 · Base · attachments and counters",
    examples: [
      { label: "One attached gear", gear: 1 },
      { label: "Four attached gear", gear: 4 },
      { label: "XP 2", counters: { XP: 2 } },
      { label: "XP 123", counters: { XP: 123 } },
      {
        label: "Rested + markers",
        rotation: 90,
        counters: { damage: 2, empowered: 1, tank: 1 },
        gear: 1,
      },
    ],
  },
  {
    owner: "p2",
    zone: "base",
    label: "P2 · Base · edge cases",
    examples: [
      { label: "Zero might", counters: { might: -20 } },
      { label: "Modifiers cancel", counters: { buff: 1, might: -1 } },
      { label: "Turn might +2", counters: { might_turn: 2 } },
      { label: "Counter −12", counters: { custom: -12 } },
      { label: "Face down", face: "down" },
    ],
  },
];

export function populateCardStatesFixture(
  input: RiftboundClientMatchStateV1,
): RiftboundClientMatchStateV1 {
  let state = structuredClone(input);
  const template = state.cardDefinitions[state.cards["fixture-p1-0"]!.cardId]!;
  for (const card of Object.values(state.cards)) {
    if (["play", "battlefieldTwo", "base"].includes(card.zone)) delete state.cards[card.id];
  }
  for (const player of state.players)
    for (const zone of ["play", "battlefieldTwo", "base"])
      state.zoneOrder[`${player}:${zone}`] = [];

  const gear = [...riftboundCardsByCanonicalId.values()].find(
    (card) => card.name === "Protector's Shield",
  )!;
  state.cardDefinitions[gear.canonicalId] = {
    name: gear.name,
    cardType: gear.cardType,
    domains: [...gear.domains],
    energy: gear.energy,
    power: gear.power,
    mightBonus: gear.mightBonus,
    rulesText: gear.rulesTextPlain,
    effectText: gear.effectTextPlain,
    imageUrl: gear.printings[0]?.imageUrl,
  };
  for (const group of cardStateGroups) {
    group.examples.forEach((example, index) => {
      const id =
        group.zone === "play" && index === 0
          ? `fixture-${group.owner}-0`
          : `states-${group.owner}-${group.zone}-${index}`;
      const definitionId = `states-definition-${group.owner}-${group.zone}-${index}`;
      state.cardDefinitions[definitionId] = {
        ...template,
        name: `${template.name} · ${example.label}`,
        keywords: [],
      };
      const card: RiftboundClientCardV1 = {
        id,
        cardId: definitionId,
        ownerId: group.owner,
        zone: group.zone,
        face: example.face ?? "up",
        rotation: example.rotation ?? 0,
        counters: { ...example.counters },
        position: { x: 0, y: 0 },
      };
      state.cards[id] = card;
      state.zoneOrder[`${group.owner}:${group.zone}`]!.push(id);
      for (let n = 0; n < (example.gear ?? 0); n++) {
        const gearId = `${id}-gear-${n}`;
        state.cards[gearId] = {
          ...card,
          id: gearId,
          cardId: gear.canonicalId,
          counters: {},
          rotation: 0,
          face: "up",
        };
        state.zoneOrder[`${group.owner}:${group.zone}`]!.push(gearId);
        state = reduceRiftboundClientMatchStateV1(state, {
          type: "attach_card",
          actorId: group.owner,
          actionId: gearId,
          at: 0,
          cardId: gearId,
          hostId: id,
        });
      }
    });
  }
  for (const owner of state.players) {
    const id = `states-hidden-${owner}`;
    state.cards[id] = {
      id,
      cardId: "states-definition-p1-play-0",
      ownerId: owner,
      zone: "hand",
      face: "up",
      rotation: 0,
      counters: {},
      position: { x: 0, y: 0 },
    };
    state.zoneOrder[`${owner}:hand`]!.push(id);
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "hide_card",
      actorId: owner,
      actionId: id,
      at: 0,
      cardId: id,
      battlefield: "battlefieldTwo",
    });
  }
  return { ...state, activity: [] };
}
