import {
  anyOf,
  base,
  baseTrait,
  beast,
  bind,
  bounce,
  choose,
  chosen,
  condition,
  damage,
  defeat,
  discard,
  draw,
  enemy,
  exhaust,
  friend,
  gain,
  gte,
  hand,
  hasCards,
  hasTarget,
  heal,
  lte,
  may,
  nonLeader,
  onPlayed,
  one,
  oneBase,
  option,
  other,
  pay,
  payCost,
  per,
  phaseStats,
  pick,
  play,
  playAction,
  ready,
  resource,
  rule,
  self,
  tap,
  thisAttack,
  triggerFor,
  unitOrBase,
  units,
  weak,
  xp,
} from "./ability-parts.mjs";
export function otherTriggers(line) {
  const text = line.replaceAll("’", "'");
  const triggered = (event, effects, fields) => triggerFor(line, [event], effects, fields);
  const played = (...effects) => onPlayed(line, ...effects);
  const ifPlayed = (condition, ...effects) =>
    triggered("played", effects, { conditions: [condition] });
  const entered = { type: "choice", id: "entered" };
  const friendlyOrBase = (trait, place) =>
    anyOf(hasTarget(other({ traits: [trait] })), baseTrait(place));
  const readyIf = (arena) =>
    ifPlayed(
      { type: "controlsMoreUnits", controller: "opponent", ...(arena && { arena }) },
      ready(self),
    );
  const tokenGiven = { type: "gaveToken" };
  const hurt = (recipient, effects, when = {}, conditions = []) => [
    {
      kind: "triggered",
      text: line,
      trigger: { event: "damaged", recipient, ...when },
      effects,
      ...(conditions.length && { conditions }),
    },
  ];
  const retaliate = (recipient, target, when, exhaustLeader) =>
    hurt(
      recipient,
      [may(...(exhaustLeader ? [tap] : []), damage(target))],
      when,
      exhaustLeader ? [{ type: "sourceStatus", exhausted: false }] : [],
    );
  const another = { ...unitOrBase(), excludeChoice: "damaged" };
  const theirBase = { type: "base", controller: "opponent" };
  const passive = (ruleName) => [{ kind: "constant", text: line, effects: [rule(ruleName)] }];
  switch (text) {
    case "If an upgrade on your base would be defeated, you may defeat this unit instead.":
      return passive("protectBaseUpgrade");
    case "If a friendly ability would deal damage, you may have that ability deal that much damage plus 1 instead.":
      return passive("increaseAbilityDamage");
    case "On Attack: You may deal 1 damage to a Creature unit.":
      return triggered("attack", [may(damage(one({ traits: ["creature"] })))]);
    case "If a friendly non-leader ground unit would deal combat damage while attacking a base, you may reveal this unit from your hand and pay 5 resourcesCunningVillainy. If you do, return the attacker to its owner's hand and put this unit into play as the attacker. She deals combat damage to that base instead.":
      return [
        {
          kind: "replacement",
          text: line,
          trigger: { event: "replacement" },
          effects: [{ type: "substituteAttacker", amount: 5, aspects: ["cunning", "villainy"] }],
        },
      ];

    case "When you deal 4 or more damage to a unit or base: You may exhaust this leader. If you do, deal 1 damage to a different unit or base.":
      return retaliate("any", another, { by: "friendly", minimum: 4 }, true);
    case "When you deal 4 or more damage to a unit or base: You may deal 1 damage to a different unit or base.":
      return retaliate("any", another, { by: "friendly", minimum: 4 }, false);
    case "When non-combat damage is dealt to a friendly unit or base: You may exhaust this leader. If you do, deal 1 damage to an enemy unit or base.":
      return retaliate("friendly", unitOrBase("opponent"), { nonCombat: true }, true);
    case "When non-combat damage is dealt to a friendly unit or base: You may deal 1 damage to an enemy unit or base.":
      return retaliate("friendly", unitOrBase("opponent"), { nonCombat: true }, false);
    case "When another friendly unit that costs 3 or less is dealt damage: You may deal 1 damage to an enemy unit.":
      return hurt("otherFriendlyUnit", [may(damage(enemy()))], { costAtMost: 3 });
    case "If this unit would be dealt damage, prevent 1 of that damage.":
      return passive("preventOneDamage");
    case "When this unit is dealt damage and survives: Deal 2 damage to each enemy base.":
      return hurt("self", [damage(theirBase, 2)], { survives: true });
    case "When this unit is dealt damage and survives: You may discard a card from your hand. If you do, ready this unit.":
      return hurt("self", [may(discard, ready(self))], { survives: true }, [hasCards()]);
    case "When this unit is dealt damage and survives: Each player draws a card.":
      return hurt("self", [draw(), { ...draw(), controller: "opponent" }], { survives: true });
    case "When an opponent draws 1 or more cards during the action phase: Deal 2 damage to their base.":
      return triggered("opponentDrawInAction", [damage(theirBase, 2)]);
    case "When this unit is dealt damage and survives: You may exhaust a unit.":
      return hurt("self", [may(exhaust(one()))], { survives: true });
    case "When you heal damage from your base: Deal that much damage to an enemy unit.":
      return triggered("baseHealed", [{ type: "damagePer", per: "healed", target: enemy() }]);
    case "When a friendly unit deals damage to an enemy base: If you have 7 or fewer cards in your hand, draw a card.":
      return hurt("opposingBase", [draw()], { by: "friendlyUnit" }, [
        { type: "cardsInHand", controller: "friendly", comparison: lte(7) },
      ]);

    case "Action [C=1, Exhaust]: If you gave a token upgrade to a unit this phase, deal 1 damage to a unit and heal 1 damage from a base.":
      return playAction(
        line,
        [payCost(1), tap],
        condition(tokenGiven, [damage(one()), heal(oneBase)]),
      );
    case "On Attack: If you gave a token upgrade to a unit this phase, you may deal 1 damage to a unit and heal 1 damage from a base.":
      return triggered("attack", [may(damage(one()), heal(oneBase))], { conditions: [tokenGiven] });
    case "When Played: You may pay any number of resources. For every 3 resources paid this way, deal damage equal to this unit's power to an enemy unit.":
      return played({
        type: "payToRepeat",
        per: 3,
        effects: [{ type: "damageFrom", amount: "power", source: self, target: enemy() }],
      });
    case "When Played: You may deal damage equal to the number of resources you control minus 3 to a ground unit.":
      return played(
        may({ type: "damagePer", per: "resourcesMinusThree", target: one({ arena: "ground" }) }),
      );
    case "When an enemy unit with a Weakness token on it is defeated: You may give a Weakness token to a unit. Use this ability only once each round.":
      return triggered("defeated", [may(weak(one()))], {
        conditions: [{ type: "enemyWithWeaknessDefeated" }],
        limit: "oncePerRound",
      });
    case "When Attack Ends: You may give a Weakness token to this unit. If you do, create a Beast token for each Weakness token on this unit.":
      return triggered("attackEnds", [may(weak(self), { ...beast, perSourceWeakness: true })], {
        conditions: [{ type: "sourceInArena" }],
      });
    case "When Played: Give an Experience token to each friendly unit for each upgrade on it. Then, heal 1 damage from your base for each friendly upgrade.":
      return played(
        { ...xp(units()), per: "targetUpgrades" },
        { ...heal(base), perFriendlyUpgrade: true },
      );
    case "When Defeated: Choose a unit. You may give an Experience token to it for each Experience token that was on this unit.":
      return triggered("defeated", [
        bind(one(), may({ ...xp(chosen), per: "defeatedExperience" })),
      ]);
    case "When Played: Deal damage to a base equal to half its remaining HP, rounded down.":
      return played({ type: "damagePer", per: "halfRemainingHp", target: oneBase });
    case "When Attack Ends: If the defending unit was defeated, you may ready 2 resources.":
      return triggered("attackEnds", [may(ready(resource), ready(resource))], {
        conditions: [{ type: "defenderDefeated" }],
      });
    case "When a friendly unit attacks a unit that costs more than it: You may exhaust this leader. If you do, draw a card.":
      return triggered("attack", [may(tap, draw())], {
        watch: units(),
        conditions: [{ type: "defendingCostsMore" }, { type: "sourceStatus", exhausted: false }],
      });
    case "When Played: If an opponent played 2 or more cards this phase, you may give 2 Weakness tokens to a unit.":
      return ifPlayed({ type: "twoOpposingPlays" }, may(weak(one(), 2)));
    case "On Attack: You may discard 2 cards named Keeper of Skara Nal from your hand. If you do, this unit gets +15/+0 and gains Overwhelm for this attack.": {
      const copies = {
        type: "card",
        zones: ["hand"],
        controller: "friendly",
        title: "Keeper of Skara Nal",
      };
      return triggered(
        "attack",
        [
          may(
            pick(copies, { type: "discard" }, { max: 2, required: true }),
            thisAttack(self, 15),
            gain("overwhelm", self, { duration: "attack" }),
          ),
        ],
        { conditions: [hasTarget(copies, gte(2))] },
      );
    }
    case "When Defeated: You may give a Weakness token to a damaged unit.":
      return triggered("defeated", [may(weak(one({ damaged: true })))]);
    case "When Played: Heal 2 damage from a friendly base and 2 damage from a friendly unit.":
      return played(heal(base, 2), heal(friend(), 2));
    case "When Played: If another friendly unit entered play this phase (including leader and token units), draw a card.":
      return ifPlayed({ type: "anotherEntered" }, draw());
    case "When Played: You may deal 1 damage to another ground unit. If you control that unit, the next unit you play this phase costs 1 less.":
      return played(
        may(
          bind(
            one({ excludeSelf: true, arena: "ground" }),
            damage(chosen),
            condition(hasTarget({ ...chosen, controller: "friendly" }), [
              { type: "nextPlayDiscount", unitsOnly: true, amount: 1 },
            ]),
          ),
        ),
      );
    case "When a non-leader ground unit enters play (including token units): You may defeat this upgrade. If you do, deal 3 damage to that unit.":
      return triggerFor(line, ["played", "created"], [may(defeat(self), damage(entered, 3))], {
        watch: units({ controller: "any", arena: "ground", ...nonLeader }),
      });
    case "When Played: If you control another Ewok unit or an Endor base, you may deal 1 damage to a base and 1 damage to an enemy unit.":
      return ifPlayed(friendlyOrBase("ewok", "endor"), may(damage(oneBase), damage(enemy())));
    case "On Attack: You may deal 3 damage to a friendly Creature unit (including this one) and ready this unit. Use this ability only once each round.":
      return triggered("attack", [may(damage(friend({ traits: ["creature"] }), 3), ready(self))], {
        limit: "oncePerRound",
      });
    case "When Played: You may deal 2 damage to a base and 2 damage to an enemy unit.":
      return played(may(damage(oneBase, 2), damage(enemy(), 2)));
    case "When Played/When Defeated: You may deal 1 damage to a unit and give a Weakness token to it.":
      return triggerFor(
        line,
        ["played", "defeated"],
        [may(bind(one(), damage(chosen), weak(chosen)))],
      );
    case "When an enemy leader deploys: Its controller may pay 2. If they don't, exhaust that leader.": {
      const tapLeader = exhaust(entered);
      return triggered(
        "deployed",
        [
          condition(
            { type: "readyResources", controller: "opponent", amount: 2 },
            [
              {
                ...choose(
                  option("pay", "Pay 2", {
                    type: "payResources",
                    controller: "opponent",
                    amount: 2,
                  }),
                  option("exhaust", "Exhaust the leader", tapLeader),
                ),
                chooseBy: "opponent",
              },
            ],
            [tapLeader],
          ),
        ],
        { watch: { type: "card", controller: "opponent", cardTypes: ["leader"] } },
      );
    }
    case "When Played: If you control a Tatooine base, you may return an upgrade that costs 3 or less to its owner's hand.":
      return ifPlayed(
        baseTrait("tatooine"),
        may({ type: "chooseUpgrade", action: "return", maxCost: 3 }),
      );
    case "When Played: If you control another Tusken unit or a Tatooine base, you may exhaust a ground unit.":
      return ifPlayed(friendlyOrBase("tusken", "tatooine"), may(exhaust(one({ arena: "ground" }))));
    case "When Played: You may give a Weakness token to a unit. If it's a unique unit, exhaust it.":
      return played(
        may(
          bind(
            one(),
            weak(chosen),
            condition(
              hasTarget({ ...chosen, unique: true, zones: ["spaceArena", "groundArena"] }),
              [exhaust(chosen)],
            ),
          ),
        ),
      );
    case "When Played: If you control 6 or more resources, you may give a Weakness token to a unit.":
      return ifPlayed(
        { type: "resources", controller: "friendly", comparison: gte(6) },
        may(weak(one())),
      );
    case "When Played: If an opponent controls an Endor, Kashyyyk, Naboo, or Tatooine base, draw a card.":
      return ifPlayed(
        hasTarget({
          type: "card",
          controller: "opponent",
          zones: ["base"],
          cardTypes: ["base"],
          traits: ["endor", "kashyyyk", "naboo", "tatooine"],
        }),
        draw(),
      );
    case "When Played: If a friendly unit was defeated this phase, you may give a unit -1/-1 for this phase.":
      return ifPlayed(
        { type: "unitsDefeatedThisPhase", controller: "friendly", comparison: gte(1) },
        may(phaseStats(-1, -1, one())),
      );
    case "When another friendly Republic unit enters play: Give an Experience token to it.":
      return triggerFor(line, ["played", "deployed", "created"], [xp(entered)], {
        watch: other({ traits: ["republic"] }),
      });
    case "When Played: If an opponent controls more space units than you, ready this unit.":
      return readyIf("space");
    case "When Played: If you control fewer units (including this unit) than an opponent, ready this unit.":
      return readyIf();
    case "When Defeated: Deal 5 damage to each enemy unit and each enemy base.":
      return triggered("defeated", [
        damage({ ...unitOrBase("opponent"), select: false, limit: undefined }, 5),
      ]);
    case "When Defeated: You may discard a card from your hand. If you do, return an event from your discard pile to your hand.":
      return triggered(
        "defeated",
        [
          may(
            discard,
            bounce({
              type: "card",
              controller: "friendly",
              zones: ["discard"],
              cardTypes: ["event"],
              select: true,
              limit: 1,
            }),
          ),
        ],
        { conditions: [hasCards()] },
      );
    case "When Played: If your base has more damage on it than an enemy base, ready this unit.":
      return ifPlayed({ type: "moreBaseDamage" }, ready(self));
  }
}
