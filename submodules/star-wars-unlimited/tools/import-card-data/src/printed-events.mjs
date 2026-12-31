import {
  allHands,
  atRegroup,
  base,
  baseTrait,
  beast,
  bind,
  bounce,
  choose,
  chooseArena,
  chosen,
  condition,
  damage,
  defeat,
  discard,
  draw,
  enemy,
  exhaust,
  friend,
  gte,
  hand,
  hasTarget,
  heal,
  lte,
  may,
  nonLeader,
  onPlayed,
  one,
  option,
  phaseKeyword,
  phaseStats,
  pick,
  ready,
  resource,
  self,
  shield,
  unitOrBase,
  units,
  weak,
  xp,
} from "./ability-parts.mjs";

// Match the complete instruction, so additional costs or restrictions cannot
// silently become a plain damage, keyword, or draw effect.
export function eventAbilities(card, line) {
  if (card.cardType !== "event") return;
  const printed = line.replaceAll("’", "'").replace(/\s+\([^()]*\)$/, "");
  const played = (...effects) => onPlayed(line, ...effects);
  const opponent = { type: "player", controller: "opponent" };
  const xpPair = (target) => ({ ...xp(target), amount: 2 });
  const toUnit = (amount, target = enemy(), fields = {}) =>
    bind(friend(), { type: "damageFrom", source: chosen, amount, target, ...fields });
  const put = (destination) => ({ type: "reorder", target: chosen, destination });
  switch (printed) {
    case "Distribute up to 3 Weakness tokens among any number of units.":
      return played(pick(units({ controller: "any" }), { type: "weakness" }, { max: 3 }));
    case "Each player discards all but 3 cards from their hand.":
      return played(pick(allHands, { type: "discard" }, { leave: 3, eachPlayer: true }));
    case "Defeat any number of friendly units. For each friendly unit defeated this way, exhaust 2 enemy units.":
      return played(pick(units(), { type: "defeat", exhaustPerUnit: 2 }));
    case "Choose up to 3 units that share the same Trait. Each of those units gets +2/+0 for this phase.":
      return played(
        pick(
          units({ controller: "any" }),
          { type: "bonus", power: 2, hp: 0 },
          { max: 3, sharedTrait: true },
        ),
      );
    case "Defeat any number of upgrades on a unit.":
      return played(bind(one(), { type: "selectUpgrades", host: chosen, mode: "defeat" }));
    case "Choose an arena. At the start of the next regroup phase, deal 3 damage to each enemy unit in that arena.":
      return played(
        chooseArena((arena) => atRegroup(damage(units({ controller: "opponent", arena }), 3))),
      );
    case "A player chooses a non-leader unit they control. You may defeat that unit. If you do, that player creates a Beast token.":
      return played(
        choose(
          option("friendly", "You", bind(friend(nonLeader), may(defeat(chosen), beast))),
          option(
            "opponent",
            "Opponent",
            bind(
              enemy({ ...nonLeader, chooseBy: "opponent" }),
              may(defeat(chosen), { ...beast, target: opponent }),
            ),
          ),
        ),
      );
    case "If a friendly non-leader unit shares a Trait with a friendly leader, heal 4 damage from a unit or base.":
      return played(
        condition(hasTarget(units({ ...nonLeader, sharesTraitWithLeader: true })), [
          heal(unitOrBase(), 4),
        ]),
      );
    case "Give a Weakness token to a unit. If you control a Naboo base, give 2 Weakness tokens to that unit instead.":
      return played(bind(one(), condition(baseTrait("naboo"), [weak(chosen, 2)], [weak(chosen)])));
    case "Defeat a non-leader unit with 4 or less power.":
      return played(defeat(one({ ...nonLeader, power: lte(4) })));
    case "A friendly unit deals damage equal to its power to an enemy unit in its arena. If the friendly unit has Overwhelm, deal the excess damage to an enemy base.":
      return played(
        toUnit("power", enemy({ sameArenaAs: "selected" }), { excessIfOverwhelm: true }),
      );
    case "For every 3 resources you control, create a Beast token.":
      return played({ ...beast, perResources: 3 });
    case "If you control a Kashyyyk base, a friendly unit deals damage equal to its power to an enemy unit.":
      return played(condition(baseTrait("kashyyyk"), [toUnit("power")]));
    case "Resource this card.":
    case "Resource this event.":
      return played({ type: "resource", target: self });
    case "A friendly unit deals damage equal to its Raid to an enemy unit.":
      return played(toUnit("raid"));
    case "Deal 1 damage to a friendly ground unit and 1 damage to an enemy ground unit.":
      return played(damage(friend({ arena: "ground" })), damage(enemy({ arena: "ground" })));
    case "Create 2 Beast tokens and ready 1 of them.":
      return played({ ...beast, amount: 2, ready: 1 });
    case "Deal 1 damage to a unit and exhaust it.":
      return played(
        bind(one(), damage(chosen), exhaust({ ...chosen, zones: ["groundArena", "spaceArena"] })),
      );
    case "Deal 3 damage to a random enemy unit.":
      return played({ ...damage(units({ controller: "opponent" }), 3), random: true });
    case "Choose a non-leader unit. Its owner puts it on the top or bottom of their deck.":
      return played(
        bind(one(nonLeader), {
          ...choose(
            option("top", "Top of the deck", put("topOfDeck")),
            option("bottom", "Bottom of the deck", put("bottomOfDeck")),
          ),
          chooseBy: "selectedOwner",
        }),
      );
    case "An opponent creates a Beast token. Give a Weakness token to it.":
      return played({ ...beast, withWeakness: true, target: opponent });
    case "Return a non-leader unit with 6 or more power to its owner's hand.":
      return played(bounce(one({ ...nonLeader, power: gte(6) })));
    case "Choose an arena. Give a Weakness token to each exhausted enemy unit in that arena.":
      return played(
        chooseArena((arena) => weak(units({ controller: "opponent", arena, exhausted: true }))),
      );
    case "You may return a non-leader unit to its owner's hand.":
      return played(may(bounce(one(nonLeader))));
    case "You may defeat a Condition upgrade.":
      return played(
        may(
          defeat({
            type: "card",
            zones: ["base", "groundArena", "spaceArena"],
            cardTypes: ["upgrade"],
            traits: ["condition"],
            select: true,
            limit: 1,
          }),
        ),
      );
    case "Defeat a non-leader unit. Deal damage to your base equal to that unit's power.":
      return played({ ...defeat(one(nonLeader)), damageOwnBaseByPower: true });
    case "Choose a unit that entered play this phase. It gets -4/-4 for this phase.":
      return played(phaseStats(-4, -4, one({ enteredThisPhase: true })));
    case "Give a friendly unit +0/+3 and Sentinel for this phase.":
      return played(bind(friend(), phaseStats(0, 3), phaseKeyword("sentinel")));
    case "Heal 3 damage from a friendly unit or base.":
      return played(heal(unitOrBase("friendly"), 3));
    case "Defeat an enemy unit with 3 or less remaining HP.":
      return played(defeat(enemy({ remainingHp: lte(3) })));
    case "Give a Shield token to a unit.":
      return played(shield(one()));
    case "Choose an enemy unit. For this phase, that unit can't deal combat damage.":
      return played({ type: "noCombatDamage", target: enemy() });
    case "Defeat a friendly unit. You may give 2 Experience tokens to a unit.":
      return played(defeat(friend()), may(xpPair(one())));
    case "Reveal the top card of your deck. If it's a unit, draw it.":
      return played({
        type: "revealTop",
        controller: "friendly",
        match: { type: "card", cardTypes: ["unit"], zones: ["deck"] },
        yes: [draw()],
      });
    case "Give an Experience token to a friendly unit.":
      return played(xp(friend()));
    case "Give a unit +4/+4 for this phase.":
      return played(phaseStats(4, 4, one()));
    case "You may deal 3 damage to a unit.":
      return played(may(damage(one(), 3)));
    case "Give a friendly unit +3/+0 and Overwhelm for this phase.":
      return played(bind(friend(), phaseStats(3), phaseKeyword("overwhelm")));
    case "Deal 4 damage to a unit.":
      return played(damage(one(), 4));
    case "Return a non-leader unit to its owner's hand.":
      return played(bounce(one(nonLeader)));
    case "Give a Shield token to a friendly unit.":
      return played(shield(friend()));
    case "Exhaust an enemy unit.":
      return played(exhaust(enemy()));
    case "Exhaust an enemy unit. A friendly unit gains Sentinel for this phase.":
      return played(exhaust(enemy()), phaseKeyword("sentinel", friend()));
    case "Give 2 Experience tokens to a unit, then deal 2 damage to it.":
      return played(bind(one(), xpPair(chosen), damage(chosen, 2)));
    case 'Deal 7 Damage to an enemy unit unless its controller says "no." If they do, draw 3 cards.':
      return played(
        bind(enemy(), {
          ...choose(
            option("damage", "Take 7 damage", damage(chosen, 7)),
            option("no", "No, your opponent draws 3", draw(3)),
          ),
          chooseBy: "opponent",
        }),
      );
    case "You may give a ground unit +2/+2 for this phase.":
      return played(may(phaseStats(2, 2, one({ arena: "ground" }))));
    case "You may give a space unit +2/+2 for this phase.":
      return played(may(phaseStats(2, 2, one({ arena: "space" }))));
  }
}
