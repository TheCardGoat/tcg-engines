import { describe } from "vitest";
import { heirloomOfMateria } from "./heirloom-of-materia.ts";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";
/** @covers sZlDgmVTD7-a2 */
describe("heirloomOfMateria — banish to draw", () => {
  proveBanishItemDraw({
    card: heirloomOfMateria,
    abilityId: "sZlDgmVTD7-a2",
    cost: 3,
    destination: "memory",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { babySlime } from "../tokens/baby-slime.ts";

function fixture(tokens = 0) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(fireball, true, "activation-discount"),
  );
  const hand = () => [
    ...Array.from({ length: 6 }, () => fireball),
    ...Array.from({ length: 16 }, () => woodlandSquirrels),
  ];
  const deck = () => Array.from({ length: 12 }, () => woodlandSquirrels);
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [heirloomOfMateria, babySlime, astralShard, giantTortoise],
        hand: hand(),
        "main-deck": deck(),
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        field: [
          giantTortoise,
          heirloomOfMateria,
          ...Array.from({ length: tokens }, (_, i) => (i % 2 === 0 ? astralShard : babySlime)),
        ],
        hand: hand(),
        "main-deck": deck(),
      },
    },
  });
  return { game, champion };
}
function opportunity(game: GrandArchiveTestEngine, player: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(player).id) game.player(wait.playerId).pass();
}
function damage(
  game: GrandArchiveTestEngine,
  champion: ReturnType<typeof fixture>["champion"],
  actor = "p1",
) {
  opportunity(game, actor);
  const p = game.player(actor),
    q = game.player(actor === "p1" ? "p2" : "p1");
  p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
    targets: { "target-1": [q.card(champion).objectId] },
  });
  passEffectsStack(game);
}
function activateMode(
  game: GrandArchiveTestEngine,
  mode: string,
  champion: ReturnType<typeof fixture>["champion"],
) {
  opportunity(game, "p1");
  const p = game.player("p1"),
    source = p.card(heirloomOfMateria);
  p.activateAbility(source, "sZlDgmVTD7-a1", {
    modeIds: [mode],
    ...(mode === "delay-damage"
      ? { targets: { "target-champion": [game.player("p2").card(champion).objectId] } }
      : {}),
  });
  expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
}
/** @covers sZlDgmVTD7-a1 */
describe("Heirloom of Materia — delay damage or sacrifice opposing tokens", () => {
  it.each([0, 1, 3])(
    "removes %s counters and returns exactly those counters next own turn only",
    (count) => {
      const { game, champion } = fixture(),
        target = game.player("p2").card(champion).objectId,
        own = game.player("p1").card(champion).objectId;
      for (let i = 0; i < count; i++) damage(game, champion);
      damage(game, champion, "p2");
      activateMode(game, "delay-damage", champion);
      expect(game.markedDamage(target)).toBe(count);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.markedDamage(target)).toBe(0);
        expect(current.markedDamage(own)).toBe(1);
        advanceToMain(current, "p2");
        expect(current.markedDamage(target)).toBe(0);
        damage(current, champion);
        expect(current.markedDamage(target)).toBe(1);
        advanceToMain(current, "p1");
        expect(current.markedDamage(target)).toBe(count + 1);
        expect(current.markedDamage(own)).toBe(1);
        advanceToMain(current, "p2");
        advanceToMain(current, "p1");
        expect(current.markedDamage(target)).toBe(count + 1);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("takes the damage amount at resolution, including a response, and preserves the delayed binding", () => {
    const { game, champion } = fixture(),
      target = game.player("p2").card(champion).objectId;
    damage(game, champion);
    activateMode(game, "delay-damage", champion);
    // Resolve a second Fireball above Materia, then let the pending removal finish.
    damage(game, champion);
    expect(game.markedDamage(target)).toBe(0);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      advanceToMain(current, "p2");
      expect(current.markedDamage(target)).toBe(0);
      advanceToMain(current, "p1");
      expect(current.markedDamage(target)).toBe(2);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("activation on the opponent's turn returns damage on the immediately following own turn", () => {
    const { game, champion } = fixture(),
      target = game.player("p2").card(champion).objectId;
    damage(game, champion);
    advanceToMain(game, "p2");
    activateMode(game, "delay-damage", champion);
    passEffectsStack(game);
    expect(game.markedDamage(target)).toBe(0);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      advanceToMain(current, "p1");
      expect(current.markedDamage(target)).toBe(1);
    }
    expect(copy.state).toEqual(game.state);
  });
  it.each([0, 1, 2, 3, 4, 5])(
    "opponent chooses floor(%s / 2) tokens across ally and phantasia types",
    (count) => {
      const { game, champion } = fixture(count),
        q = game.player("p2"),
        p = game.player("p1"),
        own = p.zone("field").filter((c) => c.definitionId !== heirloomOfMateria.canonicalId),
        tokens = q.zone("field").filter((c) => game.state.objects[c.objectId]?.isToken),
        nonTokens = q.zone("field").filter((c) => !game.state.objects[c.objectId]?.isToken);
      activateMode(game, "sacrifice-tokens", champion);
      passEffectsStack(game);
      const copy = restoreImbuedEntry(game),
        selected = tokens
          .slice(-Math.floor(count / 2))
          .slice(0, Math.floor(count / 2))
          .map((c) => c.objectId);
      for (const current of [game, copy]) {
        if (selected.length) {
          const decision = current.state.decision;
          expect(decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
          if (decision?.kind !== "resolve-effect-choice")
            throw new Error("Expected opponent sacrifice choice");
          const before = structuredClone(current.state);
          const wrongActor = current.player("p1");
          expect(() =>
            wrongActor.execute({
              move: "answer-decision",
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: selected,
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          for (const invalid of [
            [],
            [nonTokens[0]!.objectId],
            [p.card(babySlime).objectId],
            tokens.map((c) => c.objectId),
            Array.from({ length: selected.length + 1 }, () => tokens[0]!.objectId),
          ]) {
            expect(() => answerDecision(current, "resolve-effect-choice", invalid)).toThrow();
            expect(current.state).toEqual(before);
          }
          answerDecision(current, "resolve-effect-choice", selected);
          passEffectsStack(current);
        } else if (current.state.decision?.kind === "resolve-effect-choice") {
          const before = structuredClone(current.state);
          expect(() =>
            answerDecision(current, "resolve-effect-choice", [tokens[0]!.objectId]),
          ).toThrow();
          expect(current.state).toEqual(before);
          answerDecision(current, "resolve-effect-choice", []);
          passEffectsStack(current);
        }
        expect(current.state.decision).toBeNull();
        for (const token of tokens)
          expect(current.state.objects[token.objectId]?.zone).toBe(
            selected.includes(token.objectId) ? undefined : "field",
          );
        for (const c of nonTokens) expect(current.state.objects[c.objectId]?.zone).toBe("field");
        expect(current.player("p1").zone("field")).toEqual(own);
        expect(current.player("p2").zone("graveyard")).toHaveLength(0);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("counts tokens at resolution after an opposing token is sacrificed in response", () => {
    const { game, champion } = fixture(2);
    activateMode(game, "sacrifice-tokens", champion);
    opportunity(game, "p2");
    game.player("p2").activateAbility(astralShard, "eP07Xxscuq-a1");
    passEffectsStack(game);
    const glimpse = game.state.decision;
    if (glimpse?.kind !== "resolve-glimpse") throw new Error("Expected response Glimpse");
    answerDecision(game, "resolve-glimpse", { kind: "reorder", top: glimpse.cardIds, bottom: [] });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      if (current.state.decision?.kind === "resolve-effect-choice") {
        const before = structuredClone(current.state);
        expect(() =>
          answerDecision(current, "resolve-effect-choice", [
            current.player("p2").card(babySlime).objectId,
          ]),
        ).toThrow();
        expect(current.state).toEqual(before);
        answerDecision(current, "resolve-effect-choice", []);
        passEffectsStack(current);
      }
      expect(current.state.decision).toBeNull();
      expect(current.player("p2").cards(babySlime, { zone: "field" })).toHaveLength(1);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("rejects invalid modes and non-opponent-champion targets before paying the banish cost", () => {
    const { game, champion } = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      before = structuredClone(game.state);
    for (const modeIds of [
      [],
      ["unknown"],
      ["delay-damage", "sacrifice-tokens"],
      ["sacrifice-tokens", "sacrifice-tokens"],
    ]) {
      expect(() => p.activateAbility(heirloomOfMateria, "sZlDgmVTD7-a1", { modeIds })).toThrow();
      expect(game.state).toEqual(before);
    }
    for (const targets of [
      [],
      [p.card(champion).objectId],
      [q.card(giantTortoise).objectId],
      [q.card(heirloomOfMateria).objectId],
      [q.card(champion).objectId, q.card(champion).objectId],
    ]) {
      expect(() =>
        p.activateAbility(heirloomOfMateria, "sZlDgmVTD7-a1", {
          modeIds: ["delay-damage"],
          targets: { "target-champion": targets },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});
