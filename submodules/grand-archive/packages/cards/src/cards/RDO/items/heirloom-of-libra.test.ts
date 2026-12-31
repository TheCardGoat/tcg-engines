import { describe } from "vitest";
import { heirloomOfLibra } from "./heirloom-of-libra.ts";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";
/** @covers MRiM1fnOWC-a2 */
describe("heirloomOfLibra — banish to draw", () => {
  proveBanishItemDraw({
    card: heirloomOfLibra,
    abilityId: "MRiM1fnOWC-a2",
    cost: 3,
    destination: "memory",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";

function fixture(level = 2) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(fireball, true, "activation-discount"),
      level,
    ),
  );
  const zones = () => ({
    field: [heirloomOfLibra, heirloomOfLibra, astralShard, astralShard],
    hand: [fireball, fireball, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
    "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels),
  });
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { id: "p1", champion, zones: zones() },
    playerTwo: { id: "p2", champion, zones: zones() },
  });
  return { game, champion };
}
function opportunity(game: GrandArchiveTestEngine, player: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(player).id) game.player(wait.playerId).pass();
}
function activateMode(game: GrandArchiveTestEngine, mode: string) {
  opportunity(game, "p1");
  const p = game.player("p1"),
    source = p.cards(heirloomOfLibra, { zone: "field" })[0]!;
  p.activateAbility(source, "MRiM1fnOWC-a1", { modeIds: [mode] });
  expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
  return source;
}
function levelOf(
  game: GrandArchiveTestEngine,
  player: string,
  champion: ReturnType<typeof fixture>["champion"],
) {
  const object = game.state.objects[game.player(player).card(champion).objectId]!;
  return deriveGrandArchiveNumericProperty(object, "level", {
    program: game.program,
    state: game.state,
    controllerId: game.player(player).id,
    bindings: {},
  });
}
function fire(
  game: GrandArchiveTestEngine,
  champion: ReturnType<typeof fixture>["champion"],
  actor: string,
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
}
function glimpse(game: GrandArchiveTestEngine, actor: string, allowed: boolean) {
  opportunity(game, actor);
  const p = game.player(actor),
    source = p.cards(astralShard, { zone: "field" })[0]!,
    before = p.zone("main-deck");
  p.activateAbility(source, "eP07Xxscuq-a1");
  expect(p.zone("field").some((c) => c.objectId === source.objectId)).toBe(false);
  passEffectsStack(game);
  if (allowed) {
    expect(game.state.decision).toMatchObject({
      kind: "resolve-glimpse",
      playerId: p.id,
      cardIds: before.slice(0, 2).map((c) => c.objectId),
    });
    answerDecision(game, "resolve-glimpse", {
      kind: "reorder",
      top: [],
      bottom: before.slice(0, 2).map((c) => c.objectId),
    });
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual([...before.slice(2), ...before.slice(0, 2)]);
  } else {
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toEqual(before);
  }
}
/** @covers MRiM1fnOWC-a1 */
describe("Heirloom of Libra — opponent-only modes", () => {
  it.each([0, 2, 5, 7])("subtracts five from LV %s, affects spell damage, and expires", (level) => {
    const { game, champion } = fixture(level);
    activateMode(game, "lower-level");
    expect(levelOf(game, "p2", champion)).toBe(level);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(levelOf(current, "p1", champion)).toBe(level);
      expect(levelOf(current, "p2", champion)).toBe(level - 5);
      fire(current, champion, "p2");
      passEffectsStack(current);
      expect(current.markedDamage(current.player("p1").card(champion).objectId)).toBe(
        Math.max(0, level - 4),
      );
      advanceToMain(current, "p2");
      expect(levelOf(current, "p2", champion)).toBe(level);
      fire(current, champion, "p2");
      passEffectsStack(current);
      expect(current.markedDamage(current.player("p1").card(champion).objectId)).toBe(
        Math.max(0, level - 4) + level + 1,
      );
    }
    expect(copy.state).toEqual(game.state);
  });
  it("two independent penalties stack and expire together", () => {
    const { game, champion } = fixture(7);
    activateMode(game, "lower-level");
    passEffectsStack(game);
    activateMode(game, "lower-level");
    passEffectsStack(game);
    expect(levelOf(game, "p2", champion)).toBe(-3);
    expect(levelOf(game, "p1", champion)).toBe(7);
    advanceToMain(game, "p2");
    expect(levelOf(game, "p2", champion)).toBe(7);
  });
  it("changes the LV used by a spell already on the Effects Stack", () => {
    const { game, champion } = fixture(7);
    fire(game, champion, "p2");
    activateMode(game, "lower-level");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.markedDamage(current.player("p1").card(champion).objectId)).toBe(3);
    }
    expect(copy.state).toEqual(game.state);
  });
  it.each(["lower-level", "forbid-glimpse"])(
    "glimpse restriction is opponent-only and specific to the chosen mode: %s",
    (mode) => {
      const { game } = fixture();
      activateMode(game, mode);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        glimpse(current, "p1", true);
        glimpse(current, "p2", mode === "lower-level");
        advanceToMain(current, "p2");
        glimpse(current, "p2", true);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("prevents an already activated Glimpse when the restriction resolves first", () => {
    const { game } = fixture(),
      q = game.player("p2");
    opportunity(game, "p2");
    q.activateAbility(q.cards(astralShard, { zone: "field" })[0]!, "eP07Xxscuq-a1");
    activateMode(game, "forbid-glimpse");
    const before = q.zone("main-deck"),
      copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.decision).toBeNull();
      expect(current.player("p2").zone("main-deck")).toEqual(before);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("does not prevent Glimpse before its restriction resolves", () => {
    const { game } = fixture();
    activateMode(game, "forbid-glimpse");
    opportunity(game, "p2");
    const q = game.player("p2"),
      before = q.zone("main-deck");
    q.activateAbility(q.cards(astralShard, { zone: "field" })[0]!, "eP07Xxscuq-a1");
    resolveEntryTop(game);
    expect(game.state.decision?.kind).toBe("resolve-glimpse");
    answerDecision(game, "resolve-glimpse", {
      kind: "reorder",
      top: before.slice(0, 2).map((c) => c.objectId),
      bottom: [],
    });
    passEffectsStack(game);
    glimpse(game, "p2", false);
  });
  it("invalid modes and opposing ownership leave the source and state untouched", () => {
    const { game } = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      source = p.cards(heirloomOfLibra, { zone: "field" })[0]!,
      before = structuredClone(game.state);
    for (const modeIds of [
      [],
      ["unknown"],
      ["lower-level", "forbid-glimpse"],
      ["lower-level", "lower-level"],
    ]) {
      expect(() => p.activateAbility(source, "MRiM1fnOWC-a1", { modeIds })).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activateAbility(q.cards(heirloomOfLibra, { zone: "field" })[0]!, "MRiM1fnOWC-a1", {
        modeIds: ["lower-level"],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    activateMode(game, "forbid-glimpse");
    passEffectsStack(game);
    const after = structuredClone(game.state);
    expect(() =>
      p.activateAbility(source, "MRiM1fnOWC-a1", { modeIds: ["lower-level"] }),
    ).toThrow();
    expect(game.state).toEqual(after);
  });
});
