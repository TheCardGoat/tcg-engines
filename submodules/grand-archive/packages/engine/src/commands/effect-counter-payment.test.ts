import { describe, expect, it } from "vitest";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import {
  diaoChanEnchantress,
  diaoChanIdyllCorsage,
  spiritOfWater,
  frostnipPirouette,
  freezingGambit,
  woodlandSquirrels,
  pawnPiece,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { previewGrandArchiveEffectActivation } from "./card-activation-preview.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

function fixture(
  actor: "p1" | "p2",
  options: {
    gambit?: boolean;
    counters?: number;
    pawn?: boolean;
    upgraded?: boolean;
    ownTurn?: boolean;
    card?: GrandArchiveCard<GrandArchiveAbilityDefinition>;
    decline?: boolean;
  } = {},
) {
  const card = options.card ?? (options.gambit ? freezingGambit : frostnipPirouette);
  const active = {
    id: actor,
    champion: spiritOfWater,
    lineage: [diaoChanEnchantress, ...(options.upgraded ? [diaoChanIdyllCorsage] : [])],
    zones: {
      memory: [card, woodlandSquirrels],
      hand: [woodlandSquirrels, woodlandSquirrels],
      field: options.pawn ? [pawnPiece] : [],
    },
  };
  const other = {
    id: actor === "p1" ? "p2" : "p1",
    champion: spiritOfWater,
    zones: { field: [woodlandSquirrels], memory: [card] },
  };
  const base = GrandArchiveTestEngine.startFixture({
    firstPlayer: (actor === "p1") === !!options.ownTurn ? "playerOne" : "playerTwo",
    playerOne: actor === "p1" ? active : other,
    playerTwo: actor === "p2" ? active : other,
  });
  const hero = base.player(actor).card(spiritOfWater).objectId;
  // Starting champion lineage and glimmer are explicit fixture setup.
  let game = GrandArchiveTestEngine.fromState(base.program, {
    ...base.state,
    objects: {
      ...base.state.objects,
      [hero]: {
        ...base.state.objects[hero]!,
        counters: { "named:glimmer": options.counters ?? 4 },
      },
    },
  });
  const player = game.player(actor),
    otherPlayer = game.player(other.id);
  const source = player.card(diaoChanEnchantress).objectId;
  const cardId = player.card(card, { zone: "memory" }).objectId;
  if (!options.ownTurn) otherPlayer.pass();
  const activate = () =>
    game.tryExecute(player.id, {
      move: "activate-ability",
      sourceId: source,
      abilityId: "00xbh8oc00-a2",
    });
  const announce = () => {
    const result = activate();
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    expect(game.state.objects[hero]!.states.has("rested")).toBe(true);
    for (let i = 0; !game.state.decision && i < 8; i++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      const pass = game.tryExecute(wait.playerId, { move: "pass" });
      expect(pass.ok, pass.ok ? "" : pass.message).toBe(true);
    }
    const choose = game.state.decision;
    if (choose?.kind !== "resolve-effect-choice")
      throw new Error(`Expected selection; received ${choose?.kind}`);
    if (options.decline) {
      game.player(actor).execute({
        move: "answer-decision",
        decisionId: choose.id,
        stateVersion: choose.stateVersion,
        answer: [],
      });
      return {
        game,
        decision: choose,
        preview: () => {
          throw new Error("Declined search has no activation preview");
        },
      };
    }
    const before = game.state;
    for (const invalid of [
      player.card(woodlandSquirrels, { zone: "memory" }).objectId,
      otherPlayer.card(card, { zone: "memory" }).objectId,
    ]) {
      expect(
        game.tryExecute(player.id, {
          move: "answer-decision",
          decisionId: choose.id,
          stateVersion: choose.stateVersion,
          answer: [invalid],
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
    game.player(actor).execute({
      move: "answer-decision",
      decisionId: choose.id,
      stateVersion: choose.stateVersion,
      answer: [cardId],
    });
    const decision = game.state.decision;
    if (decision?.kind !== "announce-effect-activation")
      throw new Error(`Expected activation; received ${decision?.kind}`);
    expect(game.state.objects[hero]!.counters["named:glimmer"]).toBe(options.counters ?? 4);
    game = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    const preview = (draft: Parameters<typeof previewGrandArchiveEffectActivation>[2]["draft"]) =>
      previewGrandArchiveEffectActivation(game.program, game.state, {
        playerId: player.id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: decision.id,
        activate: true,
        draft,
      });
    return { game, preview, decision };
  };
  return { game, player, hero, cardId, source, activate, announce };
}

for (const actor of ["p1", "p2"] as const)
  describe(`Diao Chan counter payments (${actor})`, () => {
    for (const upgraded of [false, true])
      it(`inherits through lineage=${upgraded}, applies the real discount, and pays only on activation`, () => {
        const f = fixture(actor, { upgraded });
        const { game, preview, decision } = f.announce();
        const ready = preview({});
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        if (ready.status !== "ready") throw new Error("Expected ready");
        expect(game.state.objects[f.hero]!.counters["named:glimmer"]).toBe(4);
        game.player(actor).execute(ready.command);
        expect(game.state.objects[f.hero]!.counters["named:glimmer"]).toBe(2);
        expect(game.state.objects[f.cardId]!.zone).toBe("effects-stack");
        expect(game.player(actor).zone("hand")).toHaveLength(2);
        expect(game.player(actor).zone("memory")).toHaveLength(1);
        expect(game.tryExecute(game.player(actor).id, ready.command).ok).toBe(false);
        game.resolveStackUntilChoice();
        const choose = game.state.decision;
        if (choose?.kind === "resolve-effect-choice")
          game.player(actor).execute({
            move: "answer-decision",
            decisionId: choose.id,
            stateVersion: choose.stateVersion,
            answer: [],
          });
        game.resolveStackUntilChoice();
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.objects[f.cardId]!.zone).toBe("graveyard");
      });
    it("rejects insufficient glimmer and hand substitution atomically", () => {
      const f = fixture(actor, { counters: 1 });
      const { game, decision } = f.announce();
      const before = game.state;
      for (const reservePayment of [
        [],
        game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      ]) {
        expect(
          game.tryExecute(game.player(actor).id, {
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: { reservePayment },
          }).ok,
        ).toBe(false);
        expect(game.state).toEqual(before);
      }
    });
    for (const pawn of [false, true])
      it(`preserves Freezing Gambit's mandatory sacrifice; eligible ally=${pawn}`, () => {
        const f = fixture(actor, { gambit: true, pawn });
        const { game, preview, decision } = f.announce();
        const draft = {
          modeIds: ["mode-2"],
          targets: { "target-1": [f.hero] },
          costPaymentOrders: [{ path: [], order: [0, 1] }],
        };
        const before = game.state;
        expect(
          game.tryExecute(game.player(actor).id, {
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: draft,
          }).ok,
        ).toBe(false);
        expect(game.state).toEqual(before);
        if (!pawn) return;
        const sacrifice = game.player(actor).card(pawnPiece).objectId;
        const ready = preview({ ...draft, costSelections: [[sacrifice]] });
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        if (ready.status !== "ready") throw new Error("Expected ready");
        game.player(actor).execute(ready.command);
        expect(game.state.objects[f.hero]!.counters["named:glimmer"]).toBe(2);
        expect(game.state.objects[sacrifice]).toBeUndefined();
        game.resolveStackUntilChoice();
        expect(game.state.stack).toHaveLength(0);
      });
    it("can fail to find a private Reaction Spell, even with sufficient glimmer", () => {
      const f = fixture(actor, { decline: true });
      const { game } = f.announce();
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[f.hero]!.counters["named:glimmer"]).toBe(4);
      expect(game.state.objects[f.cardId]!.zone).toBe("memory");
    });
    it.each([1, 4])("can abandon the private searched activation with %i glimmer", (counters) => {
      const f = fixture(actor, { counters });
      const { game, decision } = f.announce();
      const decline = previewGrandArchiveEffectActivation(game.program, game.state, {
        playerId: game.player(actor).id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: decision.id,
        draft: {},
        activate: false,
      });
      expect(decline.status, JSON.stringify(decline)).toBe("ready");
      if (decline.status !== "ready") throw new Error("Expected ready decline");
      game.player(actor).execute(decline.command);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[f.hero]!.counters["named:glimmer"]).toBe(counters);
      expect(game.state.objects[f.cardId]!.zone).toBe("memory");
      expect(game.state.objects[f.hero]!.states.has("rested")).toBe(true);
    });
    it("rejects activation on its controller's own turn", () => {
      const f = fixture(actor, { ownTurn: true });
      const before = f.game.state;
      expect(f.activate().ok).toBe(false);
      expect(f.game.state).toEqual(before);
    });
  });

function counterControl(
  kind: "increase" | "additional" | "variable" | "optional",
): GrandArchiveCard<GrandArchiveExecutableAbility> {
  if (frostnipPirouette.layout.kind !== "single-faced") throw new Error("Expected face");
  const additionalCost: GrandArchiveAbilityCost | undefined =
    kind === "additional"
      ? { kind: "pay-reserve", amount: 2 }
      : kind === "optional"
        ? { kind: "optional", bindPaidAs: "extra", cost: { kind: "pay-reserve", amount: 2 } }
        : undefined;
  const abilities: GrandArchiveExecutableAbility[] = [
    {
      id: "counterControl-a1",
      kind: "card-resolution",
      text: "Explicit payment control",
      ...(kind === "variable"
        ? {
            variables: [{ kind: "chosen" as const, symbol: "X" as const, minimum: 0, maximum: 40 }],
          }
        : {}),
      ...(additionalCost ? { additionalCost } : {}),
      effect: { kind: "draw", player: "controller", amount: 0 },
    },
  ];
  if (kind === "increase")
    abilities.push({
      id: "counterControl-a2",
      kind: "static",
      staticKind: "effects",
      text: "Explicit increase control",
      effects: [
        {
          kind: "rule-modification",
          mode: "modify-cost",
          action: "activate",
          subject: { kind: "source" },
          costKind: "reserve",
          costOperation: "add",
          amount: 3,
          duration: { kind: "while-source-in-functional-zone" },
        },
      ],
    });
  return {
    ...frostnipPirouette,
    canonicalId: "counter-payment-control",
    slug: "counter-payment-control",
    layout: {
      kind: "single-faced",
      face: {
        ...frostnipPirouette.layout.face,
        id: "counter-payment-control:face:default",
        catalogId: "counter-payment-control",
        cost: {
          kind: "reserve",
          amount: kind === "variable" ? { kind: "variable", symbol: "X" } : 2,
        },
        abilities,
      },
    },
  };
}

for (const kind of ["increase", "additional", "variable", "optional"] as const)
  it(`counter replacement preserves ${kind} cost semantics`, () => {
    const f = fixture("p1", { card: counterControl(kind), counters: 10 });
    const { game, preview } = f.announce();
    const draft = {
      ...(kind === "variable" ? { variables: { X: 3 } } : {}),
      ...(["additional", "optional"].includes(kind)
        ? { costPaymentOrders: [{ path: [], order: [1, 0] }] }
        : {}),
      ...(kind === "optional" ? { payOptionalCost: true } : {}),
    };
    const ready = preview(draft);
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    if (ready.status !== "ready") throw new Error("Expected ready");
    game.player("p1").execute(ready.command);
    expect(game.state.objects[f.hero]!.counters["named:glimmer"]).toBe(
      10 - (kind === "increase" ? 5 : kind === "variable" ? 3 : 4),
    );
    expect(game.player("p1").zone("hand")).toHaveLength(2);
  });

it("rejects malformed persisted counter-payment context", () => {
  const f = fixture("p1");
  const { game } = f.announce();
  const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
  snapshot.resolution.pendingActivation.reservePaymentMethod.incarnation = -1;
  expect(() => restoreGrandArchiveMatchSnapshot(game.program, snapshot)).toThrow(/decision-graph/);
});
