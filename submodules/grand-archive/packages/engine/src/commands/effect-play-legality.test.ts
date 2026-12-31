import { expect, it, vi } from "vitest";
import type { GrandArchiveTargetDeclaration } from "@tcg/grand-archive-types";
import * as random from "../game/random.ts";
import {
  previewGrandArchiveEffectMaterialization,
  previewGrandArchiveMaterialization,
} from "./materialization-preview.ts";
import {
  beseechTheWinds,
  coronalOfRejuvenation,
  covenantOfThorns,
  deepSeaFractal,
  dragonsDawn,
  dusksoulStone,
  inertSword,
  sealedBladeDoa,
  spiritOfWind,
  temperedSteel,
  theElysianAstrolabe,
  trainingSword,
  venousCore,
  vernalTalisman,
  woodlandSquirrels,
  fastCure,
  lacunarityGuide,
  lorraineWanderingWarrior,
  nippingKicker,
  revokerBell,
  clarentSwordOfPeace,
  artOfWar,
  temporalSpectrometer,
  evaporationSynchron,
  theMajesticSpirit,
  clarentReimagined,
  prismaticEdge,
} from "@tcg/grand-archive-cards";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
  type GrandArchiveTestCardDefinition,
  type GrandArchiveTestPlayerFixture,
} from "../testing/index.ts";

function passStack(game: GrandArchiveTestEngine) {
  while (game.state.stack.length && !game.state.decision) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected opportunity");
    game.player(wait.playerId).pass();
  }
}

function fixture(
  material: readonly GrandArchiveTestCardDefinition[],
  zones: GrandArchiveTestPlayerFixture["zones"] = {},
  opposing: GrandArchiveTestPlayerFixture["zones"] = {},
  {
    reservable = false,
    name,
    prepare,
  }: {
    reservable?: boolean;
    name?: string;
    prepare?: (game: GrandArchiveTestEngine) => void;
  } = {},
) {
  if (spiritOfWind.layout.kind !== "single-faced") throw new Error("Missing Spirit face");
  const champion: GrandArchiveTestCardDefinition = {
    ...spiritOfWind,
    layout: {
      kind: "single-faced",
      face: {
        ...spiritOfWind.layout.face,
        ...(name ? { lineageName: name } : {}),
        abilities: [
          {
            id: "fixture-a1",
            kind: "static",
            staticKind: "effects",
            text: "Enable all elements.",
            effects: [
              {
                kind: "continuous-player-state",
                players: "controller",
                state: { named: "enabled-element", value: "ALL" },
                value: true,
                duration: { kind: "while-source-in-functional-zone" },
              },
            ],
          },
        ],
      },
    },
  };
  const funding = reservable ? deepSeaFractal : woodlandSquirrels;
  const payment = [funding, funding, funding];
  const base = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      zones: {
        ...zones,
        "material-deck": material,
        hand: [beseechTheWinds, ...(reservable ? [] : payment), ...(zones.hand ?? [])],
        field: [...(reservable ? payment : []), ...(zones.field ?? [])],
      },
    },
    playerTwo: { champion, zones: opposing },
  });
  prepare?.(base);
  const actor = base.player("player-one");
  actor.activate(beseechTheWinds, {
    reservePayment: actor
      .cards(funding, { zone: reservable ? "field" : "hand" })
      .slice(0, 3)
      .map(({ objectId }) =>
        reservable ? { kind: "reservable", objectId } : { kind: "card", cardId: objectId },
      ),
  });
  passStack(base);
  const game = GrandArchiveTestEngine.fromState(
    base.program,
    restoreGrandArchiveMatchSnapshot(
      base.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(base.state))),
    ),
  );
  const p = game.player(actor.id);
  function answer(value: unknown) {
    const decision = game.state.decision;
    if (!decision) throw new Error("Missing decision");
    return p.tryExecute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: value,
    }).ok;
  }
  return { game, p, answer };
}

for (const card of [
  theElysianAstrolabe,
  covenantOfThorns,
  sealedBladeDoa,
  inertSword,
  venousCore,
  coronalOfRejuvenation,
  vernalTalisman,
  dragonsDawn,
  dusksoulStone,
]) {
  it(`does not trap an unfiltered materialization on ${card.slug} when Training Sword is legal`, () => {
    const { game, p, answer } = fixture(
      [card, trainingSword],
      { graveyard: [woodlandSquirrels] },
      { graveyard: [woodlandSquirrels] },
    );
    const before = game.state;
    expect(answer([p.card(card).objectId])).toBe(false);
    expect(answer([])).toBe(false);
    expect(game.state).toEqual(before);
    expect(answer([p.card(trainingSword).objectId])).toBe(true);
    expect(answer(false)).toBe(false);
    expect(answer({})).toBe(true);
    passStack(game);
    expect(p.cards(trainingSword, { zone: "field" })).toHaveLength(1);
  });
}

function modalRegalia(price: number): GrandArchiveTestCardDefinition {
  if (trainingSword.layout.kind !== "single-faced") throw new Error("Missing face");
  const target = (id: string, type: "ALLY" | "ITEM"): GrandArchiveTargetDeclaration => ({
    id,
    kind: "target",
    declared: "announcement",
    chooser: "controller",
    unique: true,
    count: { kind: "exactly", amount: 1 },
    candidates: { kind: "object", zones: ["field"], filter: { kind: "type", oneOf: [type] } },
  });
  return {
    ...trainingSword,
    canonicalId: "modal-regalia",
    slug: "modal-regalia",
    layout: {
      kind: "single-faced",
      face: {
        ...trainingSword.layout.face,
        id: "modal-regalia:face:default",
        catalogId: "modal-regalia",
        cost: { kind: "memory", amount: price },
        abilities: [
          {
            kind: "card-resolution",
            id: "modal-regalia-a1",
            text: "Choose one.",
            effect: { kind: "no-op" },
            modes: {
              declared: "announcement",
              choose: { kind: "exactly", amount: 1 },
              modes: [
                {
                  id: "item",
                  text: "An item.",
                  targets: [target("item", "ITEM")],
                  effect: { kind: "no-op" },
                },
                {
                  id: "pair",
                  text: "Two different allies.",
                  targets: [target("left", "ALLY"), target("right", "ALLY")],
                  effect: { kind: "no-op" },
                },
              ],
            },
          },
        ],
      },
    },
  };
}

for (const [allies, price, legal] of [
  [1, 3, false],
  [2, 4, false],
  [2, 3, true],
] as const) {
  it(`requires a legal mode, distinct targets and payment for ${allies} allies at price ${price}`, () => {
    const regalia = modalRegalia(price);
    const { game, p, answer } = fixture([regalia, trainingSword], {
      field: Array.from({ length: allies }, () => woodlandSquirrels),
    });
    const before = game.state;
    expect(answer([p.card(regalia).objectId])).toBe(legal);
    if (!legal) {
      expect(game.state).toEqual(before);
      expect(answer([p.card(trainingSword).objectId])).toBe(true);
      expect(answer({})).toBe(true);
    } else {
      const [left, right] = p.cards(woodlandSquirrels, { zone: "field" }).map((c) => c.objectId);
      expect(answer(false)).toBe(false);
      expect(answer({ modeIds: ["pair"], targets: { left: [left], right: [left] } })).toBe(false);
      expect(answer({ modeIds: ["pair"], targets: { left: [left], right: [right] } })).toBe(true);
    }
    passStack(game);
    expect(p.cards(legal ? regalia : trainingSword, { zone: "field" })).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(legal ? 0 : 3);
  });
}

it("does not spend a fire card twice for Floating Memory and Dragon's Dawn", () => {
  const { game, p } = fixture(
    [dragonsDawn],
    { graveyard: [temperedSteel, temperedSteel, temperedSteel] },
    {},
    { reservable: true },
  );
  expect(game.state.decision).toBeNull();
  expect(game.state.stack).toHaveLength(0);
  expect(p.zone("graveyard")).toHaveLength(4);
  expect(p.cards(dragonsDawn, { zone: "material-deck" })).toHaveLength(1);
});
it("can pay Floating Memory first and still banish three other fire cards", () => {
  const { game, p, answer } = fixture(
    [dragonsDawn],
    { graveyard: [temperedSteel, temperedSteel, temperedSteel, fastCure] },
    {},
    { reservable: true },
  );
  const fire = p.cards(temperedSteel).map((c) => c.objectId);
  const floating = p.card(fastCure).objectId;
  expect(answer([p.card(dragonsDawn).objectId])).toBe(true);
  const before = game.state;
  expect(
    p
      .legalCommands()
      .some(
        ({ command }) =>
          command.move === "answer-decision" &&
          typeof command.answer === "object" &&
          command.answer !== null &&
          "floatingMemoryCardIds" in command.answer &&
          Array.isArray(command.answer.floatingMemoryCardIds) &&
          command.answer.floatingMemoryCardIds.includes(floating),
      ),
  ).toBe(true);
  expect(answer({ floatingMemoryCardIds: [fire[0]], costSelections: [fire] })).toBe(false);
  expect(game.state).toEqual(before);
  expect(answer({ floatingMemoryCardIds: [floating], costSelections: [fire] })).toBe(true);
  expect(p.zone("banishment").map((c) => c.objectId)).toEqual([floating, ...fire]);
  passStack(game);
  expect(p.cards(dragonsDawn, { zone: "field" })).toHaveLength(1);
});

it("retains a legal Link target and requires the actual declaration", () => {
  const { game, p, answer } = fixture([covenantOfThorns], { field: [woodlandSquirrels] });
  const ally = p.card(woodlandSquirrels, { zone: "field" }).objectId;
  expect(answer([p.card(covenantOfThorns).objectId])).toBe(true);
  expect(answer(false)).toBe(false);
  expect(answer({})).toBe(false);
  expect(answer({ targets: { "intrinsic-link-target": [ally] } })).toBe(true);
  passStack(game);
  expect(game.state.objects[p.card(covenantOfThorns).objectId]!.hostId).toBe(ally);
});

it("previews Dragon's Dawn without sampling memory while choosing its three Fire cards", () => {
  const { game, p, answer } = fixture([dragonsDawn], {
    graveyard: [temperedSteel, temperedSteel, temperedSteel],
  });
  const fire = p.cards(temperedSteel).map((c) => c.objectId);
  expect(answer([p.card(dragonsDawn).objectId])).toBe(true);
  const before = game.state,
    decisionId = before.decision!.id;
  const request = { playerId: p.id, expectedStateVersion: before.stateVersion, decisionId };
  const draft = { floatingMemoryCardIds: [], costSelections: [fire] };
  const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
  try {
    const partial = previewGrandArchiveEffectMaterialization(game.program, before, {
      ...request,
      draft: { floatingMemoryCardIds: [] },
    });
    expect(partial.status).toBe("incomplete");
    expect(partial.paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      minimum: 3,
      maximum: 3,
      candidateIds: fire,
    });
    const confirm = previewGrandArchiveEffectMaterialization(game.program, before, {
      ...request,
      draft,
    });
    expect(confirm.paymentSteps.at(-1)).toMatchObject({
      kind: "memory-payment",
      amount: 1,
      status: "missing",
    });
    const ready = previewGrandArchiveEffectMaterialization(game.program, before, {
      ...request,
      draft,
      confirmedMemoryAmount: 1,
    });
    expect(shuffle).not.toHaveBeenCalled();
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    p.execute(ready.command);
    expect(shuffle).toHaveBeenCalledTimes(1);
  } finally {
    shuffle.mockRestore();
  }
  passStack(game);
  expect(p.cards(dragonsDawn, { zone: "field" })).toHaveLength(1);
  expect(p.zone("memory")).toHaveLength(2);
  expect(p.zone("banishment")).toHaveLength(4);
});

it("keeps the normal cost option and the Floating Memory payment in the completed preview", () => {
  const game = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    playerOne: {
      champion: spiritOfWind,
      zones: {
        field: [lacunarityGuide],
        graveyard: [fastCure],
        "material-deck": [lorraineWanderingWarrior],
      },
    },
    playerTwo: { champion: spiritOfWind },
  });
  const p = game.player("player-one"),
    cardId = p.card(lorraineWanderingWarrior).objectId;
  const request = { playerId: p.id, expectedStateVersion: game.state.stateVersion };
  const command = { move: "materialize" as const, cardId };
  const partial = previewGrandArchiveMaterialization(game.program, game.state, {
    ...request,
    command,
  });
  expect(partial.paymentSteps.at(-1)).toMatchObject({ kind: "cost-option", status: "missing" });
  const ready = previewGrandArchiveMaterialization(game.program, game.state, {
    ...request,
    command: {
      ...command,
      costOptionIndex: 0,
      floatingMemoryCardIds: [p.card(fastCure).objectId],
    },
  });
  expect(ready.paymentSteps).toMatchObject([
    { kind: "cost-option", status: "complete" },
    { kind: "floating-memory-payment", status: "complete" },
  ]);
  if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
  p.execute(ready.command);
  passStack(game);
  expect(
    game.state.objects[p.card(spiritOfWind, { zone: "field" }).objectId]!.activeDefinitionId,
  ).toBe(lorraineWanderingWarrior.canonicalId);
});

for (const contribution of [
  nippingKicker,
  revokerBell,
  clarentSwordOfPeace,
  artOfWar,
  temporalSpectrometer,
  evaporationSynchron,
]) {
  it(`does not let an insufficient ${contribution.slug} payment bypass a mandatory materialization`, () => {
    const { game, p, answer } = fixture([theMajesticSpirit, trainingSword], {
      field: [contribution],
    });
    const before = game.state;
    expect(answer([p.card(theMajesticSpirit).objectId])).toBe(false);
    expect(answer([])).toBe(false);
    expect(game.state).toEqual(before);
    expect(answer([p.card(trainingSword).objectId])).toBe(true);
    expect(answer(false)).toBe(false);
    expect(answer({})).toBe(true);
    passStack(game);
    expect(p.cards(trainingSword, { zone: "field" })).toHaveLength(1);
  });
}

// Clarent now costs one memory. Use the two-memory Prismatic Edge to
// keep the mixed-source and joint contribution cases at their original price.
for (const affordable of [false, true]) {
  it(`checks the combined contribution and Floating Memory price when affordable=${affordable}`, () => {
    const { game, p, answer } = fixture(
      [prismaticEdge, trainingSword],
      {
        field: [artOfWar],
        graveyard: affordable ? [fastCure] : [],
      },
      {},
      { reservable: true },
    );
    expect(answer([p.card(prismaticEdge).objectId])).toBe(affordable);
    if (!affordable) return;
    expect(answer(false)).toBe(false);
    const source = p.card(artOfWar);
    const exact = {
      paymentContributions: [{ ruleId: `static:${source.objectId}:fjne9ri261-a3:0` }],
      floatingMemoryCardIds: [p.card(fastCure).objectId],
    };
    expect(p.legalCommands().map(({ command }) => command)).toContainEqual(
      expect.objectContaining({ move: "answer-decision", answer: expect.objectContaining(exact) }),
    );
    expect(answer(exact)).toBe(true);
    passStack(game);
    expect(p.cards(prismaticEdge, { zone: "field" })).toHaveLength(1);
    expect(p.zone("banishment")).toHaveLength(2);
  });
}

it("cannot use a non-Floating contribution to pay for Sealed Blade", () => {
  const { game, p, answer } = fixture([sealedBladeDoa], {
    field: [artOfWar],
    graveyard: [fastCure, fastCure, fastCure],
  });
  expect(answer([p.card(sealedBladeDoa).objectId])).toBe(true);
  const before = game.state,
    ids = p.cards(fastCure).map((c) => c.objectId);
  expect(
    answer({
      floatingMemoryCardIds: ids.slice(0, 2),
      paymentContributions: [{ ruleId: `static:${p.card(artOfWar).objectId}:fjne9ri261-a3:0` }],
    }),
  ).toBe(false);
  expect(game.state).toEqual(before);
  expect(answer({ floatingMemoryCardIds: ids })).toBe(true);
  passStack(game);
  expect(p.cards(sealedBladeDoa, { zone: "field" })).toHaveLength(1);
  expect(p.cards(artOfWar, { zone: "field" })).toHaveLength(1);
});

for (const kind of ["pay-reserve", "pay-memory"] as const) {
  it(`enforces Sealed Blade's restriction on the additional ${kind} cost`, () => {
    if (sealedBladeDoa.layout.kind !== "single-faced") throw new Error("Missing Sealed Blade face");
    const printed = sealedBladeDoa.layout.face;
    const blade: GrandArchiveTestCardDefinition = {
      ...sealedBladeDoa,
      layout: {
        kind: "single-faced",
        face: {
          ...printed,
          abilities: [
            ...printed.abilities,
            {
              kind: "static",
              staticKind: "effects",
              id: "added-price-a1",
              text: "Additional cost",
              effects: [
                {
                  kind: "rule-modification",
                  mode: "add-cost",
                  action: "materialize",
                  subject: { kind: "source" },
                  cost: { kind, amount: 1 },
                  duration: { kind: "while-source-in-functional-zone" },
                },
              ],
            },
          ],
        },
      },
    };
    const { game, p, answer } = fixture([blade, trainingSword], {
      hand: [woodlandSquirrels],
      graveyard: [fastCure, fastCure, fastCure, fastCure],
      field: [artOfWar],
    });
    const before = game.state;
    expect(answer([p.card(blade).objectId])).toBe(kind === "pay-memory");
    if (kind === "pay-reserve") {
      expect(game.state).toEqual(before);
      expect(answer([p.card(trainingSword).objectId])).toBe(true);
      expect(answer({})).toBe(true);
      return;
    }
    const ids = p.cards(fastCure).map((c) => c.objectId);
    const partial = previewGrandArchiveEffectMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      decisionId: game.state.decision!.id,
      draft: { floatingMemoryCardIds: ids.slice(0, 3) },
    });
    expect(partial.status).toBe("incomplete");
    expect(partial.paymentSteps).toMatchObject([
      { kind: "floating-memory-payment", minimum: 4, maximum: 4, status: "missing" },
    ]);
    expect(answer({ floatingMemoryCardIds: ids.slice(0, 3) })).toBe(false);
    expect(answer({ floatingMemoryCardIds: ids })).toBe(true);
    passStack(game);
    expect(p.cards(blade, { zone: "field" })).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(3);
    expect(p.zone("banishment")).toHaveLength(4);
  });
}

it("finds a joint sacrifice and counter payment without committing either during discovery", () => {
  const { game, p, answer } = fixture(
    [prismaticEdge, trainingSword],
    { field: [temporalSpectrometer, revokerBell, evaporationSynchron] },
    { graveyard: [nippingKicker] },
    {
      reservable: true,
      prepare(base) {
        const actor = base.player("player-one");
        actor.activateAbility(temporalSpectrometer, "h23qu7d6so-a2");
        passStack(base);
        actor.activateAbility(revokerBell, "YGNgrHBAh2-a2", {
          targets: { "target-card": [base.player("player-two").card(nippingKicker).objectId] },
        });
        passStack(base);
      },
    },
  );
  const time = p.card(temporalSpectrometer),
    synchron = p.card(evaporationSynchron);
  expect(answer([p.card(prismaticEdge).objectId])).toBe(true);
  const before = game.state;
  const payment = p
    .legalCommands()
    .find(
      ({ command }) =>
        command.move === "answer-decision" &&
        command.answer &&
        typeof command.answer === "object" &&
        "paymentContributions" in command.answer &&
        Array.isArray(command.answer.paymentContributions) &&
        command.answer.paymentContributions.length === 2,
    );
  expect(game.state).toEqual(before);
  expect(before.objects[time.objectId]!.counters["named:time"]).toBe(1);
  expect(before.objects[synchron.objectId]!.counters["named:refinement"]).toBe(1);
  if (!payment) throw new Error("Missing combined contribution");
  p.execute(payment.command);
  passStack(game);
  expect(p.cards(prismaticEdge, { zone: "field" })).toHaveLength(1);
  expect(game.state.objects[time.objectId]!.zone).toBe("banishment");
  expect(game.state.objects[synchron.objectId]!.counters["named:refinement"] ?? 0).toBe(0);
});

for (const hasNamedSword of [false, true]) {
  it(`uses only the named Sword for the December Clarent payment, hasNamedSword=${hasNamedSword}`, () => {
    const { game, p, answer } = fixture(
      [clarentReimagined, trainingSword, ...(hasNamedSword ? [clarentSwordOfPeace] : [])],
      {},
      {},
      { reservable: true, name: "Lorraine" },
    );
    expect(answer([p.card(clarentReimagined).objectId])).toBe(hasNamedSword);
    if (!hasNamedSword) return;
    const payment = p.legalCommands().find(({ command }) => command.move === "answer-decision");
    if (!payment) throw new Error("Missing material-deck contribution");
    p.execute(payment.command);
    passStack(game);
    expect(p.cards(clarentReimagined, { zone: "field" })).toHaveLength(1);
    expect(p.cards(clarentSwordOfPeace, { zone: "banishment" })).toHaveLength(1);
    expect(p.cards(trainingSword, { zone: "material-deck" })).toHaveLength(1);
    expect(p.zone("banishment")).toHaveLength(1);
  });
}
