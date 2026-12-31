import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { alchemistsCauldron } from "./alchemists-cauldron.ts";
import { combustiblePotion } from "./combustible-potion.ts";
import { soothingPotion } from "./soothing-potion.ts";
import { speedPotion } from "./speed-potion.ts";
import { condensedSupernova } from "../../ALC/items/condensed-supernova.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { razorvine } from "../../ALC/tokens/razorvine.ts";
import { silvershine } from "../../ALC/tokens/silvershine.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
const herbs = [blightroot, fraysia, manaroot, razorvine, silvershine, springleaf];
function fixture(actor: string, bonus = true, seed = 1) {
  const owner = {
    champion: lineageTestChampion(bonus ? "Arisanna" : "Other", 0),
    zones: {
      field: [alchemistsCauldron],
      hand: [
        combustiblePotion,
        soothingPotion,
        speedPotion,
        condensedSupernova,
        giantTortoise,
        ...Array.from({ length: 24 }, () => woodlandSquirrels),
      ],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  };
  const foe = {
    champion: lineageTestChampion("Opponent", 0),
    zones: {
      hand: [speedPotion, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  };
  return GrandArchiveTestEngine.startFixture({
    randomSeed: seed,
    definitions: herbs,
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
    playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
  });
}
function payment(game: GrandArchiveTestEngine, actor: string, n: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, n)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function restore(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(game.program, serializeGrandArchiveMatchSnapshot(game.state)),
  );
}

/** @covers Bt9xeTum94-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const seed of [1, 2, 3])
      it(`${actor}: Arisanna=${bonus}, Gather seed=${seed}`, () => {
        let game = fixture(actor, bonus, seed);
        const p = game.player(actor),
          source = p.card(alchemistsCauldron).objectId;
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(alchemistsCauldron, "Bt9xeTum94-a1", {
            reservePayment: payment(game, actor, 2),
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        if (!bonus) {
          expect(() =>
            p.activateAbility(alchemistsCauldron, "Bt9xeTum94-a1", {
              reservePayment: payment(game, actor, 3),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(alchemistsCauldron, "Bt9xeTum94-a1", {
          reservePayment: payment(game, actor, 3),
        });
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.zones[p.id].memory).toHaveLength(3);
        expect(Object.values(game.state.objects).filter((o) => o.isToken)).toHaveLength(0);
        game = restore(game);
        passEffectsStack(game);
        const tokens = Object.values(game.state.objects).filter((o) => o.isToken);
        expect(tokens).toHaveLength(2);
        for (const token of tokens) {
          expect(herbs.map((h) => h.canonicalId)).toContain(token.definitionId);
          expect(token).toMatchObject({ controllerId: p.id, ownerId: p.id, zone: "field" });
          expect(token.states.has("rested")).toBe(false);
        }
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });

for (const actor of ["p1", "p2"])
  for (const laterTurn of [false, true])
    it(`${actor}: permanent Potion-only waiver, later turn=${laterTurn}`, () => {
      let game = fixture(actor);
      const other = actor === "p1" ? "p2" : "p1";
      const source = game.player(actor).card(alchemistsCauldron).objectId;
      const before = structuredClone(game.state);
      expect(() =>
        game.player(actor).activate(speedPotion, { reservePayment: payment(game, actor, 3) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      game.player(actor).activateAbility(alchemistsCauldron, "Bt9xeTum94-a1", {
        reservePayment: payment(game, actor, 3),
      });
      passEffectsStack(game);
      game = restore(game);
      if (laterTurn) {
        advanceToMain(game, other);
        const opponent = structuredClone(game.state);
        expect(() =>
          game.player(other).activate(speedPotion, { reservePayment: payment(game, other, 3) }),
        ).toThrow();
        expect(game.state).toEqual(opponent);
        advanceToMain(game, actor);
        game = restore(game);
      }
      for (const [card, cost] of [
        [condensedSupernova, 7],
        [giantTortoise, 4],
      ] as const) {
        const before = structuredClone(game.state);
        expect(() =>
          game.player(actor).activate(card, { reservePayment: payment(game, actor, cost) }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (const [card, cost] of [
        [combustiblePotion, 4],
        [soothingPotion, 6],
        [speedPotion, 3],
      ] as const) {
        const before = structuredClone(game.state);
        expect(() =>
          game.player(actor).activate(card, { reservePayment: payment(game, actor, cost - 1) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        game.player(actor).activate(card, { reservePayment: payment(game, actor, cost) });
        passEffectsStack(game);
        expect(game.player(actor).card(card, { zone: "field" })).toBeDefined();
      }
      expect(game.state.objects[source]?.zone).toBe("banishment");
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeNull();
    });

for (const actor of ["p1", "p2"])
  it(`${actor}: gathered Herbs can brew a Wind Potion without Wind access`, () => {
    let game = fixture(actor);
    game.player(actor).activateAbility(alchemistsCauldron, "Bt9xeTum94-a1", {
      reservePayment: payment(game, actor, 3),
    });
    passEffectsStack(game);
    game = restore(game);
    const p = game.player(actor);
    const ingredients = p
      .zone("field")
      .filter((c) => game.state.objects[c.objectId]?.isToken)
      .map((c) => c.objectId);
    const memory = [...game.state.zones[p.id].memory];
    const deck = [...game.state.zones[p.id]["main-deck"]];
    const before = structuredClone(game.state);
    expect(() =>
      p.activate(speedPotion, {
        activationMethod: "brew",
        brewIngredientIds: ingredients.slice(0, 1),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activate(speedPotion, { activationMethod: "brew", brewIngredientIds: ingredients });
    passEffectsStack(game);
    expect(p.card(speedPotion, { zone: "field" })).toBeDefined();
    expect(game.state.zones[p.id].memory).toEqual(memory);
    expect(game.state.zones[p.id]["main-deck"]).toEqual(deck.slice(1));
    expect(game.state.zones[p.id].hand).toContain(deck[0]);
    for (const id of ingredients) expect(game.state.zones[p.id].field).not.toContain(id);
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
  });
