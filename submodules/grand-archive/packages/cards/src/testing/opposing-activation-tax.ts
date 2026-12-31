import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveElement,
} from "@tcg/grand-archive-types";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "./class-bonus-test-champion.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
// Explicit blank Shenju ally isolates the supporting subtype without transformed-card abilities.
const shenju: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
  ...woodlandSquirrels,
  canonicalId: "tax-shenju",
  slug: "tax-shenju",
  layout: {
    kind: "single-faced",
    face: {
      ...requireSingleFace(woodlandSquirrels),
      id: "tax-shenju:face:default",
      catalogId: "tax-shenju",
      name: "Tax Shenju",
      typeLine: { supertypes: [], types: ["ALLY"], classes: ["TAMER"], subtypes: ["SHENJU"] },
      abilities: [],
    },
  },
};

export function proveOpposingActivationTax(
  card: GrandArchiveCard<GrandArchiveAbilityDefinition>,
  gate: "shenju" | "distant" | "water",
) {
  for (const classBonus of gate === "distant" ? [false, true] : [true])
    for (const actor of ["p1", "p2"])
      for (const enabled of [false, true])
        for (const ownTurn of [false, true])
          for (const own of [false, true])
            for (const matches of [false, true])
              it(`${actor}: ${gate}, class=${classBonus}, enabled=${enabled}, ownTurn=${ownTurn}, own activation=${own}, element matches=${matches}`, () => {
                const other = actor === "p1" ? "p2" : "p1";
                const champion = enableAllTestElements(
                  createClassBonusTestChampion(card, classBonus, "activation-discount"),
                );
                const base = entryConditionResponse(`tax-probe-${gate}-${matches}`, {
                  kind: "no-op",
                });
                const element: GrandArchiveElement = matches
                  ? gate === "shenju"
                    ? "LUXEM"
                    : "WATER"
                  : "NORM";
                const spell = {
                  ...base,
                  layout: {
                    kind: "single-faced" as const,
                    face: { ...requireSingleFace(base), elements: [element] },
                  },
                };
                const distant = entryConditionResponse("tax-distant", {
                  kind: "set-object-state",
                  subject: { kind: "champion", player: "controller" },
                  state: "distant",
                  value: enabled,
                });
                let game = GrandArchiveTestEngine.startFixture({
                  playerOne: {
                    id: actor,
                    champion,
                    zones: {
                      field: [card, ...(gate === "shenju" && enabled ? [shenju] : [])],
                      hand: [spell, distant, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
                      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                    },
                  },
                  playerTwo: {
                    id: other,
                    champion,
                    zones: {
                      hand: [spell, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
                      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                    },
                  },
                });
                if (gate === "distant") {
                  game.player(actor).activate(distant);
                  passEffectsStack(game);
                }
                if (!ownTurn) advanceToMain(game, other);
                const caster = own ? actor : other;
                const wait = game.waitState();
                if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                if (wait.playerId !== caster) game.player(wait.playerId).pass();
                const taxed =
                  !own &&
                  (gate === "shenju"
                    ? enabled && matches
                    : gate === "water"
                      ? ownTurn && matches
                      : classBonus && enabled && ownTurn);
                const pay = (n: number) =>
                  game
                    .player(caster)
                    .cards(woodlandSquirrels, { zone: "hand" })
                    .slice(0, n)
                    .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
                if (taxed) {
                  const before = game.state;
                  expect(() =>
                    game.player(caster).activate(spell, { reservePayment: pay(1) }),
                  ).toThrow();
                  expect(game.state).toEqual(before);
                }
                game = GrandArchiveTestEngine.fromState(
                  game.program,
                  restoreGrandArchiveMatchSnapshot(
                    game.program,
                    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                  ),
                );
                const payment = pay(taxed ? 2 : 0);
                game.player(caster).activate(spell, { reservePayment: payment });
                for (const cost of payment)
                  expect(game.state.objects[cost.cardId]!.zone).toBe("memory");
                passEffectsStack(game);
                expect(game.player(caster).card(spell).objectId).toBeDefined();
                expect(game.state.objects[game.player(caster).card(spell).objectId]!.zone).toBe(
                  "graveyard",
                );
              });
}

import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { lesserBoonOfDistance } from "../cards/PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../cards/PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../cards/PP1/tokens/pantheon-barrier.ts";

export function provePantheonOpposingTax(
  card: GrandArchiveCard<GrandArchiveAbilityDefinition>,
  gate: "shenju" | "distant" | "water",
) {
  for (const actor of ["p1", "p2", "p3"])
    for (const caster of ["p1", "p2", "p3"])
      it(`Pantheon: ${actor}'s tax applies to ${caster === actor ? "self" : caster}`, () => {
        const base = enableAllTestElements(
          createClassBonusTestChampion(card, true, "activation-discount"),
        );
        const face = requireSingleFace(base);
        const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
          ...base,
          layout: {
            kind: "single-faced",
            face: {
              ...face,
              abilities: [
                ...face.abilities,
                {
                  id: "opposing-tax-setup-a1",
                  kind: "activated",
                  activation: "ability",
                  text: "Synthetic tax setup.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "sequence",
                    effects: [
                      {
                        kind: "generate",
                        card: card.canonicalId,
                        player: "controller",
                        destination: { zone: "field" },
                      },
                      {
                        kind: "generate",
                        card: shenju.canonicalId,
                        player: "controller",
                        destination: { zone: "field" },
                      },
                      {
                        kind: "set-object-state",
                        subject: { kind: "source" },
                        state: "distant",
                        value: true,
                      },
                      { kind: "draw", player: "each-player", amount: 4 },
                    ],
                  },
                },
              ],
            },
          },
        };
        const action = entryConditionResponse(`pantheon-tax-${gate}`, { kind: "no-op" });
        const element: GrandArchiveElement = gate === "shenju" ? "LUXEM" : "WATER";
        const spell = {
          ...action,
          layout: {
            kind: "single-faced" as const,
            face: { ...requireSingleFace(action), elements: [element] },
          },
        };
        const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
          id,
          name: id,
          startingChampionDefinitionId: champion.canonicalId,
          mainDeck: [{ definitionId: spell.canonicalId, count: 40 }],
          materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
          pantheon: {
            lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
            greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
            barrierDefinitionId: pantheonBarrier.canonicalId,
          },
        });
        let game = GrandArchiveTestEngine.start(
          [
            champion,
            card,
            shenju,
            spell,
            lesserBoonOfDistance,
            greaterBoonOfDetachment,
            pantheonBarrier,
          ],
          {
            mode: "pantheon",
            randomSeed: 43,
            firstPlayerId: actor,
            players: [setup("p1"), setup("p2"), setup("p3")],
          },
          { validateDeckConstruction: false, skipPregameForTests: true },
        );
        advanceToMain(game, actor);
        game.player(actor).activateAbility(champion, "opposing-tax-setup-a1");
        passEffectsStack(game);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        for (let i = 0; i < 3; i++) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          if (wait.playerId === caster) break;
          game.player(wait.playerId).pass();
        }
        expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: caster });
        const cards = game.player(caster).cards(spell, { zone: "hand" });
        const source = cards[0]!;
        const payment = cards
          .slice(1, 3)
          .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
        expect(payment).toHaveLength(2);
        if (caster !== actor) {
          const before = game.state;
          expect(() =>
            game.player(caster).activate(source, { reservePayment: payment.slice(0, 1) }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        game.player(caster).activate(source, { reservePayment: caster === actor ? [] : payment });
        passEffectsStack(game);
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        if (caster !== actor)
          for (const cost of payment) expect(game.state.objects[cost.cardId]!.zone).toBe("memory");
      });
}
