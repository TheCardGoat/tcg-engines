import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  type GrandArchiveObjectId,
  deriveGrandArchiveNumericProperty,
} from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  dreamFairy,
  sabelaGossamerPenance,
  naiaDivinerOfFortunes,
  warriorOfTheFaeRealm,
  spiritOfWater,
  raiSpellcrafter,
  spiritOfWind,
  lorraineWanderingWarrior,
  lorraineBlademaster,
  lorraineCruxKnight,
  trainingSword,
  waterBarrier,
  woodlandSquirrels,
  openingCut,
  idleThoughts,
} from "./index.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";

// Explicit synthetic fast actions isolate control and source-removal boundaries.
function boundaryAction(
  kind: "change-control" | "destroy",
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  if (idleThoughts.layout.kind !== "single-faced") throw new Error("Expected face");
  return {
    ...idleThoughts,
    canonicalId: `duration-${kind}`,
    slug: `duration-${kind}`,
    layout: {
      kind: "single-faced",
      face: {
        ...idleThoughts.layout.face,
        id: `duration-${kind}:face:default`,
        catalogId: `duration-${kind}`,
        name: `Duration ${kind}`,
        cost: { kind: "reserve", amount: 0 },
        speed: "fast",
        abilities: [
          {
            id: `duration-${kind}-a1`,
            kind: "card-resolution",
            text: "Synthetic source boundary",
            targets: [
              {
                id: "target",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  filter: { kind: "type", oneOf: ["ALLY"] },
                },
              },
            ],
            effect:
              kind === "change-control"
                ? { kind, subject: { kind: "bound", binding: "target" }, controller: "opponent" }
                : { kind, subject: { kind: "bound", binding: "target" } },
          },
        ],
      },
    },
  };
}
const transfer = boundaryAction("change-control"),
  remove = boundaryAction("destroy");
function restored(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
function setup(
  actor: string,
  source: typeof dreamFairy,
  banished: typeof waterBarrier = waterBarrier,
  swordInMemory = false,
) {
  const other = actor === "p1" ? "p2" : "p1";
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: source === dreamFairy ? spiritOfWind : spiritOfWater,
      lineage:
        source === sabelaGossamerPenance
          ? [lorraineWanderingWarrior, lorraineBlademaster, lorraineCruxKnight]
          : [raiSpellcrafter],
      preserveMainDeckOrder: true,
      zones: {
        hand: [
          source,
          transfer,
          remove,
          ...(swordInMemory ? [] : [openingCut, openingCut]),
          ...Array.from({ length: 7 }, () => idleThoughts),
        ],
        memory: swordInMemory ? [openingCut, openingCut] : [],
        banishment: [trainingSword],
        "main-deck": [banished, ...Array.from({ length: 12 }, () => woodlandSquirrels)],
      },
    },
    playerTwo: {
      id: other,
      champion: spiritOfWater,
      zones: {
        field: [woodlandSquirrels],
        hand: [
          woodlandSquirrels,
          openingCut,
          transfer,
          ...Array.from({ length: 4 }, () => idleThoughts),
        ],
        "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player(actor);
  const sourceId = p.card(source, { zone: "hand" }).objectId;
  p.activate(source, {
    reservePayment: p
      .cards(idleThoughts, { zone: "hand" })
      .slice(0, 3)
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  passEffectsStack(game);
  return { game, actor, other, sourceId };
}
function act(f: ReturnType<typeof setup>, who: string, card: typeof transfer) {
  if (f.game.state.opportunity?.holderId !== who)
    f.game.player(who === f.actor ? f.other : f.actor).pass();
  f.game.player(who).activate(card, { targets: { target: [f.sourceId] } });
  passEffectsStack(f.game);
  f.game = restored(f.game);
}
function activateBanished(
  f: ReturnType<typeof setup>,
  cardId: GrandArchiveObjectId,
  amount: number,
) {
  const copy = restored(f.game);
  if (copy.state.turn.playerId !== f.actor || copy.state.turn.phase !== "main")
    advanceToMain(copy, f.actor);
  if (copy.state.opportunity?.holderId !== f.actor) copy.player(f.other).pass();
  const p = copy.player(f.actor);
  const result = p.tryExecute({
    move: "activate-card",
    cardId,
    ...(copy.state.objects[cardId]?.definitionId === openingCut.canonicalId
      ? { attackAttackerId: p.card(spiritOfWater).objectId }
      : {}),
    reservePayment: p
      .cards(idleThoughts, { zone: "hand" })
      .slice(0, amount)
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  return result.ok;
}
function opponentAllyAllowed(f: ReturnType<typeof setup>) {
  const copy = restored(f.game);
  advanceToMain(copy, f.other);
  const q = copy.player(f.other);
  return q.tryExecute({
    move: "activate-card",
    cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
    reservePayment: [],
  }).ok;
}
for (const actor of ["p1", "p2"]) {
  it(`${actor}: Dream Fairy's name prohibition follows continued source control`, () => {
    const f = setup(actor, dreamFairy);
    const target = f.game.player(f.other).card(woodlandSquirrels, { zone: "field" }).objectId;
    answerDecision(f.game, "announce-triggered-ability", { targets: { "target-ally": [target] } });
    passEffectsStack(f.game);
    expect(f.game.state.objects[target]?.zone).toBe("memory");
    expect(opponentAllyAllowed(f)).toBe(false);
    act(f, actor, transfer);
    expect(opponentAllyAllowed(f)).toBe(true);
    act(f, f.other, transfer);
    expect(opponentAllyAllowed(f)).toBe(false);
    act(f, actor, remove);
    expect(opponentAllyAllowed(f)).toBe(true);
  });
  it(`${actor}: Sabela's Sword bonus follows continued source control`, () => {
    const f = setup(actor, sabelaGossamerPenance);
    const sword = f.game.player(actor).card(trainingSword, { zone: "banishment" }).objectId;
    passEffectsStack(f.game);
    answerDecision(f.game, "resolve-effect-choice", [sword]);
    const power = () =>
      deriveGrandArchiveNumericProperty(f.game.state.objects[sword]!, "power", {
        program: f.game.program,
        state: f.game.state,
        controllerId: f.game.player(actor).id,
        bindings: {},
      });
    expect(f.game.state.objects[sword]).toMatchObject({
      zone: "field",
      counters: { "named:bond": 1 },
    });
    expect(power()).toBe(3);
    act(f, actor, transfer);
    expect(power()).toBe(1);
    expect(f.game.state.objects[sword]?.zone).toBe("field");
    act(f, f.other, transfer);
    expect(power()).toBe(3);
    act(f, actor, remove);
    expect(f.game.state.objects[sword]?.zone).toBe("banishment");
  });
  it(`${actor}: Naia's banished Spell permission follows continued source control`, () => {
    const f = setup(actor, naiaDivinerOfFortunes);
    passEffectsStack(f.game);
    const card = f.game.player(actor).card(waterBarrier, { zone: "main-deck" }).objectId;
    answerDecision(f.game, "resolve-effect-choice", [card]);
    expect(f.game.player(actor).zone("graveyard")).toHaveLength(2);
    expect(activateBanished(f, card, 3)).toBe(true);
    act(f, actor, transfer);
    expect(activateBanished(f, card, 3)).toBe(false);
    act(f, f.other, transfer);
    expect(activateBanished(f, card, 3)).toBe(true);
    act(f, actor, remove);
    expect(activateBanished(f, card, 3)).toBe(false);
  });
  it(`${actor}: Naia does not permit a non-Spell from banishment`, () => {
    const f = setup(actor, naiaDivinerOfFortunes, woodlandSquirrels);
    passEffectsStack(f.game);
    const card = f.game.player(actor).cards(woodlandSquirrels, { zone: "main-deck" })[0]!.objectId;
    answerDecision(f.game, "resolve-effect-choice", [card]);
    expect(activateBanished(f, card, 0)).toBe(false);
  });
  for (const origin of ["hand", "memory"] as const) {
    it(`${actor}: Warrior accepts a Sword attack from ${origin} and follows source control on later turns`, () => {
      const f = setup(actor, warriorOfTheFaeRealm, waterBarrier, origin === "memory");
      passEffectsStack(f.game);
      answerDecision(f.game, "resolve-optional-effect", true);
      const card = f.game.player(actor).cards(openingCut, { zone: origin })[0]!.objectId;
      const before = f.game.state;
      for (const invalid of [
        f.game.player(actor).cards(idleThoughts, { zone: "hand" })[0]!.objectId,
        f.game.player(f.other).card(openingCut, { zone: "hand" }).objectId,
        f.game.player(actor).card(trainingSword, { zone: "banishment" }).objectId,
      ]) {
        expect(() => answerDecision(f.game, "resolve-effect-choice", [invalid])).toThrow();
        expect(f.game.state).toEqual(before);
      }
      answerDecision(f.game, "resolve-effect-choice", [card]);
      f.game = restored(f.game);
      expect(f.game.state.objects[card]?.zone).toBe("banishment");
      expect(f.game.player(actor).zone("memory")).toHaveLength(origin === "memory" ? 5 : 4);
      expect(activateBanished(f, card, 1)).toBe(false);
      const turn = f.game.state.turn.number;
      advanceToMain(f.game, actor, turn);
      f.game = restored(f.game);
      expect(activateBanished(f, card, 1)).toBe(true);
      act(f, actor, transfer);
      expect(activateBanished(f, card, 1)).toBe(false);
      act(f, f.other, transfer);
      expect(activateBanished(f, card, 1)).toBe(true);
      act(f, actor, remove);
      expect(activateBanished(f, card, 1)).toBe(false);
    });
  }
  it(`${actor}: Warrior lost before the later-turn trigger grants no permission until regained`, () => {
    const f = setup(actor, warriorOfTheFaeRealm);
    passEffectsStack(f.game);
    answerDecision(f.game, "resolve-optional-effect", true);
    const card = f.game.player(actor).cards(openingCut, { zone: "hand" })[0]!.objectId;
    answerDecision(f.game, "resolve-effect-choice", [card]);
    act(f, actor, transfer);
    advanceToMain(f.game, actor, f.game.state.turn.number);
    f.game = restored(f.game);
    expect(activateBanished(f, card, 1)).toBe(false);
    act(f, f.other, transfer);
    expect(activateBanished(f, card, 1)).toBe(true);
  });
  it(`${actor}: Warrior's optional decline neither banishes nor draws`, () => {
    const f = setup(actor, warriorOfTheFaeRealm);
    passEffectsStack(f.game);
    const deck = f.game.player(actor).zone("main-deck");
    answerDecision(f.game, "resolve-optional-effect", false);
    expect(f.game.player(actor).cards(openingCut, { zone: "hand" })).toHaveLength(2);
    expect(f.game.player(actor).zone("memory")).toHaveLength(3);
    expect(f.game.player(actor).zone("main-deck")).toEqual(deck);
    expect(f.game.state.decision).toBeNull();
  });
}
