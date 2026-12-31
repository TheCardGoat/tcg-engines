import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { expect, it } from "vitest";
import { seekersRifle } from "../cards/ALC/weapons/seekers-rifle.ts";
import { trainingSword } from "../cards/AMB/weapons/training-sword.ts";
import { seersSword } from "../cards/DEMO22/weapons/seers-sword.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { steelSlug } from "../cards/MRC/items/steel-slug.ts";
import { platedBullet } from "../cards/P24/items/plated-bullet.ts";
import { createClassBonusTestChampion, requireSingleFace } from "./class-bonus-test-champion.ts";
import { lineageTestChampion } from "./champion-lineage.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

type Card = GrandArchiveCard<GrandArchiveAbilityDefinition, "card">;

// A legal zero-cost champion separates the Regalia restriction from the cost filter.
const levelOne = lineageTestChampion("Search", 1);
const zeroCostChampion: Card = {
  ...levelOne,
  layout: {
    kind: "single-faced",
    face: { ...requireSingleFace(levelOne), cost: { kind: "memory", amount: 0 } },
  },
};

const targets = {
  champion: { card: zeroCostChampion, memory: 0 },
  bullet: { card: platedBullet, memory: 0 },
  paidBullet: { card: steelSlug, memory: 1 },
  gun: { card: seekersRifle, memory: 0 },
  sword: { card: trainingSword, memory: 0 },
  paidSword: { card: seersSword, memory: 1 },
};

/** Search permission, card eligibility and the materialization payment are separate checks. */
export function proveMaterialDeckSearch(
  source: Card,
  options: {
    allowed: readonly (keyof typeof targets)[];
    filtered: boolean;
  } & ({ reserve: number; onEnter?: boolean } | { memory: number; classBonus?: boolean }),
) {
  const excluded = Object.values(targets)
    .filter((target) => !options.allowed.some((id) => targets[id] === target))
    .map(({ card }) => card);
  const reserve = "reserve" in options ? options.reserve : 0;
  const initialMemory = "memory" in options ? options.memory + 1 : 0;
  const remainingMemory = "memory" in options ? 1 : reserve;
  const sourceZone = "memory" in options || options.onEnter ? "field" : "graveyard";
  for (const actor of ["p1", "p2"]) {
    const opponent = actor === "p1" ? "p2" : "p1";
    function expectSourceResolved(game: GrandArchiveTestEngine) {
      // Leveling changes the active face of the existing champion.
      const definitions = game
        .player(actor)
        .zone(sourceZone)
        .map(
          ({ objectId, definitionId }) =>
            game.state.objects[objectId]?.activeDefinitionId ?? definitionId,
        );
      expect(definitions).toContain(source.canonicalId);
    }

    function start(deck: Card[], matching = true) {
      const champion = createClassBonusTestChampion(source, matching, "activation-discount");
      const setup = (id: string) => ({
        id,
        champion,
        zones: {
          hand:
            "reserve" in options
              ? [source, ...Array.from({ length: reserve }, () => woodlandSquirrels)]
              : [],
          memory: Array.from({ length: initialMemory }, () => woodlandSquirrels),
          "material-deck": "memory" in options ? [source, ...deck] : deck,
          banishment: deck,
        },
      });
      const game = GrandArchiveTestEngine.startFixture({
        phase: "memory" in options ? "materialize" : "main",
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: setup("p1"),
        playerTwo: setup("p2"),
      });
      const player = game.player(actor);
      if ("memory" in options) player.materialize(source);
      else
        player.activate(source, {
          reservePayment: player
            .cards(woodlandSquirrels, { zone: "hand" })
            .map(({ objectId }) => ({ kind: "card", cardId: objectId })),
        });
      passEffectsStack(game);
      expect(player.zone("memory")).toHaveLength(remainingMemory);
      return game;
    }

    if ("memory" in options && options.classBonus) {
      it(`${actor}: does not offer a Bullet without the class bonus`, () => {
        const game = start([platedBullet], false);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        expect(game.player(actor).cards(source, { zone: "field" })).toHaveLength(1);
        expect(game.player(actor).cards(platedBullet, { zone: "material-deck" })).toHaveLength(1);
      });
    }

    it(`${actor}: completes with no legal cards and spends no additional memory`, () => {
      const game = start(excluded);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expectSourceResolved(game);
    });

    for (const key of options.allowed) {
      const { card, memory } = targets[key];
      it(`${actor}: materializes ${card.slug} from the correct deck for ${memory} memory`, () => {
        const game = start(Object.values(targets).map((target) => target.card));
        const player = game.player(actor);
        const chosen = player.card(card, { zone: "material-deck" }).objectId;
        const invalid = [
          player.card(card, { zone: "banishment" }).objectId,
          game.player(opponent).card(card, { zone: "material-deck" }).objectId,
          ...excluded.map((target) => player.card(target, { zone: "material-deck" }).objectId),
        ];
        const before = structuredClone(game.state);
        for (const answer of [...invalid.map((id) => [id]), [chosen, chosen]]) {
          expect(() => answerDecision(game, "resolve-effect-choice", answer)).toThrow();
          expect(game.state).toEqual(before);
        }
        if (options.filtered) {
          const declined = GrandArchiveTestEngine.fromState(game.program, structuredClone(before));
          answerDecision(declined, "resolve-effect-choice", []);
          passEffectsStack(declined);
          expect(declined.state.stack).toHaveLength(0);
          expect(declined.state.objects[chosen]?.zone).toBe("material-deck");
          expect(declined.player(actor).zone("memory")).toHaveLength(remainingMemory);
        } else {
          expect(() => answerDecision(game, "resolve-effect-choice", [])).toThrow();
          expect(game.state).toEqual(before);
        }
        answerDecision(game, "resolve-effect-choice", [chosen]);
        passEffectsStack(game);
        expect(game.state.decision).toMatchObject({
          kind: "announce-effect-materialization",
          playerId: actor,
          cardId: chosen,
        });
        const restored = GrandArchiveTestEngine.fromState(
          game.program,
          structuredClone(game.state),
        );
        answerDecision(restored, "announce-effect-materialization", {});
        passEffectsStack(restored);
        if (key === "champion") {
          expect(
            restored
              .player(actor)
              .zone("field")
              .some(
                ({ objectId }) =>
                  restored.state.objects[objectId]?.activeDefinitionId === card.canonicalId,
              ),
          ).toBe(true);
        } else {
          expect(restored.state.objects[chosen]?.zone).toBe("field");
        }
        expect(restored.player(actor).zone("memory")).toHaveLength(remainingMemory - memory);
        expect(restored.player(opponent).zone("memory")).toHaveLength(initialMemory);
        expectSourceResolved(restored);
        expect(restored.state.stack).toHaveLength(0);
        expect(restored.state.decision).toBeNull();
      });
    }
  }
}
