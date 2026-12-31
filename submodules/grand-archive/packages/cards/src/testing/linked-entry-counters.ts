import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveCard,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "./champion-lineage.ts";
import { enableAllTestElements, requireSingleFace } from "./class-bonus-test-champion.ts";
import { resolveEntryTop } from "./imbued-entry.ts";
import { trainingSword } from "../cards/AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { expect } from "vitest";
import { reclaim } from "../cards/DOA/actions/reclaim.ts";

const target: GrandArchiveTargetDeclaration = {
  id: "fixture-object",
  kind: "target",
  declared: "announcement",
  chooser: "controller",
  count: { kind: "exactly", amount: 1 },
  unique: true,
  candidates: {
    kind: "object",
    zones: ["field"],
    filter: { kind: "not", filter: { kind: "type", oneOf: ["CHAMPION"] } },
  },
};
/** Explicit synthetic controls seed/change counters and remove objects through public abilities. */
export function linkedEntryFixture(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  actor = "p1",
  opposingHost = false,
  initial = 0,
  hostCard: GrandArchiveAnyCard<GrandArchiveAbilityDefinition> = trainingSword,
) {
  const base = enableAllTestElements(lineageTestChampion("Linked Entry", 0)),
    face = requireSingleFace(base);
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        abilities: [
          ...face.abilities,
          ...(["add", "remove"] as const).map(
            (operation, i): GrandArchiveAbilityDefinition => ({
              id: `linked-entry-a${i + 1}`,
              kind: "activated",
              activation: "ability",
              text: `Test: ${operation} X static counters.`,
              cost: { kind: "pay-reserve", amount: 0 },
              variables: [{ symbol: "X", kind: "chosen", minimum: 0 }],
              targets: [target],
              effect: {
                kind: operation === "add" ? "add-counter" : "remove-counter",
                subject: { kind: "bound", binding: target.id },
                counter: "static",
                amount: { kind: "variable", symbol: "X" },
              },
            }),
          ),
          {
            id: "linked-entry-a3",
            kind: "activated",
            activation: "ability",
            text: "Test: Banish target object.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets: [target],
            effect: {
              kind: "move",
              subject: { kind: "bound", binding: target.id },
              from: "field",
              destination: { zone: "banishment" },
            },
          },
          {
            id: "linked-entry-a4",
            kind: "activated",
            activation: "ability",
            text: "Test: Negate target trigger.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets: [
              {
                ...target,
                id: "fixture-trigger",
                candidates: {
                  kind: "stack-item",
                  itemTypes: ["ability"],
                  abilityKinds: ["triggered"],
                },
              },
            ],
            effect: { kind: "negate", subject: { kind: "bound", binding: "fixture-trigger" } },
          },
        ],
      },
    },
  };
  const cardFace = card.layout.kind === "single-faced" ? card.layout.face : card.layout.defaultFace;
  const material = cardFace.cost.kind === "memory";
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      field: [hostCard],
      hand: [
        ...(material ? [] : [card, card]),
        reclaim,
        ...Array.from({ length: 6 }, () => woodlandSquirrels),
      ],
      memory: material ? [woodlandSquirrels] : [],
      "material-deck": material ? [card] : [],
      "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: material ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    q = game.player(actor === "p1" ? "p2" : "p1"),
    source = p.cards(card)[0]!,
    host = (opposingHost ? q : p).card(hostCard, { zone: "field" }),
    other = (opposingHost ? p : q).card(hostCard, { zone: "field" }),
    hero = p.card(champion);
  const modify = (operation: "add" | "remove", amount: number, targetId = host.objectId) => {
    p.activateAbility(hero, operation === "add" ? "linked-entry-a1" : "linked-entry-a2", {
      variables: { X: amount },
      targets: { [target.id]: [targetId] },
    });
    resolveEntryTop(game);
  };
  const banish = (targetId: typeof host.objectId) => {
    p.activateAbility(hero, "linked-entry-a3", { targets: { [target.id]: [targetId] } });
    resolveEntryTop(game);
  };
  const targets = { "intrinsic-link-target": [host.objectId] };
  if (material) p.materialize(source, { targets });
  else
    p.activate(source, {
      targets,
      reservePayment: [
        { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
      ],
    });
  if (initial) modify("add", initial);
  expect(game.state.objects[host.objectId]?.counters.static ?? 0).toBe(initial);
  expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
  resolveEntryTop(game);
  expect(game.state.objects[source.objectId]?.hostId).toBe(host.objectId);
  expect(game.state.stack).toMatchObject([
    { kind: "triggered-ability", sourceId: source.objectId },
  ]);
  const negate = () => {
    const trigger = game.state.stack.at(-1)!;
    p.activateAbility(hero, "linked-entry-a4", { targets: { "fixture-trigger": [trigger.id] } });
    resolveEntryTop(game);
  };
  return { game, p, q, source, host, other, modify, banish, negate, champion };
}
