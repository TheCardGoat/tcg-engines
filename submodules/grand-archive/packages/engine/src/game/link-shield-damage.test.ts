import { expect, it } from "vitest";
import {
  aquatechShield,
  giantTortoise,
  spiritOfWater,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveAbilityDefinition,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { observeGrandArchiveCommittedEvent } from "../kernel/observed-events.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
const targets: readonly GrandArchiveTargetDeclaration[] = [
  {
    id: "host",
    kind: "target",
    declared: "announcement",
    chooser: "controller",
    count: { kind: "exactly", amount: 1 },
    candidates: {
      kind: "object",
      zones: ["field"],
      player: "controller",
      filter: { kind: "type", oneOf: ["ALLY"] },
    },
  },
];
function source(temporary: number): GrandArchiveCard<GrandArchiveAbilityDefinition> {
  return {
    canonicalId: "shield-damage-probe",
    slug: "shield-damage-probe",
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: "shield-damage-probe:face:default",
        catalogId: "shield-damage-probe",
        name: "Shield damage probe",
        cost: { kind: "reserve", amount: 0 },
        elements: ["NORM"],
        stats: {},
        typeLine: { types: ["ITEM"], classes: ["MAGE"], subtypes: [], supertypes: [] },
        rulesText: "Public damage and sacrifice probes.",
        abilities: [
          {
            id: "shieldDamage-a1",
            kind: "activated",
            activation: "ability",
            text: "Mark damage.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets,
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "add-counter",
                  subject: { kind: "bound", binding: "host" },
                  counter: "damage",
                  amount: 1,
                },
                {
                  kind: "deal-damage",
                  recipient: { kind: "bound", binding: "host" },
                  amount: temporary,
                  preventable: false,
                },
              ],
            },
          },
          {
            id: "shieldDamage-a2",
            kind: "activated",
            activation: "ability",
            text: "Sacrifice an ally.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets,
            effect: { kind: "sacrifice", subject: { kind: "bound", binding: "host" } },
          },
          {
            id: "shieldDamage-a3",
            kind: "activated",
            activation: "ability",
            text: "Sacrifice an ally: mark payment.",
            cost: { kind: "sacrifice", subject: { kind: "bound", binding: "host" } },
            targets,
            effect: {
              kind: "add-counter",
              subject: { kind: "source" },
              counter: { named: "paid" },
              amount: 1,
            },
          },
          {
            id: "shieldDamage-a4",
            kind: "activated",
            activation: "ability",
            text: "Destroy an ally.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets,
            effect: { kind: "destroy", subject: { kind: "bound", binding: "host" } },
          },
          {
            id: "shieldDamage-a5",
            kind: "activated",
            activation: "ability",
            text: "Banish an ally.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets,
            effect: { kind: "banish-object", subject: { kind: "bound", binding: "host" } },
          },
        ],
      },
    },
  };
}
function settle(game: GrandArchiveTestEngine) {
  for (let i = 0; i < 24 && game.state.stack.length; i++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}
function linkedShield(actor: string, temporary: number) {
  const probe = source(temporary);
  const setup = (id: string) => ({
    id,
    champion: spiritOfWater,
    zones: {
      field: [probe, giantTortoise, giantTortoise],
      hand: [aquatechShield, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: setup("p1"),
    playerTwo: setup("p2"),
  });
  const player = game.player(actor);
  const [host, other] = player.cards(giantTortoise, { zone: "field" });
  if (!host || !other) throw new Error("Missing allies");
  const shield = player.card(aquatechShield).objectId;
  player.activate(aquatechShield, {
    targets: { "intrinsic-link-target": [host.objectId] },
    reservePayment: player
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  settle(game);
  expect(game.state.objects[shield]?.hostId).toBe(host.objectId);
  return { game, probe, player, host, other, shield };
}

for (const actor of ["p1", "p2"])
  for (const temporary of [0, 2])
    for (const method of ["effect", "cost", "destroy"] as const)
      it(`${actor}: ${method} clears temporary=${temporary}, preserves damage counters`, () => {
        const {
          game: initial,
          probe,
          player,
          host,
          other,
          shield,
        } = linkedShield(actor, temporary);
        for (const ally of [host, other]) {
          player.activateAbility(probe, "shieldDamage-a1", { targets: { host: [ally.objectId] } });
          settle(initial);
          expect(initial.state.objects[ally.objectId]!.temporaryDamage).toBe(temporary);
          expect(initial.state.objects[ally.objectId]!.damage).toBe(1);
        }
        const game = GrandArchiveTestEngine.fromState(
          initial.program,
          restoreGrandArchiveMatchSnapshot(
            initial.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(initial.state))),
          ),
        );
        const history = game.state.eventHistory.length;
        game
          .player(actor)
          .activateAbility(
            probe,
            method === "cost"
              ? "shieldDamage-a3"
              : method === "effect"
                ? "shieldDamage-a2"
                : "shieldDamage-a4",
            { targets: { host: [host.objectId] } },
          );
        if (method === "cost") {
          expect(game.state.objects[shield]!.zone).toBe("graveyard");
          expect(game.state.objects[host.objectId]!.temporaryDamage).toBe(0);
        }
        settle(game);
        expect(game.state.objects[host.objectId]!.zone).toBe("field");
        expect(game.state.objects[shield]!.zone).toBe("graveyard");
        expect(game.state.objects[host.objectId]!.temporaryDamage).toBe(0);
        expect(game.state.objects[host.objectId]!.damage).toBe(1);
        expect(game.state.objects[other.objectId]!.temporaryDamage).toBe(temporary);
        expect(game.state.objects[other.objectId]!.damage).toBe(1);
        const events = game.state.eventHistory.slice(history);
        const moved = events.find((e) => e.type === "object-moved" && e.objectId === shield);
        expect(moved?.cause).toMatchObject({
          kind: "rule",
          rule:
            method === "destroy"
              ? "link-shield-destroy-replacement"
              : "link-shield-sacrifice-replacement",
        });
        // Destruction 3 includes sacrifices. Link Shield 2 preserves the sacrifice
        // for its observers, but neither event may refer to the protected ally.
        const departures = events
          .flatMap(observeGrandArchiveCommittedEvent)
          .filter((e) => e.name === "object-destroyed" || e.name === "object-sacrificed")
          .map(({ name, subjectId }) => [name, subjectId]);
        expect(departures).toEqual(
          method === "destroy"
            ? [["object-destroyed", shield]]
            : [
                ["object-destroyed", shield],
                ["object-sacrificed", shield],
              ],
        );
        if (method === "cost")
          expect(
            game.state.objects[game.player(actor).card(probe).objectId]!.counters["named:paid"],
          ).toBe(1);
      });

it.each(["p1", "p2"])(
  "%s: banishing the host breaks the link and only destroys the shield",
  (actor) => {
    const { game, player, host, shield, probe } = linkedShield(actor, 0);
    const history = game.state.eventHistory.length;
    player.activateAbility(probe, "shieldDamage-a5", { targets: { host: [host.objectId] } });
    settle(game);
    expect(game.state.objects[host.objectId]?.zone).toBe("banishment");
    expect(game.state.objects[shield]?.zone).toBe("graveyard");
    const observed = game.state.eventHistory
      .slice(history)
      .flatMap(observeGrandArchiveCommittedEvent);
    expect(observed.filter((e) => e.name === "object-destroyed").map((e) => e.subjectId)).toEqual([
      shield,
    ]);
    expect(observed.some((e) => e.name === "object-sacrificed")).toBe(false);
  },
);
