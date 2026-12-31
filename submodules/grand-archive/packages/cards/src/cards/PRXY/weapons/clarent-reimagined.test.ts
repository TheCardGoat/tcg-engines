import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { temporalSpectrometer } from "../../ALC/items/temporal-spectrometer.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { lorraineWanderingWarrior } from "../../DEMO22/champions/lorraine-wandering-warrior.ts";
import { beseechTheWinds } from "../../DOA/actions/beseech-the-winds.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { crystalOfEmpowerment } from "../../DOA/items/crystal-of-empowerment.ts";
import { clarentSwordOfPeace } from "../../DOA/weapons/clarent-sword-of-peace.ts";
import { artOfWar } from "../../HVN/items/art-of-war.ts";
import { clarentReimagined } from "./clarent-reimagined.ts";

function hasShroud(game: GrandArchiveTestEngine, id: string) {
  const objects = game.view(game.player("player-one").id).players.flatMap((player) => {
    const field = player.zones.field;
    return field.visibility === "visible" ? field.objects : field.revealedObjects;
  });
  return objects
    .find((object) => object.id === id)!
    .keywords.some((keyword) => keyword.name === "spellshroud");
}

/** @covers kINobk9KQA-a1 */
describe("Clarent, Reimagined — material-deck contribution", () => {
  function fixture(lorraine = true) {
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion: spiritOfFire,
        ...(lorraine ? { lineage: [lorraineWanderingWarrior] } : {}),
        zones: {
          "material-deck": [
            clarentReimagined,
            clarentSwordOfPeace,
            trainingSword,
            crystalOfEmpowerment,
          ],
          memory: [woodlandSquirrels],
        },
      },
      playerTwo: {
        champion: spiritOfFire,
        zones: { "material-deck": [clarentSwordOfPeace, trainingSword] },
      },
    });
    const p = game.player("player-one");
    const source = p.card(clarentReimagined);
    const peace = p.card(clarentSwordOfPeace);
    const other = p.card(trainingSword);
    const contribution = (selection = [peace.objectId]) => [
      {
        ruleId: `static:${source.objectId}:kINobk9KQA-a1:0`,
        costSelections: [selection],
      },
    ];
    return { game, p, source, peace, other, contribution };
  }
  it.each([0, 1])("pays one memory, optionally using the named sword (%s)", (count) => {
    const { game, p, source, peace, other, contribution } = fixture();
    p.materialize(source, count ? { paymentContributions: contribution() } : {});
    expect(p.zone("memory")).toHaveLength(count);
    expect(game.state.objects[peace.objectId]!.zone).toBe(count ? "banishment" : "material-deck");
    expect(game.state.objects[other.objectId]!.zone).toBe("material-deck");
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.zone).toBe("field");
    expect(game.state.objects[source.objectId]!.counters.durability).toBe(3);
    expect(hasShroud(game, source.objectId)).toBe(false);
  });
  it("rejects other swords, two cards, and an opposing copy without paying", () => {
    const { game, p, source, peace, other, contribution } = fixture();
    const before = structuredClone(game.state);
    for (const selection of [
      [],
      [other.objectId],
      [p.card(crystalOfEmpowerment).objectId],
      [peace.objectId, other.objectId],
      [game.player("player-two").card(clarentSwordOfPeace).objectId],
    ]) {
      expect(() =>
        p.materialize(source, { paymentContributions: contribution(selection) }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
  it("requires Lorraine for the contribution but permits ordinary materialization without her", () => {
    const { game, p, source, contribution } = fixture(false);
    const before = structuredClone(game.state);
    expect(() => p.materialize(source, { paymentContributions: contribution() })).toThrow();
    expect(game.state).toEqual(before);
    p.materialize(source);
    expect(p.zone("memory")).toHaveLength(0);
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.zone).toBe("field");
  });
});

/** @covers kINobk9KQA-a2 */
describe("Clarent, Reimagined — activated protection", () => {
  function fixture(lorraine = true, opposingLevelOne = false) {
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: "playerTwo",
      playerOne: {
        champion: spiritOfFire,
        ...(lorraine ? { lineage: [lorraineWanderingWarrior] } : {}),
        zones: {
          field: [clarentReimagined, giantTortoise],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      },
      playerTwo: {
        champion: spiritOfFire,
        ...(opposingLevelOne ? { lineage: [lorraineWanderingWarrior] } : {}),
        zones: {
          field: [woodlandSquirrels],
          hand: [
            ...Array.from({ length: 6 }, () => fireball),
            ...Array.from({ length: 14 }, () => woodlandSquirrels),
          ],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.card(clarentReimagined),
      ally = p.card(giantTortoise),
      hero = p.card(spiritOfFire);
    const protect = (id = ally.objectId) =>
      p.activateAbility(source, "kINobk9KQA-a2", { targets: { "target-1": [id] } });
    const burn = (id = ally.objectId) => {
      q.activate(q.cards(fireball, { zone: "hand" })[0]!, {
        targets: { "target-1": [id] },
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 4)
          .map((card) => ({ kind: "card" as const, cardId: card.objectId })),
      });
      passEffectsStack(game);
    };
    const shroud = () => hasShroud(game, source.objectId);
    return { game, p, q, source, ally, hero, protect, burn, shroud };
  }
  it.each(["ally", "own-champion", "opponent-champion"] as const)(
    "protects only the selected %s from every non-combat damage event this turn",
    (kind) => {
      const { game, p, q, source, ally, hero, protect, burn, shroud } = fixture();
      const selected =
        kind === "ally" ? ally : kind === "own-champion" ? hero : q.card(spiritOfFire);
      q.pass();
      protect(selected.objectId);
      expect(game.state.objects[source.objectId]!.counters.durability).toBe(2);
      expect(shroud()).toBe(false);
      passEffectsStack(game);
      expect(shroud()).toBe(true);
      burn(selected.objectId);
      burn(selected.objectId);
      expect(game.markedDamage(selected.objectId)).toBe(0);
      const unprotected = selected.objectId === hero.objectId ? ally : hero;
      burn(unprotected.objectId);
      expect(game.markedDamage(unprotected.objectId)).toBe(1);
      expect(game.state.objects[source.objectId]!.counters.durability).toBe(2);
    },
  );
  it("prevents exactly one damage from each larger event", () => {
    const { game, q, ally, hero, protect, burn } = fixture(true, true);
    q.pass();
    protect();
    passEffectsStack(game);
    burn();
    expect(game.markedDamage(ally.objectId)).toBe(1);
    burn();
    expect(game.markedDamage(ally.objectId)).toBe(2);
    burn(hero.objectId);
    expect(game.markedDamage(hero.objectId)).toBe(2);
  });
  it("does not prevent combat damage and both effects expire at end of turn", () => {
    const { game, p, q, ally, protect, burn, shroud } = fixture();
    q.pass();
    protect();
    passEffectsStack(game);
    q.declareAttack(q.card(woodlandSquirrels, { zone: "field" }), ally);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(ally.objectId)).toBe(1);
    const turn = game.state.turn.number;
    advanceToMain(game, q.id, turn);
    expect(shroud()).toBe(false);
    burn();
    expect(game.markedDamage(ally.objectId)).toBe(1);
  });
  it("rejects missing Lorraine, illegal targets and insufficient durability without spending resources", () => {
    const noBonus = fixture(false);
    noBonus.q.pass();
    const beforeNoBonus = structuredClone(noBonus.game.state);
    expect(() => noBonus.protect()).toThrow();
    expect(noBonus.game.state).toEqual(beforeNoBonus);
    const { game, p, q, source, protect } = fixture();
    q.pass();
    const before = structuredClone(game.state);
    expect(() => protect(source.objectId)).toThrow();
    expect(game.state).toEqual(before);
    for (let i = 0; i < 3; i++) {
      protect();
      passEffectsStack(game);
      const wait = game.waitState();
      if (wait.kind === "opportunity" && wait.playerId === q.id) q.pass();
    }
    expect(game.state.objects[source.objectId]!.counters.durability ?? 0).toBe(0);
    const exhausted = structuredClone(game.state);
    expect(() => protect()).toThrow();
    expect(game.state).toEqual(exhausted);
  });
});
for (const [method, payment] of [
  ["sword", clarentSwordOfPeace],
  ["time", temporalSpectrometer],
  ["relic", artOfWar],
  ["floating", favorableWinds],
] as const) {
  for (const sufficient of [true, false]) {
    it(`offers only payable Clarent materializations with no cards in memory (${method}, sufficient=${sufficient})`, () => {
      const champion = enableAllTestElements(
        lineageTestChampion(method === "sword" ? "Lorraine" : "Other", 0),
      );
      // Clarent costs one memory. Isolate each payment so another source cannot cover it.
      const relics = method === "time" || (method === "relic" && sufficient) ? [payment] : [];
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            "material-deck": [
              clarentReimagined,
              trainingSword,
              ...(method === "sword" && sufficient ? [payment] : []),
            ],
            field: [channelingStone, channelingStone, ...relics],
            graveyard: method === "floating" && sufficient ? [payment] : [],
            hand: [beseechTheWinds],
          },
        },
        playerTwo: {
          champion,
          zones: { "material-deck": [clarentSwordOfPeace], graveyard: [favorableWinds] },
        },
      });
      let p = game.player("player-one");
      const weapon = p.card(clarentReimagined),
        fallback = p.card(trainingSword);
      if (method === "time" && sufficient) {
        p.activateAbility(temporalSpectrometer, "h23qu7d6so-a2");
        passEffectsStack(game);
      }
      for (const stone of p.cards(channelingStone)) {
        p.activateAbility(stone, "EBWWwvSxr3-a1");
        passEffectsStack(game);
      }
      p.activate(beseechTheWinds);
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(0);
      const before = game.state;
      if (!sufficient) {
        expect(() => answerDecision(game, "resolve-effect-choice", [weapon.objectId])).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-effect-choice", [fallback.objectId]);
        answerDecision(game, "announce-effect-materialization", {});
        passEffectsStack(game);
        expect(game.state.objects[weapon.objectId]!.zone).toBe("material-deck");
        expect(game.state.objects[fallback.objectId]!.zone).toBe("field");
        return;
      }
      answerDecision(game, "resolve-effect-choice", [weapon.objectId]);
      game = restoreImbuedEntry(game);
      p = game.player("player-one");
      const pending = game.state;
      const play = p
        .legalCommands()
        .find(({ command }) => command.move === "answer-decision" && command.answer !== false);
      expect(game.state).toEqual(pending);
      if (!play) throw new Error("No legal payment for Clarent");
      p.execute(play.command);
      passEffectsStack(game);
      expect(game.state.objects[weapon.objectId]!.zone).toBe("field");

      expect(p.zone("memory")).toHaveLength(0);
      expect(p.cards(payment, { zone: "banishment" })).toHaveLength(1);
      expect(game.state.objects[fallback.objectId]!.zone).toBe("material-deck");
    });
  }
}
