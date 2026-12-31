import {
  asResource,
  atRegroup,
  attached,
  base,
  bind,
  bounce,
  chosen,
  condition,
  damage,
  defeat,
  discard,
  fallenUnits,
  friend,
  gte,
  hand,
  hasTarget,
  heal,
  inspect,
  lte,
  may,
  onPlayed,
  oneBase,
  pay,
  payCost,
  phaseKeyword,
  play,
  playAction,
  ready,
  recoverUnit,
  resource,
  rule,
  self,
  tap,
  triggerFor,
  units,
  weak,
} from "./ability-parts.mjs";

const handUnits = { type: "card", controller: "friendly", zones: ["hand"], cardTypes: ["unit"] };
const entered = { type: "choice", id: "entered" };
const playedUnit = { type: "choice", id: "played", zones: ["groundArena", "spaceArena"] };
const findUnits = (depth, limit, filter, playFields = {}, combinedCost) =>
  inspect("play", depth, {
    search: true,
    match: { ...handUnits, zones: ["deck"], ...filter },
    playLimit: limit,
    play: { free: true, ...playFields },
    ...(combinedCost && { combinedCost }),
  });
const fringe = play(
  { ...handUnits, traits: ["fringe", "underworld"] },
  { discount: 1, then: [weak(playedUnit)] },
);
const fromResources = play(
  { ...handUnits, zones: ["resource"], aspects: ["villainy"] },
  { ignoreAspect: "villainy", then: [may(asResource(hand()))] },
);
const creature = { traits: ["creature"] };

export function playRules(card, line) {
  const text = line.replaceAll("’", "'").replace(/\s+\([^()]*\)\.?$/, "");
  const played = (...effects) => onPlayed(line, ...effects);
  const action = (costs, ...effects) => playAction(line, costs, ...effects);
  switch (text) {
    case "Action [Exhaust]: Play a Fringe or Underworld unit from your hand. It costs 1 less. Give a Weakness token to it.":
      return action([tap], fringe);
    case "Action: Play a Fringe or Underworld unit from your hand. It costs 1 less. Give a Weakness token to it.":
      return action([], fringe);
    case "Action [Exhaust]: Play 2 units from your hand":
      return action([tap], play(handUnits), play(handUnits));
    case "Action [Exhaust]: Play a unit from your hand. It costs 1 less. Then, defeat it.":
      return action([tap], play(handUnits, { discount: 1, then: [defeat(playedUnit)] }));
    case "When Deployed: You may play a unit that was defeated this phase from your discard pile. It costs 5 less.":
      return triggerFor(line, ["deployed"], [may(recoverUnit)]);
    case "Action [Exhaust]: If a friendly Heroism unit was defeated this phase, play a Villainy unit from your resources, ignoring its Villainy aspect penalties. If you do, you may resource a card from your hand.":
      return action([tap], condition({ type: "heroDefeated" }, [fromResources]));
    case "Action: Play a Villainy unit from your resources, ignoring its Villainy aspect penalties. If you do, you may resource a card from your hand.":
      return action([], fromResources);
    case "Action [C=1, Exhaust]: Play a unit with 3 or less power from your hand (paying its cost) and give it Ambush for this phase.":
      return action(
        [payCost(1), tap],
        play({ ...handUnits, power: lte(3) }, { then: [phaseKeyword("ambush", playedUnit)] }),
      );
    case "When Played: Search the top 8 cards of your deck for up to 2 units that each cost 4 or less, play them for free, and deal 2 damage to each of them.":
      return played(findUnits(8, 2, { cost: lte(4) }, { then: [damage(playedUnit, 2)] }));
    case 'As an additional cost to play this unit, put up to 2 units that each cost 5 or less from your discard pile on the bottom of your deck. This unit gains those units\' "When Played" abilities for this phase.':
      return [
        { kind: "constant", text: line, effects: [{ type: "playCost", rule: "borrowWhenPlayed" }] },
      ];
    case "When Defeated: You may put this card from your discard pile on top of your deck. If you do, heal 2 damage from a base.":
      return triggerFor(
        line,
        ["defeated"],
        [may({ type: "reorder", target: self, destination: "topOfDeck" }, heal(oneBase, 2))],
      );
    case "Defeat a friendly Creature unit. If you do, play a Creature unit that costs up to 3 more than the defeated unit from your hand for free.":
      if (card.cardType === "event")
        return played(
          bind(
            friend(creature),
            defeat(chosen),
            play({ ...handUnits, ...creature, maxOverSelectedCost: 3 }, { free: true }),
          ),
        );
      break;
    case "When Defeated: If this unit had 5 or more power, for this phase you may play this unit from your discard pile for free and give 2 Weakness tokens to it.":
      return triggerFor(
        line,
        ["defeated"],
        [{ type: "allowFromDiscard", target: self, free: true, then: [weak(playedUnit, 2)] }],
        { conditions: [{ type: "defeatedPowerAtLeast", amount: 5 }] },
      );
    case "When Played/When Defeated: Choose a non-Vehicle unit in your discard pile not named Boga. For this phase, you may play that unit from your discard pile. It costs 1 less.":
      return triggerFor(
        line,
        ["played", "defeated"],
        [
          {
            type: "allowFromDiscard",
            target: {
              ...fallenUnits,
              withoutTraits: ["vehicle"],
              excludeTitle: "Boga",
              select: true,
              limit: 1,
            },
            discount: 1,
          },
        ],
      );
    case "When Played: You may play a unit from your discard pile. It costs 3 less and enters play ready. At the start of the next regroup phase, defeat it.":
      return played(
        may(play(fallenUnits, { discount: 3, ready: true, then: [atRegroup(defeat(playedUnit))] })),
      );
    case "When you play an event that costs 3 or less: You may play it again from your discard pile for free. Use this ability only once each phase.":
      return triggerFor(
        line,
        ["played"],
        [may(play({ ...entered, zones: ["discard"] }, { free: true }))],
        {
          watch: { type: "card", controller: "friendly", cardTypes: ["event"], cost: lte(3) },
          limit: "oncePerPhase",
        },
      );
    case "When Played: If attached unit is a Twi'lek, search the top 8 cards of your deck for any number of Twi'lek units with combined cost 5 or less and play each of them for free.":
      return played(
        condition(hasTarget(units({ controller: "any", isHost: true, traits: ["twi'lek"] })), [
          findUnits(8, 8, { traits: ["twi'lek"] }, {}, 5),
        ]),
      );
    case "Action [Exhaust]: Play a unit that costs 7 or more from your hand. It costs 2 less.":
      return action([tap], play({ ...handUnits, cost: gte(7) }, { discount: 2 }));
    case "When this unit is discarded from your hand: For this phase, you may play it from your discard pile":
      return triggerFor(line, ["discarded"], [{ type: "allowFromDiscard", target: self }]);
    case "When Played: You may play a Villainy unit that costs 4 or less from your discard pile for free. If it's not a Night or Undead unit, deal damage equal to its cost to this unit.":
      return played(
        may(
          play(
            { ...fallenUnits, cost: lte(4), aspects: ["villainy"] },
            {
              free: true,
              then: [
                condition(
                  hasTarget({ ...playedUnit, traits: ["night", "undead"] }),
                  [],
                  [{ type: "damageFrom", target: self, source: playedUnit, amount: "cost" }],
                ),
              ],
            },
          ),
        ),
      );
    case "When Played: Search the top 5 cards of your deck for a Villainy unit that costs 12 or less and play it for free.":
      return played(findUnits(5, 1, { aspects: ["villainy"], cost: lte(12) }));
    case "Action [Exhaust]: Play an event from your hand. It costs 1 resource less.":
      return action([tap], play({ ...handUnits, cardTypes: ["event"] }, { discount: 1 }));
    case "When Attack Ends: You may pay 1 resource. If you do, return a friendly unit that costs 3 or less to its owner's hand. If it's returned to your hand, you may play it for free.":
      return triggerFor(
        line,
        ["attackEnds"],
        [
          pay(
            1,
            bind(
              friend({ cost: lte(3) }),
              bounce(chosen),
              condition(hasTarget({ ...chosen, zones: ["hand"], controller: "friendly" }), [
                may(play(chosen, { free: true })),
              ]),
            ),
          ),
        ],
      );
    case "Look at the top card of your deck. You may play it. It costs 5 resources less. If your base has 5 or less remaining HP, you may play it for free instead.":
      return played(inspect("play", 1, { play: { discount: 5 }, freeIfRemainingHp: 5 }));
  }
}
