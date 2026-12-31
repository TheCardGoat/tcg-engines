import { describe, expect, it } from "vitest";
import {
  grandArchiveObjectActiveKeywords,
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import {
  requireSingleFace,
  createClassBonusTestChampion,
} from "./testing/class-bonus-test-champion.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { spiritOfWind } from "./cards/DOA/champions/spirit-of-wind.ts";
import { arisannaAstralZenith } from "./cards/ALC/champions/arisanna-astral-zenith.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { keySlimePudding } from "./cards/P24/items/key-slime-pudding.ts";
import {
  huntersMark,
  molesMark,
  lapithOfHigherGround,
  stingProwler,
  astuteTracker,
  devotionsGuidance,
  divergentHorizon,
  salvationInRuin,
  statiusAbsolvingKeeper,
} from "./testing/review-set.ts";

const cards = (count: number) => Array.from({ length: count }, () => woodlandSquirrels);
function pay(game: GrandArchiveTestEngine, amount: number) {
  return game
    .player("player-one")
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, amount)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
describe("Marked", () => {
  for (const own of [true, false]) {
    it(`removes the mark on a non-unit at its controller's next turn (own=${own})`, () => {
      const base = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion: spiritOfFire,
          zones: {
            field: [keySlimePudding],
            hand: [devotionsGuidance, ...cards(3)],
            "main-deck": cards(12),
          },
        },
        playerTwo: {
          champion: spiritOfFire,
          zones: { field: [keySlimePudding], "main-deck": cards(12) },
        },
      });
      const p = base.player("player-one"),
        q = base.player("player-two");
      const id = (own ? p : q).card(keySlimePudding).objectId;
      const before = base.state.turn.number;
      expect(base.state.objects[id]?.states.has("marked")).toBe(false);
      p.activate(devotionsGuidance, {
        targets: { "target-1": [id] },
        reservePayment: pay(base, 2),
      });
      passEffectsStack(base);
      expect(base.state.objects[id]?.states.has("marked")).toBe(true);
      const game = GrandArchiveTestEngine.fromState(
        base.program,
        restoreGrandArchiveMatchSnapshot(
          base.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(base.state))),
        ),
      );
      advanceToMain(game, q.id, before);
      expect(game.state.objects[id]?.states.has("marked")).toBe(own);
      advanceToMain(game, p.id, before + 1);
      expect(game.state.objects[id]?.states.has("marked")).toBe(false);
      const changes = game.state.eventHistory.filter(
        (e) => e.type === "object-state-changed" && e.state === "marked" && e.objectId === id,
      );
      expect(changes).toMatchObject([
        { value: true },
        { value: false, cause: { rule: "marked-expired" } },
      ]);
    });
  }
  for (const bonus of [true, false]) {
    it(`Astute Tracker marks a unit as a Spell only with its class bonus (bonus=${bonus})`, () => {
      const champion = createClassBonusTestChampion(astuteTracker, bonus, "activation-discount");
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: { champion, zones: { hand: [astuteTracker, ...cards(3)] } },
        playerTwo: { champion: spiritOfFire, zones: { field: [keySlimePudding] } },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const id = q.card(spiritOfFire).objectId;
      p.activate(astuteTracker, { reservePayment: pay(game, 3) });
      passEffectsStack(game);
      if (bonus) {
        expect(() =>
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-1": [q.card(keySlimePudding).objectId] },
          }),
        ).toThrow();
        answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [id] } });
        passEffectsStack(game);
      }
      expect(game.state.objects[id]?.states.has("marked")).toBe(bonus);
      expect(game.markedDamage(id)).toBe(0);
    });
  }
});

function resonance(ours = spiritOfFire, theirs = true) {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: ours,
      zones: {
        hand: [divergentHorizon, statiusAbsolvingKeeper, salvationInRuin, fireball, ...cards(16)],
        "main-deck": cards(15),
      },
    },
    playerTwo: {
      champion: spiritOfFire,
      lineage: theirs ? [arisannaAstralZenith] : [],
      zones: { "main-deck": cards(15) },
    },
  });
  return { game, p: game.player("player-one"), q: game.player("player-two") };
}
describe("Exalted Resonance", () => {
  for (const [spirit, advanced, allowed] of [
    [spiritOfFire, true, true],
    [spiritOfFire, false, false],
    [spiritOfWind, true, false],
  ] as const) {
    it(`requires Fire separately for Statius (${spirit.slug}, opponent advanced=${advanced})`, () => {
      const { game, p } = resonance(spirit, advanced);
      const command = {
        move: "activate-card" as const,
        cardId: p.card(statiusAbsolvingKeeper).objectId,
        reservePayment: pay(game, 4),
      };
      expect(game.tryExecute(p.id, command).ok).toBe(allowed);
      if (allowed) {
        passEffectsStack(game);
        expect(p.cards(statiusAbsolvingKeeper, { zone: "field" })).toHaveLength(1);
      }
    });
  }
  for (const sameTurn of [true, false]) {
    it(`Divergent Horizon draws into memory and taxes advanced cards only this turn (same turn=${sameTurn})`, () => {
      const { game, p } = resonance();
      p.activate(divergentHorizon, { reservePayment: pay(game, 2) });
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(3);
      if (!sameTurn) advanceToMain(game, p.id, game.state.turn.number);
      if (sameTurn) {
        expect(() =>
          p.activate(statiusAbsolvingKeeper, { reservePayment: pay(game, 4) }),
        ).toThrow();
      }
      p.activate(statiusAbsolvingKeeper, { reservePayment: pay(game, sameTurn ? 6 : 4) });
      passEffectsStack(game);
      expect(p.cards(statiusAbsolvingKeeper, { zone: "field" })).toHaveLength(1);
    });
  }
  it("Salvation in Ruin draws into memory and prevents damage", () => {
    const { game, p, q } = resonance();
    const id = q.card(spiritOfFire).objectId;
    p.activate(salvationInRuin, { targets: { "target-1": [id] }, reservePayment: pay(game, 2) });
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3);
    p.activate(fireball, { targets: { "target-1": [id] }, reservePayment: pay(game, 4) });
    passEffectsStack(game);
    expect(game.markedDamage(id)).toBe(0);
  });
});

function markFixture(bonus = true) {
  const base = createClassBonusTestChampion(huntersMark, bonus, "activation-discount");
  const champion = {
    ...base,
    layout: {
      kind: "single-faced" as const,
      face: { ...requireSingleFace(base), elements: ["FIRE"] as const },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      zones: {
        hand: [
          huntersMark,
          molesMark,
          devotionsGuidance,
          fireball,
          fireball,
          fireball,
          fireball,
          ...cards(24),
        ],
        "main-deck": cards(20),
      },
    },
    playerTwo: { champion: spiritOfFire, zones: { field: [stingProwler], "main-deck": cards(20) } },
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  const ally = q.card(stingProwler).objectId;
  const us = p.card(champion).objectId,
    them = q.card(spiritOfFire).objectId;
  const mark = (card: typeof huntersMark, target: typeof ally, cost: number) => {
    p.activate(card, { reservePayment: pay(game, cost) });
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
    passEffectsStack(game);
  };
  const burn = (id: typeof ally) => {
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: pay(game, 4),
      targets: { "target-1": [id] },
    });
    passEffectsStack(game);
  };
  return { game, p, q, ally, us, them, mark, burn, champion };
}

describe("Marked unit interactions", () => {
  for (const bonus of [true, false]) {
    it(`Hunter's Mark applies only to first damage per marked recipient (bonus=${bonus})`, () => {
      const { game, p, us, them, mark, burn } = markFixture(bonus);
      mark(huntersMark, them, 1);
      p.activate(devotionsGuidance, {
        targets: { "target-1": [us] },
        reservePayment: pay(game, 2),
      });
      passEffectsStack(game);
      burn(them);
      expect(game.markedDamage(them)).toBe(bonus ? 2 : 1);
      burn(them);
      expect(game.markedDamage(them)).toBe(bonus ? 3 : 2);
      burn(us);
      expect(game.markedDamage(us)).toBe(bonus ? 2 : 1);
    });
  }
  it("counts a hit before the unit was marked when checking first damage", () => {
    const { game, them, mark, burn } = markFixture();
    burn(them);
    mark(huntersMark, them, 1);
    burn(them);
    expect(game.markedDamage(them)).toBe(2);
  });
  it("Mole's Mark gives the damage source's controller one Glimpse and recovery", () => {
    const { game, p, us, them, mark, burn } = markFixture();
    mark(molesMark, them, 2);
    p.activate(devotionsGuidance, { targets: { "target-1": [us] }, reservePayment: pay(game, 2) });
    passEffectsStack(game);
    burn(us);
    expect(game.state.decision).toBeNull();
    expect(game.markedDamage(us)).toBe(1);
    burn(them);
    const choice = game.state.decision;
    if (choice?.kind !== "resolve-glimpse") throw new Error("Missing first-damage Glimpse");
    expect(choice.cardIds).toHaveLength(2);
    expect(choice.playerId).toBe(p.id);
    answerDecision(game, "resolve-glimpse", { kind: "reorder", top: choice.cardIds, bottom: [] });
    passEffectsStack(game);
    expect(game.markedDamage(us)).toBe(0);
    burn(them);
    expect(game.state.decision).toBeNull();
    expect(game.markedDamage(them)).toBe(2);
  });
  it("Lapith removes stealth and grants a death trigger on the opposing marked unit", () => {
    const { champion } = markFixture();
    const base = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [lapithOfHigherGround, fireball, fireball, ...cards(15)],
          "main-deck": cards(15),
        },
      },
      playerTwo: { champion: spiritOfFire, zones: { field: [stingProwler] } },
    });
    const owner = base.player("player-one"),
      enemy = base.player("player-two");
    const target = enemy.card(stingProwler).objectId;
    const stealth = () =>
      grandArchiveObjectActiveKeywords(base.program, base.state, base.state.objects[target]!).some(
        (k) => k.name === "stealth",
      );
    expect(stealth()).toBe(true);
    const cost = requireSingleFace(lapithOfHigherGround).cost;
    if (cost.kind !== "reserve" || typeof cost.amount !== "number")
      throw new Error("Unexpected cost");
    owner.activate(lapithOfHigherGround, { reservePayment: pay(base, cost.amount) });
    passEffectsStack(base);
    answerDecision(base, "announce-triggered-ability", { targets: { "target-1": [target] } });
    passEffectsStack(base);
    expect(stealth()).toBe(false);
    const deck = owner.zone("main-deck").length;
    for (let i = 0; i < 2; i++) {
      owner.activate(owner.cards(fireball, { zone: "hand" })[0]!, {
        reservePayment: pay(base, 4),
        targets: { "target-1": [target] },
      });
      passEffectsStack(base);
    }
    expect(base.state.objects[target]?.zone).toBe("graveyard");
    expect(base.state.objects[target]?.states.has("marked")).toBe(false);
    expect(owner.zone("main-deck")).toHaveLength(deck - 1);
    expect(owner.zone("memory")).toHaveLength(cost.amount + 9);
  });
});
