import { expect, it, vi } from "vitest";
import {
  artOfWar,
  sealedBladeDoa,
  beseechTheWinds,
  theMajesticSpirit,
  trainingSword,
  spiritOfWind,
  lorraineWanderingWarrior,
  lorraineBlademaster,
  lorraineCruxKnight,
  woodlandSquirrels,
  nippingKicker,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import * as random from "../game/random.ts";
import { previewGrandArchiveEffectMaterialization } from "./materialization-preview.ts";

function setup(
  actor: string,
  alternative: boolean,
  memory = 0,
  floating = 0,
  target = theMajesticSpirit,
  field: readonly (typeof artOfWar)[] = [],
) {
  return GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: spiritOfWind,
      lineage: [lorraineWanderingWarrior, lorraineBlademaster, lorraineCruxKnight],
      zones: {
        field,
        hand: [beseechTheWinds, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
        memory: Array.from({ length: memory }, () => woodlandSquirrels),
        graveyard: Array.from({ length: floating }, () => nippingKicker),
        "material-deck": [target, ...(alternative ? [trainingSword] : [])],
      },
    },
    playerTwo: { id: actor === "p1" ? "p2" : "p1", champion: spiritOfWind },
  });
}
function resolveSearch(game: GrandArchiveTestEngine, actor: string) {
  const p = game.player(actor);
  p.activate(beseechTheWinds, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  for (let n = 0; !game.state.decision && game.state.stack.length > 0 && n < 8; n++) {
    const w = game.waitState();
    if (w.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(w.playerId).pass();
  }
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
function answer(game: GrandArchiveTestEngine, actor: string, value: unknown) {
  const d = game.state.decision;
  if (!d) throw new Error("Expected decision");
  return game.tryExecute(game.player(actor).id, {
    move: "answer-decision",
    decisionId: d.id,
    stateVersion: d.stateVersion,
    answer: value,
  });
}
function expectPayment(game: GrandArchiveTestEngine, actor: string, cost: object) {
  const snapshot = structuredClone(game.state);
  const options = game
    .player(actor)
    .legalCommands()
    .map(({ command }) => command);
  expect(options).toContainEqual(
    expect.objectContaining({
      move: "answer-decision",
      answer: expect.objectContaining(cost),
    }),
  );
  expect(game.state).toEqual(snapshot);
}

function restrictedWeapon(extra: "none" | "pay-memory" | "pay-reserve"): typeof sealedBladeDoa {
  if (extra === "none") return sealedBladeDoa;
  if (sealedBladeDoa.layout.kind !== "single-faced") throw new Error("Expected weapon");
  const face = sealedBladeDoa.layout.face;
  return {
    ...sealedBladeDoa,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        abilities: [
          ...face.abilities,
          {
            kind: "card-resolution",
            id: "mDN1CI9IEe-a3",
            text: "Pay one additional unit.",
            additionalCost: { kind: extra, amount: 1 },
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
}

for (const extra of ["none", "pay-memory", "pay-reserve"] as const) {
  for (const count of [2, 3, 4]) {
    it(`requires only Floating Memory for Sealed Blade (${extra}, available=${count})`, () => {
      const weapon = restrictedWeapon(extra),
        due = extra === "pay-memory" ? 4 : 3;
      const base = setup("p1", true, 4, count, weapon, [artOfWar]);
      const game = resolveSearch(base, "p1");
      const p = game.player("p1"),
        relic = p.card(artOfWar),
        card = p.card(weapon);
      const submit = (value: unknown) => answer(game, p.id, value).ok;
      const before = game.state;
      if (count < due || extra === "pay-reserve") {
        expect(submit([card.objectId])).toBe(false);
        expect(game.state).toEqual(before);
        expect(submit([p.card(trainingSword).objectId])).toBe(true);
        expect(submit({})).toBe(true);
        game.resolveStackUntilChoice();
        expect(p.cards(trainingSword, { zone: "field" })).toHaveLength(1);
        expect(p.zone("memory")).toHaveLength(7);
        return;
      }
      expect(submit([card.objectId])).toBe(true);
      const ids = p.cards(nippingKicker, { zone: "graveyard" }).map((c) => c.objectId);
      const price = ids.slice(0, due);
      const pending = game.state;
      const preview = (floatingMemoryCardIds?: typeof ids) =>
        previewGrandArchiveEffectMaterialization(game.program, game.state, {
          playerId: p.id,
          decisionId: pending.decision!.id,
          expectedStateVersion: pending.stateVersion,
          draft: { floatingMemoryCardIds },
        });
      for (const supplied of [undefined, price.slice(1)]) {
        expect(preview(supplied)).toMatchObject({
          status: "incomplete",
          paymentSteps: [
            {
              kind: "floating-memory-payment",
              candidateIds: ids,
              minimum: due,
              maximum: due,
              status: "missing",
            },
          ],
        });
      }
      expect(preview(price).status).toBe("ready");
      expect(submit({ floatingMemoryCardIds: price.slice(1) })).toBe(false);
      expect(
        submit({
          floatingMemoryCardIds: price.slice(1),
          paymentContributions: [{ ruleId: `static:${relic.objectId}:fjne9ri261-a3:0` }],
        }),
      ).toBe(false);
      expect(game.state).toEqual(pending);
      expect(submit({ floatingMemoryCardIds: price })).toBe(true);
      game.resolveStackUntilChoice();
      expect(game.state.objects[card.objectId]!.zone).toBe("field");
      expect(game.state.objects[relic.objectId]!.zone).toBe("field");
      expect(p.zone("memory")).toHaveLength(7);
      expect(p.cards(nippingKicker, { zone: "banishment" })).toHaveLength(due);
      expect(game.state.random).toEqual(pending.random);
    });
  }
}

for (const actor of ["p1", "p2"]) {
  for (const floating of [false, true])
    for (const short of [false, true]) {
      it(`${actor}: counts Art of War once before offering the Spirit (floating=${floating}, short=${short})`, () => {
        const supply = 8 - Number(short);
        const base = setup(
          actor,
          false,
          floating ? 0 : supply,
          floating ? supply : 0,
          theMajesticSpirit,
          [artOfWar],
        );
        const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
        try {
          const game = resolveSearch(base, actor);
          const p = game.player(actor),
            relic = p.card(artOfWar),
            spirit = p.card(theMajesticSpirit);
          expect(shuffle).not.toHaveBeenCalled();
          if (short) {
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
            expect(p.zone("material-deck")).toEqual([spirit]);
            expect(game.state.objects[relic.objectId]!.zone).toBe("field");
            return;
          }
          expect(answer(game, actor, [spirit.objectId]).ok).toBe(true);
          expect(shuffle).not.toHaveBeenCalled();
          expect(
            answer(game, actor, {
              floatingMemoryCardIds: p
                .cards(nippingKicker, { zone: "graveyard" })
                .map((c) => c.objectId),
              paymentContributions: [{ ruleId: `static:${relic.objectId}:fjne9ri261-a3:0` }],
            }).ok,
          ).toBe(true);
          game.resolveStackUntilChoice();
          expect(game.state.objects[relic.objectId]!.zone).toBe("banishment");
          expect(game.state.objects[spirit.objectId]!.zone).toBe("field");
          expect(p.zone("memory")).toHaveLength(0);
        } finally {
          shuffle.mockRestore();
        }
      });
    }
  it(`${actor}: finishes when every materialization has a proven fixed memory shortfall`, () => {
    const game = resolveSearch(setup(actor, false), actor);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.player(actor).cards(theMajesticSpirit, { zone: "material-deck" })).toHaveLength(1);
    expect(game.player(actor).zone("memory")).toHaveLength(3);
  });
  it(`${actor}: cannot evade a payable mandatory alternative through an unaffordable selection`, () => {
    const game = resolveSearch(setup(actor, true), actor);
    const p = game.player(actor),
      before = game.state;
    expect(answer(game, actor, [p.card(theMajesticSpirit).objectId]).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(answer(game, actor, []).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(answer(game, actor, [p.card(trainingSword).objectId]).ok).toBe(true);
    expect(answer(game, actor, false).ok).toBe(false);
    expect(answer(game, actor, {}).ok).toBe(true);
    game.resolveStackUntilChoice();
    expect(p.cards(trainingSword, { zone: "field" })).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(3);
  });
  for (const sources of [0, 1, 2]) {
    it(`${actor}: supplies a playable announcement with ${9 - sources} Floating Memory and ${sources} contributions`, () => {
      const count = 9 - sources;
      const game = resolveSearch(
        setup(
          actor,
          true,
          0,
          count,
          theMajesticSpirit,
          Array.from({ length: sources }, () => artOfWar),
        ),
        actor,
      );
      const p = game.player(actor);
      const spirit = p.card(theMajesticSpirit);
      expect(answer(game, actor, [spirit.objectId]).ok).toBe(true);
      const paymentContributions = p
        .cards(artOfWar)
        .map((c) => ({ ruleId: `static:${c.objectId}:fjne9ri261-a3:0` }));
      const fields = {
        floatingMemoryCardIds: p.cards(nippingKicker).map((c) => c.objectId),
        ...(sources ? { paymentContributions } : {}),
      };
      expectPayment(game, actor, fields);
      expect(answer(game, actor, fields).ok).toBe(true);
      game.resolveStackUntilChoice();
      expect(p.cards(theMajesticSpirit, { zone: "field" })).toHaveLength(1);
      expect(p.cards(artOfWar, { zone: "banishment" })).toHaveLength(sources);
      expect(p.cards(nippingKicker, { zone: "banishment" })).toHaveLength(count);
      expect(p.zone("memory")).toHaveLength(0);
    });
  }
  for (const floating of [0, 9])
    it(`${actor}: keeps an affordable Spirit with ${floating} Floating Memory and does not sample payment during filtering`, () => {
      const base = setup(actor, true, 9 - floating, floating);
      const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
      try {
        const game = resolveSearch(base, actor);
        const p = game.player(actor);
        expect(shuffle).not.toHaveBeenCalled();
        expect(answer(game, actor, [p.card(theMajesticSpirit).objectId]).ok).toBe(true);
        expect(shuffle).not.toHaveBeenCalled();
        expect(answer(game, actor, false).ok).toBe(false);
        expect(
          answer(game, actor, {
            floatingMemoryCardIds: p
              .cards(nippingKicker, { zone: "graveyard" })
              .map((c) => c.objectId),
          }).ok,
        ).toBe(true);
        expect(shuffle).toHaveBeenCalledTimes(1);
        game.resolveStackUntilChoice();
        expect(p.cards(theMajesticSpirit, { zone: "field" })).toHaveLength(1);
        expect(p.zone("memory")).toHaveLength(0);
        expect(p.cards(nippingKicker, { zone: "banishment" })).toHaveLength(floating);
      } finally {
        shuffle.mockRestore();
      }
    });
}

for (const declaration of ["variable", "optional-modes", "random-modes", "unbounded"] as const) {
  for (const affordable of [false, true])
    it(`checks ${declaration} affordability=${affordable} without sampling choices`, () => {
      if (theMajesticSpirit.layout.kind !== "single-faced") throw new Error("Expected face");
      const target: typeof theMajesticSpirit = {
        ...theMajesticSpirit,
        layout: {
          kind: "single-faced",
          face: {
            ...theMajesticSpirit.layout.face,
            abilities: [
              {
                id: "tsvbgl6ffq-a99",
                kind: "card-resolution",
                text: "Choose an announcement before paying the fixed memory cost",
                ...(declaration === "variable" || declaration === "unbounded"
                  ? {
                      variables: [
                        {
                          kind: "chosen",
                          symbol: "X",
                          minimum: 0,
                          ...(declaration === "variable" ? { maximum: 40 } : {}),
                        },
                      ],
                    }
                  : {
                      modes: {
                        declared: "announcement",
                        choose:
                          declaration === "random-modes"
                            ? { kind: "exactly", amount: 1 }
                            : { kind: "up-to", amount: 1 },
                        random: declaration === "random-modes",
                        modes: [
                          { id: "first", text: "First", effect: { kind: "no-op" } },
                          { id: "second", text: "Second", effect: { kind: "no-op" } },
                        ],
                      },
                    }),
                effect: { kind: "no-op" },
              },
            ],
          },
        },
      };
      const base = setup("p1", false, affordable ? 9 : 0, 0, target);
      const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
      try {
        const game = resolveSearch(base, "p1");
        expect(game.player("p1").zone("memory")).toHaveLength(affordable ? 12 : 3);
        if (!affordable && declaration !== "unbounded") {
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          expect(game.player("p1").cards(target, { zone: "material-deck" })).toHaveLength(1);
          expect(shuffle).not.toHaveBeenCalled();
          return;
        }
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        expect(shuffle).not.toHaveBeenCalled();
        expect(answer(game, "p1", [game.player("p1").card(target).objectId]).ok).toBe(true);
        expect(game.state.decision?.kind).toBe("announce-effect-materialization");
        expect(shuffle).not.toHaveBeenCalled();
        if (!affordable) {
          // The activation can require an unbounded declaration. Nothing has been spent.
          const before = game.state;
          expect(answer(game, "p1", { variables: { X: 100 } }).ok).toBe(false);
          expect(game.state).toEqual(before);
          expect(shuffle).not.toHaveBeenCalled();
          return;
        }
        if (declaration === "random-modes") {
          const before = game.state;
          expect(answer(game, "p1", { modeIds: ["first"] }).ok).toBe(false);
          expect(game.state).toEqual(before);
          const preview = previewGrandArchiveEffectMaterialization(game.program, game.state, {
            playerId: game.player("p1").id,
            expectedStateVersion: before.stateVersion,
            decisionId: before.decision!.id,
            draft: {},
            confirmedMemoryAmount: 12,
          });
          expect(preview.status).toBe("ready");
          expect(preview.steps.some((step) => step.kind === "modes")).toBe(false);
          expect(shuffle).not.toHaveBeenCalled();
          expect(
            game
              .player("p1")
              .legalCommands()
              .some(
                ({ command }) =>
                  command.move === "answer-decision" &&
                  typeof command.answer === "object" &&
                  command.answer !== null &&
                  !("modeIds" in command.answer),
              ),
          ).toBe(true);
          expect(game.state).toEqual(before);
        }
        expect(
          answer(
            game,
            "p1",
            declaration === "variable" || declaration === "unbounded"
              ? { variables: { X: declaration === "unbounded" ? 100 : 37 } }
              : declaration === "optional-modes"
                ? { modeIds: ["second"] }
                : {},
          ).ok,
        ).toBe(true);
        game.resolveStackUntilChoice();
        expect(game.player("p1").cards(target, { zone: "field" })).toHaveLength(1);
        expect(
          game.state.eventHistory.filter(
            (event) =>
              event.type === "random-state-changed" &&
              event.cause?.kind === "rule" &&
              event.cause.rule === "random-mode-selection",
          ),
        ).toHaveLength(declaration === "random-modes" ? 1 : 0);
      } finally {
        shuffle.mockRestore();
      }
    });
}
