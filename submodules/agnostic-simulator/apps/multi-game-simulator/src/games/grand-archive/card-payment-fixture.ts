import {
  fireball,
  fastCure,
  goldenPawn,
  spiritOfFire,
  woodlandSquirrels,
  grayWolf,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveServerEngine } from "@tcg/grand-archive-server-adapter";

/** Synthetic ordinary card with an announcement beyond the bot's numeric ceiling. */
export function createCommandPaymentFixture() {
  return createPaymentFixture(true, false);
}
export function createCardPaymentFixture() {
  return createPaymentFixture(false, false);
}
export function createPreparePaymentFixture() {
  return createPaymentFixture(false, true);
}
export function createImbuePaymentFixture() {
  return createPaymentFixture(false, false, true);
}
export function createEphemeratePaymentFixture() {
  return createPaymentFixture(false, false, false, true);
}
export function createBrewPaymentFixture() {
  return createPaymentFixture(false, false, false, false, true);
}
export function createKindlePaymentFixture() {
  return createPaymentFixture(false, false, false, false, false, true);
}
export function createContributionPaymentFixture() {
  return createPaymentFixture(false, false, false, false, false, false, true);
}
export function createCounterContributionPaymentFixture() {
  return createPaymentFixture(false, false, false, false, false, false, true, true);
}
export function createPrintedMemoryCardPaymentFixture() {
  return createPaymentFixture(false, false, false, false, false, false, false, false, true);
}
function createPaymentFixture(
  commandAttack: boolean,
  prepare: boolean,
  imbue = false,
  ephemerate = false,
  brew = false,
  kindle = false,
  contribution = false,
  counterContribution = false,
  printedMemory = false,
) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected fixture face");
  const commandAbilities: typeof fireball.layout.face.abilities = commandAttack
    ? [
        {
          id: "card-payment-fixture-a2",
          kind: "static",
          staticKind: "intrinsic",
          text: "Command Chessman",
          keyword: { name: "command", subtype: "Chessman" },
        },
      ]
    : [];
  const prepareAbilities: typeof fireball.layout.face.abilities = prepare
    ? [
        {
          id: "preparePayment-a1",
          kind: "static",
          staticKind: "intrinsic",
          text: "Prepare 1",
          keyword: { name: "prepare", value: 1 },
        },
        {
          id: "preparePayment-a2",
          kind: "static",
          staticKind: "intrinsic",
          text: "Prepare 2",
          keyword: { name: "prepare", value: 2 },
        },
      ]
    : [];
  if (woodlandSquirrels.layout.kind !== "single-faced") throw new Error("Expected ingredient face");
  const ingredient: typeof woodlandSquirrels = {
    ...woodlandSquirrels,
    canonicalId: "brew-fixture-fuel",
    slug: "brew-fixture-fuel",
    layout: {
      kind: "single-faced",
      face: {
        ...woodlandSquirrels.layout.face,
        id: "brew-fixture-fuel:face:default",
        catalogId: "brew-fixture-fuel",
        name: "Brew Fuel",
        abilities: [
          {
            id: "brewFuel-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Reservable",
            keyword: { name: "reservable" },
          },
        ],
      },
    },
  };
  const card: typeof fireball = {
    ...fireball,
    canonicalId: "card-payment-fixture",
    slug: "card-payment-fixture",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "card-payment-fixture:face:default",
        catalogId: "card-payment-fixture",
        name: printedMemory
          ? "Printed memory payment fixture"
          : counterContribution
            ? "Counter contribution payment fixture"
            : contribution
              ? "Contribution payment fixture"
              : kindle
                ? "Kindle payment fixture"
                : brew
                  ? "Brew payment fixture"
                  : ephemerate
                    ? "Ephemerate payment fixture"
                    : imbue
                      ? "Imbue payment fixture"
                      : prepare
                        ? "Prepare payment fixture"
                        : commandAttack
                          ? "Command payment fixture"
                          : "Card payment fixture",
        ...(commandAttack
          ? {
              speed: "slow",
              typeLine: { ...fireball.layout.face.typeLine, types: ["ATTACK"] },
              stats: { power: 1 },
            }
          : {}),
        cost: printedMemory
          ? { kind: "memory", amount: 2 }
          : { kind: "reserve", amount: counterContribution ? 4 : 1 },
        abilities: [
          ...commandAbilities,
          ...prepareAbilities,
          ...(contribution
            ? [
                {
                  id: "contributionPayment-a1" as const,
                  kind: "static" as const,
                  staticKind: "effects" as const,
                  text: "Sacrifice an ally to pay one reserve.",
                  effects: [
                    {
                      kind: "rule-modification" as const,
                      mode: "payment-contribution" as const,
                      action: "pay-cost" as const,
                      subject: { kind: "source" as const },
                      costKind: "reserve" as const,
                      cost: counterContribution
                        ? {
                            kind: "select-and-remove-counters" as const,
                            player: "controller" as const,
                            counter: "static" as const,
                            count: { kind: "up-to" as const, amount: 4 },
                            objectFilter: { kind: "type" as const, oneOf: ["ALLY" as const] },
                          }
                        : {
                            kind: "select-and-sacrifice" as const,
                            player: "controller" as const,
                            count: { kind: "exactly" as const, amount: 1 },
                            filter: { kind: "type" as const, oneOf: ["ALLY" as const] },
                          },
                      amount: 1,
                      contributionBasis: counterContribution
                        ? ("per-paid-object" as const)
                        : ("total" as const),
                      duration: { kind: "while-source-in-functional-zone" as const },
                    },
                  ] as const,
                },
              ]
            : []),
          ...(kindle
            ? [
                {
                  id: "kindlePayment-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Kindle 2",
                  keyword: { name: "kindle" as const, value: 2 },
                },
              ]
            : []),
          ...(brew
            ? [
                {
                  id: "brewPayment-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Brew one Brew Fuel",
                  keyword: {
                    name: "brew" as const,
                    requirements: [
                      { kind: "name" as const, value: "Brew Fuel", count: 1 },
                    ] as const,
                  },
                },
              ]
            : []),
          ...(ephemerate
            ? [
                {
                  id: "ephemeratePayment-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Ephemerate 1",
                  keyword: {
                    name: "ephemerate" as const,
                    cost: { kind: "pay-reserve" as const, amount: 1 },
                  },
                },
              ]
            : []),
          ...(imbue
            ? [
                {
                  id: "imbuePayment-a1" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Water Imbue 1",
                  keyword: {
                    name: "imbue" as const,
                    value: 1,
                    elementRequirement: { element: "WATER" as const },
                  },
                },
              ]
            : []),
          {
            id: "card-payment-fixture-a1",
            kind: "card-resolution",
            text: brew
              ? "As an additional cost, pay 1 reserve. Put X counters on target opposing champion."
              : "As an additional cost, discard a card. Put X counters on target opposing champion.",
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
            additionalCost: brew
              ? { kind: "pay-reserve", amount: 1 }
              : {
                  kind: "select-and-move",
                  player: "controller",
                  from: "hand",
                  to: "graveyard",
                  count: { kind: "exactly", amount: 1 },
                },
            targets: [
              {
                id: "champion",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  player: "each-opponent",
                  filter: { kind: "type", oneOf: ["CHAMPION"] },
                },
              },
            ],
            effect: {
              kind: "add-counter",
              subject: { kind: "bound", binding: "champion" },
              counter: { named: "paid" },
              amount: { kind: "variable", symbol: "X" },
            },
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      name: "You",
      champion: spiritOfFire,
      zones: {
        hand: [
          ...(ephemerate ? [] : [card]),
          kindle ? fireball : woodlandSquirrels,
          grayWolf,
          giantTortoise,
        ],
        ...(printedMemory
          ? {
              graveyard: [fastCure, fastCure],
              memory: [woodlandSquirrels, grayWolf, giantTortoise],
            }
          : {}),
        ...(ephemerate ? { graveyard: [card] } : {}),
        ...(commandAttack ? { field: [goldenPawn, goldenPawn] } : {}),
        ...(contribution
          ? { field: counterContribution ? [woodlandSquirrels, grayWolf] : [woodlandSquirrels] }
          : {}),
        ...(brew ? { field: [ingredient, ingredient] } : {}),
      },
    },
    playerTwo: { id: "p2", name: "Opponent", champion: spiritOfFire },
  });
  const championId = game.player("p1").card(spiritOfFire).objectId;
  let state = prepare
    ? {
        ...game.state,
        objects: {
          ...game.state.objects,
          [championId]: {
            ...game.state.objects[championId]!,
            counters: { ...game.state.objects[championId]!.counters, preparation: 3 },
          },
        },
      }
    : game.state;
  if (counterContribution) {
    const squirrel = game.player("p1").card(woodlandSquirrels, { zone: "field" }).objectId;
    const wolf = game.player("p1").card(grayWolf, { zone: "field" }).objectId;
    state = {
      ...state,
      objects: {
        ...state.objects,
        [squirrel]: { ...state.objects[squirrel]!, counters: { static: 2 } },
        [wolf]: { ...state.objects[wolf]!, counters: { static: 3 } },
      },
    };
  }
  return new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(game.program, state),
  );
}
