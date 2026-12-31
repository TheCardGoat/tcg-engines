import { powercellScenario } from "../../../testing/powercell-scenario.ts";
import { describe, it, expect } from "vitest";
import { engineeredSlime } from "./engineered-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
  enableAllTestElements,
  grandArchiveAbilityId,
  grandArchiveDefaultFaceId,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { powercell } from "../tokens/powercell.ts";
import { supplyDrone } from "../../ALC/allies/supply-drone.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { cremationRitual } from "../../DOA/actions/cremation-ritual.ts";
import { meltdown } from "../../ALC/actions/meltdown.ts";
import { topsyDecree } from "../../PTM/actions/topsy-decree.ts";

/** @covers kkz07nau5s-a1 */
describe("Engineered Slime Pride", () => {
  provePrideAlly({ card: engineeredSlime, power: 2, pride: 2 });
});

function battery(
  hasSubtype: boolean,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "token-representation"> {
  if (powercell.layout.kind !== "single-faced") throw new Error("Expected single face");
  const id = hasSubtype ? "fixture-renamed-powercell" : "fixture-named-powercell";
  return {
    ...powercell,
    canonicalId: id,
    slug: id,
    layout: {
      kind: "single-faced",
      face: {
        ...powercell.layout.face,
        id: grandArchiveDefaultFaceId(id),
        catalogId: id,
        name: hasSubtype ? "Unusual Battery" : "Powercell",
        typeLine: {
          ...powercell.layout.face.typeLine,
          subtypes: hasSubtype ? ["CLERIC", "POWERCELL"] : ["CLERIC", "POTION"],
        },
        abilities: powercell.layout.face.abilities.map((a, index) => ({
          ...a,
          id: grandArchiveAbilityId(id, index + 1),
        })),
      },
    },
  };
}
function fixture(actor = "p1", matching = true, opponentTurn = false, fuel = powercell) {
  const target = actor === "p1" ? "p2" : "p1";
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(engineeredSlime, matching, "activation-discount"),
      2,
    ),
  );
  const foe = enableAllTestElements(
    createClassBonusTestChampion(engineeredSlime, false, "activation-discount"),
  );
  const owner = {
    id: actor,
    champion,
    zones: {
      field: [engineeredSlime, supplyDrone, fuel, fuel],
      hand: [
        fireball,
        fireball,
        cremationRitual,
        meltdown,
        topsyDecree,
        ...Array.from({ length: 16 }, () => woodlandSquirrels),
      ],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  };
  const opponent = {
    id: target,
    champion: foe,
    zones: {
      field: [supplyDrone, powercell],
      hand: [fireball, fireball, meltdown, ...Array.from({ length: 12 }, () => woodlandSquirrels)],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  };
  const first = opponentTurn ? target : actor;
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: first === "p1" ? "playerOne" : "playerTwo",
    playerOne: actor === "p1" ? owner : opponent,
    playerTwo: actor === "p1" ? opponent : owner,
  });
  return {
    game,
    actor,
    target,
    champion,
    foe,
    fuel,
    source: game.player(actor).card(engineeredSlime),
  };
}
function pay(game: GrandArchiveTestEngine, actor: string, count: number) {
  const cards = game.player(actor).cards(woodlandSquirrels, { zone: "hand" }).slice(0, count);
  expect(cards).toHaveLength(count);
  return cards.map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function opportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(actor).id) game.player(wait.playerId).pass();
}
function sacrifice(
  game: GrandArchiveTestEngine,
  actor: string,
  fuel = powercell,
  targetSlime = false,
) {
  if (fuel.layout.kind !== "single-faced") throw new Error("Expected single face");
  opportunity(game, actor);
  const p = game.player(actor);
  p.activateAbility(p.cards(fuel, { zone: "field" })[0]!, fuel.layout.face.abilities[0]!.id, {
    reservePayment: pay(game, actor, 1),
    targets: { "target-1": [p.card(targetSlime ? engineeredSlime : supplyDrone).objectId] },
  });
}
function mode(game: GrandArchiveTestEngine, actor: string, target: string, chosen: string) {
  const decision = game.state.decision;
  if (decision?.kind !== "announce-triggered-ability")
    throw new Error("Expected sacrifice trigger mode");
  expect(decision.playerId).toBe(game.player(actor).id);
  const before = structuredClone(game.state);
  expect(() =>
    game.player(target).execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: { modeIds: [chosen] },
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  for (const modeIds of [[], ["unknown"], ["mode-1", "mode-2"], [chosen, chosen]]) {
    expect(() => answerDecision(game, "announce-triggered-ability", { modeIds })).toThrow();
    expect(game.state).toEqual(before);
  }
  answerDecision(game, "announce-triggered-ability", { modeIds: [chosen] });
  const after = structuredClone(game.state);
  expect(() =>
    game.player(actor).execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: { modeIds: [chosen] },
    }),
  ).toThrow();
  expect(game.state).toEqual(after);
}
function stat(game: GrandArchiveTestEngine, actor: string, property: "power" | "life") {
  const p = game.player(actor),
    source = game.state.objects[p.card(engineeredSlime).objectId]!;
  return deriveGrandArchiveNumericProperty(source, property, {
    program: game.program,
    state: game.state,
    controllerId: p.id,
    bindings: {},
  });
}
function spellOptions(game: GrandArchiveTestEngine, actor: string, target: string) {
  return {
    reservePayment: pay(game, actor, 4),
    targets: { "target-1": [game.player(target).card(engineeredSlime).objectId] },
  };
}
function rejectsSpells(game: GrandArchiveTestEngine, owner: string) {
  for (const actor of ["p1", "p2"]) {
    const copy = restoreImbuedEntry(game);
    opportunity(copy, actor);
    const before = structuredClone(copy.state);
    expect(() =>
      copy
        .player(actor)
        .activate(
          copy.player(actor).cards(fireball, { zone: "hand" })[0]!,
          spellOptions(copy, actor, owner),
        ),
    ).toThrow();
    expect(copy.state).toEqual(before);
  }
}
// The full ability marker is withheld pending the departed-source counter interpretation.
describe("Engineered Slime — Powercell sacrifice modes", () => {
  for (const actor of ["p1", "p2"])
    for (const chosen of ["mode-1", "mode-2"])
      it(`controller=${actor}, mode=${chosen}, saved declaration and resulting behavior`, () => {
        const { game, target, foe, source } = fixture(actor);
        sacrifice(game, actor);
        mode(game, actor, target, chosen);
        expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.counters.buff ?? 0).toBe(
            chosen === "mode-1" ? 1 : 0,
          );
          expect(stat(current, actor, "life")).toBe(chosen === "mode-1" ? 3 : 2);
          if (chosen === "mode-2") rejectsSpells(current, actor);
          current.player(actor).declareAttack(source, current.player(target).card(foe));
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(current.player(target).card(foe).objectId)).toBe(
            chosen === "mode-1" ? 3 : 2,
          );
          advanceToMain(current, target);
          expect(current.state.objects[source.objectId]?.counters.buff ?? 0).toBe(
            chosen === "mode-1" ? 1 : 0,
          );
          current
            .player(target)
            .activate(
              current.player(target).cards(fireball, { zone: "hand" })[0]!,
              spellOptions(current, target, actor),
            );
          passEffectsStack(current);
          expect(current.markedDamage(source.objectId)).toBe(1);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("repeated sacrifices may choose buff again and counters persist into later turns", () => {
    const { game, actor, target, foe, source } = fixture();
    for (let count = 1; count <= 2; count++) {
      sacrifice(game, actor);
      mode(game, actor, target, "mode-1");
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.counters.buff).toBe(count);
      expect(stat(game, actor, "power")).toBe(2 + count);
      expect(stat(game, actor, "life")).toBe(2 + count);
    }
    game.player(actor).declareAttack(source, game.player(target).card(foe));
    game.resolveCombatWithoutRetaliation();
    advanceToMain(game, target);
    advanceToMain(game, actor);
    game.player(actor).declareAttack(source, game.player(target).card(foe));
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(game.player(target).card(foe).objectId)).toBe(8);
  });
  it("Spellshroud gained during the opponent's turn expires at that turn's end", () => {
    const { game, actor, target } = fixture("p1", true, true);
    sacrifice(game, actor);
    mode(game, actor, target, "mode-2");
    passEffectsStack(game);
    rejectsSpells(game, actor);
    advanceToMain(game, actor);
    opportunity(game, target);
    game
      .player(target)
      .activate(
        game.player(target).cards(fireball, { zone: "hand" })[0]!,
        spellOptions(game, target, actor),
      );
    passEffectsStack(game);
    expect(game.markedDamage(game.player(actor).card(engineeredSlime).objectId)).toBe(1);
  });
  it("a response Spell resolves before Spellshroud is granted", () => {
    const { game, actor, target, source } = fixture();
    sacrifice(game, actor);
    mode(game, actor, target, "mode-2");
    opportunity(game, target);
    game
      .player(target)
      .activate(
        game.player(target).cards(fireball, { zone: "hand" })[0]!,
        spellOptions(game, target, actor),
      );
    passEffectsStack(game);
    expect(game.markedDamage(source.objectId)).toBe(1);
    rejectsSpells(game, actor);
  });
  it("Spellshroud granted in response invalidates an already-targeting Spell", () => {
    const { game, actor, target, source } = fixture();
    opportunity(game, target);
    game
      .player(target)
      .activate(
        game.player(target).cards(fireball, { zone: "hand" })[0]!,
        spellOptions(game, target, actor),
      );
    sacrifice(game, actor);
    mode(game, actor, target, "mode-2");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.markedDamage(source.objectId)).toBe(0);
      rejectsSpells(current, actor);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("Spellshroud does not prevent a later Powercell ability from targeting the Slime", () => {
    const { game, actor, target } = fixture();
    sacrifice(game, actor);
    mode(game, actor, target, "mode-2");
    passEffectsStack(game);
    sacrifice(game, actor, powercell, true);
    mode(game, actor, target, "mode-2");
    passEffectsStack(game);
    expect(stat(game, actor, "power")).toBe(4);
    rejectsSpells(game, actor);
  });
  for (const hasSubtype of [false, true])
    it(`uses the Powercell subtype rather than the name: subtype=${hasSubtype}`, () => {
      const fuel = battery(hasSubtype),
        { game, actor, target, source } = fixture("p1", true, false, fuel);
      sacrifice(game, actor, fuel);
      if (hasSubtype) mode(game, actor, target, "mode-1");
      else expect(game.state.decision).toBeNull();
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(hasSubtype ? 1 : 0);
    });
  it("requires the matching champion class", () => {
    const { game, actor, source } = fixture("p1", false);
    sacrifice(game, actor);
    expect(game.state.decision).toBeNull();
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
  });
  it("does not trigger for the opponent's Powercell sacrifice", () => {
    const { game, actor, target, source } = fixture();
    sacrifice(game, target);
    expect(game.state.decision).toBeNull();
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
  });
  it("does not trigger for sacrificing a different subtype", () => {
    const { game, actor, source } = fixture(),
      p = game.player(actor);
    p.activate(cremationRitual, {
      reservePayment: pay(game, actor, 3),
      costSelections: [[p.card(supplyDrone).objectId]],
    });
    expect(game.state.decision).toBeNull();
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
  });
});

function destroySlimeWithResponses(game: GrandArchiveTestEngine, actor: string, target: string) {
  for (let hit = 0; hit < 2; hit++) {
    opportunity(game, target);
    game
      .player(target)
      .activate(
        game.player(target).cards(fireball, { zone: "hand" })[0]!,
        spellOptions(game, target, actor),
      );
    resolveEntryTop(game);
  }
  expect(game.state.objects[game.player(actor).card(engineeredSlime).objectId]?.zone).toBe(
    "graveyard",
  );
}
describe("Engineered Slime — event and source-zone boundaries", () => {
  it("destroying a Powercell is not sacrificing it", () => {
    const { game, actor, source } = fixture(),
      p = game.player(actor),
      cell = p.cards(powercell, { zone: "field" })[0]!;
    p.activate(meltdown, {
      reservePayment: pay(game, actor, 3),
      targets: { "target-1": [cell.objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[cell.objectId]?.zone).not.toBe("field");
    expect(game.state.decision).toBeNull();
    expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
  });
  it("does not trigger from the graveyard when a later Powercell is sacrificed", () => {
    const { game, actor, target, source } = fixture();
    destroySlimeWithResponses(game, actor, target);
    sacrifice(game, actor);
    expect(game.state.decision).toBeNull();
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
  });
  for (const chosen of ["mode-1", "mode-2"])
    for (const furtherMove of [false, true])
      it(`departed source retains a resolvable announced mode=${chosen}, further zone change=${furtherMove}`, () => {
        const { game, actor, target, source } = fixture();
        sacrifice(game, actor);
        mode(game, actor, target, chosen);
        destroySlimeWithResponses(game, actor, target);
        if (furtherMove) {
          opportunity(game, actor);
          game.player(actor).activate(topsyDecree, {
            modeIds: ["banish-graveyard"],
            reservePayment: pay(game, actor, 3),
          });
          passEffectsStack(game);
          answerDecision(game, "resolve-effect-choice", [source.objectId]);
        }
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe(
            furtherMove ? "banishment" : "graveyard",
          );
          // A second zone change exceeds source tracking. The immediate-zone buff result
          // remains deliberately uncertified pending the same ruling as Gray Lupindroid.
          if (furtherMove)
            expect(current.state.objects[source.objectId]?.counters.buff ?? 0).toBe(0);
          expect(current.state.decision).toBeNull();
          expect(current.state.stack).toHaveLength(0);
          const drone = current.state.objects[current.player(actor).card(supplyDrone).objectId]!;
          expect(
            deriveGrandArchiveNumericProperty(drone, "power", {
              program: current.program,
              state: current.state,
              controllerId: current.player(actor).id,
              bindings: {},
            }),
          ).toBe(2);
        }
        expect(copy.state).toEqual(game.state);
      });
});

/** @covers kkz07nau5s-a2 */
for (const mode of ["mode-1", "mode-2", "no class"])
  it(`announces one of two effects on the sacrifice, ${mode}`, () => {
    const { game, q, object, source, generate, spend } = powercellScenario(engineeredSlime, {
      matching: mode !== "no class",
    });
    const shroud = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
        (k) => k.name === "spellshroud",
      );
    generate();
    spend();
    if (mode !== "no class") {
      const choose = (modeIds: string[]) =>
        answerDecision(game, "announce-triggered-ability", { modeIds });
      for (const bad of [[], ["mode-1", "mode-2"], ["unknown"]])
        expect(() => choose(bad)).toThrow();
      choose([mode]);
    }
    expect(shroud()).toBe(false);
    expect(object(source).counters.buff ?? 0).toBe(0);
    passEffectsStack(game);
    expect(object(source).counters.buff ?? 0).toBe(Number(mode === "mode-1"));
    expect(shroud()).toBe(mode === "mode-2");
    advanceToMain(game, q.id);
    expect(object(source).counters.buff ?? 0).toBe(Number(mode === "mode-1"));
    expect(shroud()).toBe(false);
  });
