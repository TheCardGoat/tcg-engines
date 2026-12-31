import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveObjectId } from "@tcg/grand-archive-engine/runtime";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { expect, it } from "vitest";
import { trainingSword } from "../cards/AMB/weapons/training-sword.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { blueSlime } from "../cards/DOA/allies/blue-slime.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../cards/DOA/allies/gray-wolf.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { productionCrawldroid } from "../cards/PRD/allies/production-crawldroid.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "./class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";
import { restoreImbuedEntry } from "./imbued-entry.ts";

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

export function fireballFixture(amount: number, spells: number) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(fireball, true, "activation-discount"),
      amount - 1,
    ),
  );
  return {
    champion,
    zones: {
      hand: [
        ...Array.from({ length: spells }, () => fireball),
        ...Array.from({ length: spells * 2 }, () => woodlandSquirrels),
      ],
      "main-deck": [woodlandSquirrels, woodlandSquirrels],
    },
  };
}

/** Pay for each real damage event separately. Pass only if the other player has opportunity. */
export function castFireball(
  game: GrandArchiveTestEngine,
  casterId: string,
  target: GrandArchiveObjectId,
) {
  const wait = game.waitState();
  if (wait.kind === "opportunity" && wait.playerId !== casterId) game.player(wait.playerId).pass();
  const caster = game.player(casterId);
  caster.activate(caster.cards(fireball, { zone: "hand" })[0]!, {
    reservePayment: caster
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
    targets: { "target-1": [target] },
  });
  passEffectsStack(game);
}

export function proveRestPrevention({
  card,
  abilityId,
  protects,
  capacity,
  instance = false,
}: {
  card: Card;
  abilityId: string;
  protects: "champion" | "another friendly Slime" | "Animal" | "Neos";
  capacity: number;
  instance?: boolean;
}) {
  const ally = {
    champion: undefined,
    "another friendly Slime": blueSlime,
    Animal: giantTortoise,
    Neos: productionCrawldroid,
  }[protects];
  const wrongAlly = ally === giantTortoise ? productionCrawldroid : giantTortoise;
  for (const actor of ["player-one", "player-two"] as const)
    for (const own of protects === "another friendly Slime" ? [true] : [true, false])
      for (const [amount, expired] of [
        [1, false],
        [3, false],
        [1, true],
      ] as const) {
        it(`${actor} rests to protect ${protects}, own=${own}, incoming=${amount}, expired=${expired}`, () => {
          const champion = createClassBonusTestChampion(card, false, "activation-discount");
          const friendly = {
            champion,
            zones: {
              field: [card, trainingSword, wrongAlly, ...(ally ? [ally] : [])],
              "main-deck": [woodlandSquirrels, woodlandSquirrels],
            },
          };
          const mage = fireballFixture(amount, 4);
          const opponent = {
            ...mage,
            zones: { ...mage.zones, field: [grayWolf, ...(ally ? [ally] : [])] },
          };
          let game = GrandArchiveTestEngine.startFixture(
            actor === "player-one"
              ? { playerOne: friendly, playerTwo: opponent }
              : { firstPlayer: "playerTwo", playerOne: opponent, playerTwo: friendly },
          );
          const p = game.player(actor),
            q = game.player(actor === "player-one" ? "player-two" : "player-one");
          const source = p.card(card),
            target = own ? p.card(ally ?? champion) : q.card(ally ?? mage.champion);
          const invalid = [
            p.card(trainingSword),
            p.card(wrongAlly),
            ...(protects === "another friendly Slime" ? [source, q.card(blueSlime)] : []),
          ];
          for (const bad of invalid) {
            const before = game.state;
            expect(() =>
              p.activateAbility(source, abilityId, { targets: { "target-1": [bad.objectId] } }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          p.activateAbility(source, abilityId, { targets: { "target-1": [target.objectId] } });
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          expect(game.state.stack).toHaveLength(1);
          expect(() =>
            p.activateAbility(source, abilityId, { targets: { "target-1": [target.objectId] } }),
          ).toThrow();
          passEffectsStack(game);
          if (expired) advanceToMain(game, q.id);
          const other = p.card(wrongAlly);
          castFireball(game, q.id, other.objectId);
          expect(game.markedDamage(other.objectId)).toBe(amount);
          const hits = amount === 1 ? 3 : 1;
          for (let i = 1; i <= hits; i++) {
            castFireball(game, q.id, target.objectId);
            const prevented = expired ? 0 : Math.min(capacity, instance ? amount : i * amount);
            expect(game.markedDamage(target.objectId)).toBe(i * amount - prevented);
            if (i === 1) game = restoreImbuedEntry(game);
          }
        });
      }
}
