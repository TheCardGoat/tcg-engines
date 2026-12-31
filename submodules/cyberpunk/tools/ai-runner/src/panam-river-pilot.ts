import {
  createTacticalStrategy,
  type DeckStrategyProfile,
  type AIStrategy,
} from "@tcg/cyberpunk-engine";

export const panamRiverPilotId = "panam-river-tactical";

const panam = "Panam Palmer";
const river = "River Ward";
const overwatch = "Overwatch";
const sandevistan = "Sandevistan";
const faceplate = "Zetatech Faceplate";

const panamGear = {
  gearHosts: {
    [overwatch]: [panam],
    [sandevistan]: [panam],
    "Mandibular Upgrade": [panam],
  },
  gearHostTypes: {
    [overwatch]: "legend",
    [sandevistan]: "legend",
    "Mandibular Upgrade": "legend",
  },
} satisfies Partial<DeckStrategyProfile>;

const riverGear = {
  gearHosts: { [faceplate]: [river] },
  gearHostTypes: { [faceplate]: "legend" },
} satisfies Partial<DeckStrategyProfile>;

const mulligan = {
  cheapUnitCost: 4,
  minCheapUnits: 1,
  minSellable: 1,
};

const tactical = createTacticalStrategy({
  name: panamRiverPilotId,
  deckProfile: {
    deckId: panamRiverPilotId,
    plan: "Set up Overwatch and Sandevistan on Panam. Equip Faceplate to River. Keep enough early Units to contest Gigs.",
    coreCards: [overwatch, sandevistan, faceplate],
    gearHosts: { ...panamGear.gearHosts, ...riverGear.gearHosts },
    gearHostTypes: { ...panamGear.gearHostTypes, ...riverGear.gearHostTypes },
    mulligan,
  },
  abilityAware: true,
});

function withRiverFaceplate(strategy: typeof tactical): typeof tactical {
  return {
    ...strategy,
    decideChoice: {
      ...strategy.decideChoice,
      chooseTarget(choice, ctx) {
        const { source, targetPurpose, cards } = choice.payload;
        if (source?.displayName === "River Ward: Detective on the Hunt") {
          const zones = ctx.view.players[ctx.playerId]?.zones;
          const legends = zones?.legendArea;
          const hand = zones?.hand;
          const riverCard = Array.isArray(legends)
            ? legends.find(
                (card) => card.instanceId === source.cardId && card.attachedGearIds.length === 0,
              )
            : undefined;
          if (
            riverCard &&
            Array.isArray(hand) &&
            hand.some((card) => card.cardName === faceplate)
          ) {
            const target =
              targetPurpose === "gearToPlay"
                ? cards?.find((card) => card.cardName === faceplate)
                : targetPurpose === "attachHost"
                  ? cards?.find((card) => card.instanceId === riverCard.instanceId)
                  : undefined;
            if (target && choice.payload.eligibleIds?.includes(target.instanceId)) {
              return {
                kind: "command",
                move: "resolveEffectTarget",
                args: { targetIds: [target.instanceId] },
              };
            }
          }
        }
        return strategy.decideChoice!.chooseTarget!(choice, ctx);
      },
    },
  };
}

export const panamRiverTactical = withRiverFaceplate(tactical);

function withProfile(name: string, changes: Partial<DeckStrategyProfile>) {
  return createTacticalStrategy({
    name,
    deckProfile: { deckId: name, plan: name, coreCards: [], ...changes },
  });
}

export const panamRiverPilots: ReadonlyMap<string, AIStrategy> = new Map([
  [panamRiverPilotId, panamRiverTactical],
  ["panam-gear-placement", withProfile("panam-gear-placement", panamGear)],
  ["river-faceplate-play", withRiverFaceplate(withProfile("river-faceplate-play", riverGear))],
  ["panam-river-mulligan", withProfile("panam-river-mulligan", { mulligan })],
  [
    "panam-river-ability-scoring",
    createTacticalStrategy({ name: "panam-river-ability-scoring", abilityAware: true }),
  ],
]);
