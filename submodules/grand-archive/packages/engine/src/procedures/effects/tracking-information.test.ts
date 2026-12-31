import { describe, it, expect } from "vitest";
import type {
  GrandArchiveAnyCard,
  GrandArchiveAbilityDefinition,
  GrandArchiveEffect,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";

function card(
  canonicalId: string,
  type: "ACTION" | "CHAMPION",
  abilities: readonly GrandArchiveAbilityDefinition[] = [],
): GrandArchiveAnyCard<GrandArchiveAbilityDefinition> {
  return {
    canonicalId,
    slug: canonicalId,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${canonicalId}:face:default`,
        catalogId: canonicalId,
        name: canonicalId,
        cost: type === "CHAMPION" ? { kind: "memory", amount: 0 } : { kind: "reserve", amount: 0 },
        typeLine: { supertypes: [], types: [type], classes: ["MAGE"], subtypes: [] },
        elements: ["NORM"],
        ...(type === "ACTION" ? { speed: "slow" as const } : {}),
        stats: type === "CHAMPION" ? { level: 0, life: 20 } : {},
        rulesText: "",
        abilities,
      },
    },
  };
}

const secret = card("tracked-secret", "ACTION");
const other = card("other-card", "ACTION");
const foe = card("foe", "CHAMPION");
type TestZone = "hand" | "memory" | "graveyard" | "banishment";
function fixture(
  from: TestZone,
  to: TestZone,
  show: "reveal" | "look-at" | "hidden",
  filter: boolean,
  matching = true,
) {
  const abilityId = "tracking-a1";
  const visibility: GrandArchiveEffect | undefined =
    show === "hidden"
      ? undefined
      : {
          kind: show,
          player: "controller",
          selection: {
            id: "visible",
            kind: "choice",
            declared: "resolution",
            chooser: "controller",
            count: { kind: "all" },
            unique: true,
            candidates: {
              kind: "card",
              zones: [from],
              player: "controller",
              relationship: "zone-of",
            },
          },
        };
  const transfer: GrandArchiveEffect = {
    kind: "move",
    subject: { kind: "each", collection: { zones: [from], player: "controller" } },
    destination: { zone: to },
  };
  const champion = card("tracking", "CHAMPION", [
    {
      id: abilityId,
      text: "Move the card.",
      kind: "activated",
      activation: "ability",
      speed: "slow",
      cost: { kind: "pay-reserve", amount: 0 },
      effect: visibility ? { kind: "sequence", effects: [visibility, transfer] } : transfer,
    },
    {
      id: "tracking-a2",
      text: "Track the move.",
      kind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "card-moved",
          from,
          to,
          subject: {
            kind: "event-object",
            owner: "controller",
            ...(filter ? { filter: { kind: "name", value: secret.slug } } : {}),
          },
        },
      },
      effect: { kind: "add-counter", subject: { kind: "source" }, counter: "buff", amount: 1 },
    },
  ]);
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { champion, zones: { [from]: [matching ? secret : other] } },
    playerTwo: { champion: foe },
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  const id = p.card(matching ? secret : other, { zone: from }).objectId;
  const leader = p.card(champion).objectId;
  p.activateAbility(champion, abilityId);
  const status = game.resolveStackUntilChoice();
  expect(status, JSON.stringify(game.state.decision)).toBe("stack-empty");
  expect(game.state.objects[id]?.zone).toBe(to);
  return { game, p, q, leader, id };
}

describe("Tracking Information 3", () => {
  for (const [from, to, show, filter, matching, triggers] of [
    ["hand", "memory", "hidden", true, true, false],
    ["memory", "hand", "hidden", true, true, false],
    ["hand", "memory", "look-at", true, true, false],
    ["hand", "memory", "reveal", true, true, true],
    ["hand", "memory", "reveal", true, false, false],
    ["memory", "hand", "hidden", false, true, true],
    ["graveyard", "memory", "hidden", true, true, true],
    ["memory", "banishment", "hidden", true, true, true],
    ["graveyard", "banishment", "hidden", true, true, true],
  ] as const) {
    it(`${from} to ${to}, ${show}, filter=${filter}, matches=${matching}`, () => {
      const { game, p, q, leader, id } = fixture(from, to, show, filter, matching);
      expect(game.state.objects[leader]?.counters.buff ?? 0).toBe(triggers ? 1 : 0);
      if (to === "memory" || to === "hand") {
        const zone = game.view(q.id).players.find((v) => v.id === p.id)!.zones[to];
        expect(zone).toMatchObject({ visibility: "hidden", revealedObjects: [] });
        expect(JSON.stringify(zone)).not.toContain(id);
      }
    });
  }
});
