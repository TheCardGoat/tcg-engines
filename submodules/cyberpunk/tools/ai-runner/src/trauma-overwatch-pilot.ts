import {
  createTacticalStrategy,
  type DeckStrategyProfile,
  type AIStrategy,
} from "@tcg/cyberpunk-engine";
import {
  enumerateCandidateActions,
  chooseExecutableAction,
} from "../../../packages/engine/src/automation/search/shared.ts";
import { validateDeck } from "@tcg/cyberpunk-utils";
import { createStructuredCatalog, type GeneratedDeck } from "./legal-decks.ts";

const copies = {
  "corpo-security": 2,
  "dexter-deshawn-one-last-chance": 2,
  "maxtac-av": 2,
  "panam-palmer-strength-through-family": 3,
  "pepe-najarro-working-doubles": 3,
  "trauma-team-operatives": 3,
  "valentino-street-racer": 1,
  "mandibular-upgrade": 1,
  "overwatch-panam-s-gift": 3,
  "riot-shield": 3,
  sandevistan: 3,
  "zetatech-faceplate": 3,
  "don-t-fear-the-reaper": 3,
  "fool-on-the-hill": 3,
  "peace-offering": 2,
  "the-heist": 3,
};

export function createSubmittedTraumaOverwatchDeck(): GeneratedDeck {
  return createDeck(
    Object.entries(copies).flatMap(([slug, count]) => Array.from({ length: count }, () => slug)),
  );
}

export function createTraumaOverwatchDeck(): GeneratedDeck {
  // Preserve the confirmation order for deterministic replay.
  return createDeck([
    "emergency-atlus",
    "emergency-atlus",
    "dexter-deshawn-one-last-chance",
    "dexter-deshawn-one-last-chance",
    "pepe-najarro-working-doubles",
    "pepe-najarro-working-doubles",
    "pepe-najarro-working-doubles",
    "trauma-team-operatives",
    "trauma-team-operatives",
    "trauma-team-operatives",
    "valentino-street-racer",
    "mandibular-upgrade",
    "overwatch-panam-s-gift",
    "overwatch-panam-s-gift",
    "overwatch-panam-s-gift",
    "riot-shield",
    "riot-shield",
    "riot-shield",
    "zetatech-faceplate",
    "zetatech-faceplate",
    "zetatech-faceplate",
    "don-t-fear-the-reaper",
    "don-t-fear-the-reaper",
    "don-t-fear-the-reaper",
    "fool-on-the-hill",
    "fool-on-the-hill",
    "fool-on-the-hill",
    "peace-offering",
    "afterparty-at-lizzie-s",
    "afterparty-at-lizzie-s",
    "afterparty-at-lizzie-s",
    "maxtac-squadron",
    "maxtac-squadron",
    "corpo-security",
    "valentino-street-racer",
    "valentino-street-racer",
    "maxtac-squadron",
    "corporate-surveillance",
    "corporate-surveillance",
    "corporate-surveillance",
  ]);
}

function createDeck(mainDeck: string[]): GeneratedDeck {
  const legends = [
    "jackie-welles-mama-s-favorite",
    "panam-palmer-nomad-cavalry",
    "river-ward-detective-on-the-hunt",
  ];
  const catalog = createStructuredCatalog();
  const resolve = (slug: string) => {
    const card = catalog.get(slug);
    if (!card) throw new Error(`Trauma Overwatch card not found: ${slug}`);
    return card;
  };
  const errors = validateDeck(legends.map(resolve), mainDeck.map(resolve));
  if (errors.length) throw new Error(errors.map(({ message }) => message).join("\n"));
  return {
    id: "trauma-overwatch",
    title: "Trauma Overwatch",
    archetype: "gear-control",
    legends,
    mainDeck,
    coveredSlugs: [...new Set(mainDeck)].sort(),
  };
}

const profile = {
  deckId: "trauma-overwatch",
  plan: "Set up Overwatch and Sandevistan on Panam for Gear transfers. Favor River as a Faceplate carrier.",
  coreCards: ["Overwatch", "Sandevistan", "Zetatech Faceplate"],
  gearHosts: {
    Overwatch: ["Panam Palmer"],
    Sandevistan: ["Panam Palmer"],
    "Zetatech Faceplate": ["River Ward"],
  },
  gearHostTypes: {
    Overwatch: "legend",
    Sandevistan: "legend",
    "Zetatech Faceplate": "legend",
  },
} satisfies DeckStrategyProfile;

export const traumaOverwatchGearPilot = createTacticalStrategy({
  name: "trauma-overwatch",
  deckProfile: profile,
});

const curveProfile = {
  deckId: "trauma-overwatch",
  plan: "Use spare Programs to fund early Units and keep pressure on the rival's Gigs.",
  coreCards: [],
  curveSellCards: ["Afterparty at Lizzie's", "Fool on the Hill", "(Don't Fear) The Reaper"],
  curveUnits: [
    "Corpo Security",
    "Dexter DeShawn",
    "MaxTac Squadron",
    "Valentino Street Racer",
    "Pepe Najarro",
  ],
  mulligan: { cheapUnitCost: 3, minCheapUnits: 1, minSellable: 1 },
} satisfies DeckStrategyProfile;

export const traumaOverwatchPilotVariants = new Map<string, AIStrategy>([
  [traumaOverwatchGearPilot.name, traumaOverwatchGearPilot],
  [
    "trauma-overwatch-curve",
    createTacticalStrategy({
      name: "trauma-overwatch-curve",
      deckProfile: curveProfile,
    }),
  ],
  [
    "trauma-overwatch-develop",
    createTacticalStrategy({
      name: "trauma-overwatch-develop",
      deckProfile: {
        deckId: "trauma-overwatch",
        plan: "Develop Units before speculative attacks and keep a blocker against a Gig steal.",
        coreCards: [],
        pacing: "develop-first",
        blockDirectStealsAtLeast: 1,
      },
    }),
  ],
  [
    "trauma-overwatch-search",
    createTacticalStrategy({
      name: "trauma-overwatch-search",
      maxDepth: 4,
      maxNodes: 96,
      branchLimit: 16,
    }),
  ],
  [
    "trauma-overwatch-ability",
    createTacticalStrategy({
      name: "trauma-overwatch-ability",
      abilityAware: true,
    }),
  ],
]);

traumaOverwatchPilotVariants.set(
  "trauma-curve-ability",
  createTacticalStrategy({
    name: "trauma-curve-ability",
    deckProfile: curveProfile,
    abilityAware: true,
  }),
);
traumaOverwatchPilotVariants.set(
  "trauma-curve-deeper",
  createTacticalStrategy({
    name: "trauma-curve-deeper",
    deckProfile: curveProfile,
    maxDepth: 4,
    maxNodes: 96,
    branchLimit: 16,
  }),
);

const openingCurve = createTacticalStrategy({
  name: "trauma-curve-unlock",
  deckProfile: curveProfile,
});

const unlockCurve: AIStrategy = {
  ...openingCurve,
  decideAction(ctx) {
    const own = ctx.view.players[ctx.playerId];
    const hand = own?.zones.hand;
    if (
      ctx.engine &&
      own &&
      ctx.view.activePlayerId === ctx.playerId &&
      ctx.view.turnNumber <= 8 &&
      !own.soldThisTurn &&
      Array.isArray(hand)
    ) {
      const available = own.availableEddies;
      const units = hand.filter((card) => card.type === "unit");
      const cost = (card: (typeof units)[number]) => card.effectiveCost ?? card.cost ?? Infinity;
      if (
        units.some((card) => cost(card) === available + 1 && cost(card) <= 4) &&
        !units.some((card) => cost(card) <= available)
      ) {
        const sells = enumerateCandidateActions(ctx.prompt).filter(
          (action) =>
            action.move === "sellCard" &&
            hand.some(
              (card) =>
                card.instanceId === action.args?.cardId &&
                card.cardName != null &&
                curveProfile.curveSellCards.includes(card.cardName),
            ),
        );
        if (sells.length) {
          const choice = chooseExecutableAction(ctx.engine, ctx.playerId, sells);
          if (choice.kind === "command") return choice;
        }
      }
    }
    return openingCurve.decideAction(ctx);
  },
};
traumaOverwatchPilotVariants.set(openingCurve.name, unlockCurve);

function createBodyFirstPilot(
  name: string,
  fallback: AIStrategy,
  lastTurn: number,
  preferPower = false,
): AIStrategy {
  return {
    ...unlockCurve,
    name,
    decideAction(ctx) {
      const own = ctx.view.players[ctx.playerId];
      const hand = own?.zones.hand;
      const field = own?.zones.field;
      if (
        ctx.engine &&
        ctx.view.activePlayerId === ctx.playerId &&
        ctx.view.turnNumber <= lastTurn &&
        Array.isArray(hand) &&
        Array.isArray(field) &&
        !field.some((card) => card.type === "unit")
      ) {
        const units = hand
          .filter(
            (card) => card.type === "unit" && (card.effectiveCost ?? card.cost ?? Infinity) <= 4,
          )
          .sort(
            (a, b) =>
              (preferPower ? (b.effectivePower ?? 0) - (a.effectivePower ?? 0) : 0) ||
              (a.effectiveCost ?? a.cost ?? 0) - (b.effectiveCost ?? b.cost ?? 0),
          );
        const plays = enumerateCandidateActions(ctx.prompt).filter(
          (action) => action.move === "playCard",
        );
        const unitPlays = units.flatMap((card) =>
          plays.filter((play) => play.args?.cardId === card.instanceId),
        );
        if (unitPlays.length) {
          const choice = chooseExecutableAction(ctx.engine, ctx.playerId, unitPlays);
          if (choice.kind === "command") return choice;
        }
      }
      return fallback.decideAction(ctx);
    },
  };
}

export const traumaOverwatchPilot = createBodyFirstPilot(
  "trauma-curve-unit-power",
  unlockCurve,
  6,
  true,
);

for (const pilot of [
  createBodyFirstPilot("trauma-curve-body-first", unlockCurve, 6),
  createBodyFirstPilot("trauma-curve-unit-no-sale", openingCurve, 6),
  createBodyFirstPilot("trauma-curve-unit-rebuild", unlockCurve, 10),
  createBodyFirstPilot("trauma-curve-unit-short", unlockCurve, 4),
  traumaOverwatchPilot,
]) {
  traumaOverwatchPilotVariants.set(pilot.name, pilot);
}

for (const [name, deckProfile] of [
  [
    "trauma-curve-two-units",
    { ...curveProfile, mulligan: { ...curveProfile.mulligan, minCheapUnits: 2 } },
  ],
  ["trauma-curve-guard", { ...curveProfile, blockDirectStealsAtLeast: 1 }],
  [
    "trauma-curve-two-units-guard",
    {
      ...curveProfile,
      mulligan: { ...curveProfile.mulligan, minCheapUnits: 2 },
      blockDirectStealsAtLeast: 1,
    },
  ],
] as const) {
  traumaOverwatchPilotVariants.set(name, createTacticalStrategy({ name, deckProfile }));
}

for (const [name, disabledHeuristics] of [
  ["trauma-curve-open-fights", ["remove-targets"]],
  ["trauma-curve-open-steals", ["safe-steal"]],
  ["trauma-curve-open-combat", ["remove-targets", "safe-steal"]],
] as const) {
  traumaOverwatchPilotVariants.set(
    name,
    createTacticalStrategy({ name, deckProfile: curveProfile, disabledHeuristics }),
  );
}
