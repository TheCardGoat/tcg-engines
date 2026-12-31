import type { GrandArchiveTargetId } from "@tcg/grand-archive-engine/runtime";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveCard,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "./champion-lineage.ts";
import { enableAllTestElements, requireSingleFace } from "./class-bonus-test-champion.ts";
import { resolveEntryTop } from "./imbued-entry.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { reclaim } from "../cards/DOA/actions/reclaim.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { expect } from "vitest";

/** Blank champions with explicit public response controls; tested cards remain unmodified. */
export function recollectionFixture(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  owner = "p1",
  turn = owner,
  deckCount = 4,
  graveCount = 0,
) {
  const base = enableAllTestElements(lineageTestChampion("Recollection", 0));
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        abilities: [
          ...requireSingleFace(base).abilities,
          {
            id: "recollection-a1",
            kind: "activated",
            activation: "ability",
            text: "Test: Draw a card.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: { kind: "draw", player: "controller", amount: 1 },
          },
          {
            id: "recollection-a2",
            kind: "activated",
            activation: "ability",
            text: "Test: Negate target trigger.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets: [
              {
                id: "trigger",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "stack-item",
                  itemTypes: ["ability"],
                  abilityKinds: ["triggered"],
                },
              },
            ],
            effect: { kind: "negate", subject: { kind: "bound", binding: "trigger" } },
          },
          {
            id: "recollection-a3",
            kind: "activated",
            activation: "ability",
            text: "Test: Banish target non-champion object.",
            cost: { kind: "pay-reserve", amount: 0 },
            targets: [
              {
                id: "object",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  filter: { kind: "not", filter: { kind: "type", oneOf: ["CHAMPION"] } },
                },
              },
            ],
            effect: {
              kind: "move",
              subject: { kind: "bound", binding: "object" },
              destination: { zone: "banishment" },
            },
          },
        ],
      },
    },
  };
  const player = (id: string) => ({
    id,
    champion,
    preserveMainDeckOrder: true,
    zones: {
      field: id === owner ? [card] : [],
      memory: [woodlandSquirrels],
      graveyard: [reclaim, fireball, woodlandSquirrels].slice(0, graveCount),
      "main-deck": Array.from(
        { length: id === turn ? deckCount : 8 },
        (_, i) => [woodlandSquirrels, reclaim, fireball][i % 3]!,
      ),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: turn === "p1" ? "playerTwo" : "playerOne",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(owner),
    q = game.player(owner === "p1" ? "p2" : "p1"),
    source = p.card(card, { zone: "field" });
  const respond = (ability: "draw" | "negate" | "remove", target?: GrandArchiveTargetId) => {
    const actor = game.waitState();
    if (actor.kind !== "opportunity")
      throw new Error(`Expected response Opportunity, found ${actor.kind}`);
    const handle = game.player(actor.playerId);
    handle.activateAbility(
      champion,
      ({ draw: "recollection-a1", negate: "recollection-a2", remove: "recollection-a3" } as const)[
        ability
      ],
      target ? { targets: { [ability === "negate" ? "trigger" : "object"]: [target] } } : {},
    );
    resolveEntryTop(game);
  };
  const assertTrigger = (abilityId: string) =>
    expect(game.state.stack).toMatchObject([
      { kind: "triggered-ability", controllerId: owner, ability: { id: abilityId } },
    ]);
  return { game, p, q, source, champion, respond, assertTrigger };
}
