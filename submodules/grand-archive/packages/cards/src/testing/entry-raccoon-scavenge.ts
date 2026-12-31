import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveCard,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { bannerRaccoon } from "../cards/RDO/allies/banner-raccoon.ts";
import { buddyRaccoon } from "../cards/RDO/allies/buddy-raccoon.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";
/** Synthetic main-deck Raccoon item proves the filter also requires ALLY. */
const nonAlly: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "raccoon-scavenge-non-ally",
  slug: "raccoon-scavenge-non-ally",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "raccoon-scavenge-non-ally:face:default",
      catalogId: "raccoon-scavenge-non-ally",
      name: "Raccoon filter probe",
      cost: { kind: "reserve", amount: 1 },
      typeLine: { supertypes: [], types: ["ITEM"], classes: ["TAMER"], subtypes: ["RACCOON"] },
      elements: ["NORM"],
      stats: {},
      rulesText: "",
      abilities: [],
    },
  },
};
export function proveEntryRaccoonScavenge(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  material: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const eligible of [bannerRaccoon, buddyRaccoon])
      for (const position of [0, 5, 6, "none", "short", "empty"] as const)
        it(`${actor}: ${eligible.slug}, first match=${position}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(card, false, "activation-discount");
          const deckCards = Array.from(
            { length: position === "empty" ? 0 : position === "short" ? 3 : 9 },
            (_, index) => (index % 2 ? nonAlly : woodlandSquirrels),
          );
          const arranged: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>[] = [...deckCards];
          if (typeof position === "number") {
            arranged[position] = eligible;
            arranged[8] = eligible;
          }
          let game = GrandArchiveTestEngine.startFixture({
            phase: material ? "materialize" : "main",
            playerOne: {
              id: actor,
              champion,
              preserveMainDeckOrder: true,
              zones: {
                hand: material
                  ? []
                  : [card, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
                memory: material ? [woodlandSquirrels] : [],
                "material-deck": material ? [card] : [],
                "main-deck": arranged,
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: { hand: [woodlandSquirrels], "main-deck": [eligible] },
            },
          });
          let p = game.player(actor);
          const deck = p.zone("main-deck"),
            opponent = game.player(other).zone("main-deck");
          expect(deck.map((ref) => ref.definitionId)).toEqual(
            arranged.map((definition) => definition.canonicalId),
          );
          if (material) p.materialize(card);
          else
            p.activate(card, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((ref) => ({ kind: "card", cardId: ref.objectId })),
            });
          p.pass();
          game.player(other).pass();
          expect(p.zone("main-deck")).toEqual(deck);
          expect(game.state.stack).toHaveLength(1);
          const snapshot = JSON.parse(
            JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)),
          );
          passEffectsStack(game);
          const firstDeck = p.zone("main-deck"),
            firstHand = p.zone("hand");
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(game.program, snapshot),
          );
          p = game.player(actor);
          passEffectsStack(game);
          expect(p.zone("main-deck")).toEqual(firstDeck);
          expect(p.zone("hand")).toEqual(firstHand);
          const hit = typeof position === "number" && position < 6;
          const revealed = hit ? position + 1 : Math.min(6, deck.length);
          const taken = hit ? deck[position] : undefined;
          expect(p.zone("hand")).toEqual(taken ? [taken] : []);
          const remainder = deck
            .slice(0, revealed)
            .filter((ref) => ref.objectId !== taken?.objectId);
          const current = p.zone("main-deck");
          expect(current.slice(0, deck.length - revealed)).toEqual(deck.slice(revealed));
          expect(new Set(current.slice(deck.length - revealed))).toEqual(new Set(remainder));
          expect(game.player(other).zone("main-deck")).toEqual(opponent);
          expect(game.state.winnerIds).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });
}
