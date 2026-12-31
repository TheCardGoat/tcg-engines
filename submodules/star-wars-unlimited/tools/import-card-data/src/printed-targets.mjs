import {
  attached,
  base,
  beast,
  bind,
  choose,
  chosen,
  condition,
  damage,
  defeat,
  defender,
  discard,
  draw,
  enemy,
  exhaust,
  friend,
  gain,
  gte,
  hand,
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
  peekHand,
  phaseKeyword,
  phaseStats,
  pick,
  playAction,
  ready,
  resource,
  self,
  shield,
  stats,
  tap,
  triggerFor,
  unitOrBase,
  units,
  xp,
} from "./ability-parts.mjs";
// Match the complete instruction before considering a generic effect.
// A prefix like "defeat a Shield token on a unit" must not defeat its host.
export function printedTargets(line) {
  const text = line
    .replaceAll("’", "'")
    .replace(/\s+\((?:If multiple units|Enemy units|It gets)[^()]*\)$/, "");
  const played = (...effects) => onPlayed(line, ...effects);
  const attack = (...effects) => triggerFor(line, ["attack"], effects);
  const both = (...effects) => triggerFor(line, ["played", "attack"], effects);
  const defeated = (...effects) => triggerFor(line, ["defeated"], effects);
  const action = (...effects) => playAction(line, [tap], ...effects);
  const destroy = (fields = {}) => may({ type: "chooseUpgrade", action: "defeat", ...fields });
  const all = units({ controller: "any" });
  const ground = { arena: "ground" };
  const pair = (n) => [damage(friend(ground), n), damage(enemy(ground), n)];
  const another = one({ excludeSelf: true });
  const imperial = { traits: ["imperial"] };
  const enemyBase = { type: "base", controller: "opponent" };
  const check = (condition, ...effects) =>
    triggerFor(line, ["played"], effects, { conditions: [condition] });
  const costLimit = { cost: lte(3) };

  const parseDraw = text.match(/^(When Played(?:\/When Defeated)?: )?Draw (a|[1-9]\d*) cards?\.$/);
  if (parseDraw) {
    const amount = parseDraw[2] === "a" ? 1 : Number(parseDraw[2]);
    return triggerFor(
      line,
      parseDraw[1]?.includes("Defeated") ? ["played", "defeated"] : ["played"],
      [draw(amount)],
    );
  }
  switch (text) {
    case "When Played: You may defeat a non-leader unit with 4 or less power.":
      return played(may(defeat(one({ ...nonLeader, power: lte(4) }))));
    case "When Played: You may defeat a non-leader unit with 1 or less remaining HP.":
      return played(may(defeat(one({ ...nonLeader, remainingHp: lte(1) }))));
    case "When Played: Give each other friendly unit +2/+2 for this phase.":
      return played(phaseStats(2, 2, other()));
    case "When Played/When Defeated: Create a Beast token.":
      return triggerFor(line, ["played", "defeated"], [beast]);
    case "When Played: An opponent creates a Beast token.":
      return played({ ...beast, target: { type: "player", controller: "opponent" } });
    case "When Played: You may ready another unit with 3 or less power.":
      return played(may(ready({ ...another, power: lte(3) })));
    case "Create a Beast token.":
      return played(beast);
    case "On Attack: This unit gains Sentinel for this phase.":
      return attack(phaseKeyword("sentinel", self));
    case "When Played: You may exhaust a unit with 3 or less power.":
      return played(may(exhaust(one({ power: lte(3) }))));
    case "Heal 3 damage from your base.":
      return played(heal(base, 3));
    case "When Played: You may defeat an upgrade on a base.":
      return played(
        may(
          defeat({ type: "card", zones: ["base"], cardTypes: ["upgrade"], select: true, limit: 1 }),
        ),
      );
    case "On Attack: If you control a Aggression unit, draw a card.":
    case "On Attack: If you control an Aggression unit, draw a card.":
      return attack(condition(hasTarget(units({ aspects: ["aggression"] })), [draw()]));
    case "When Played: You may defeat a non-leader ground unit with 3 or less remaining HP.":
      return played(may(defeat(one({ ...nonLeader, ...ground, remainingHp: lte(3) }))));
    case "When Played: Exhaust all ground units.":
      return played(exhaust({ ...all, arena: "ground" }));
    case "When Played: Give 2 Experience tokens to this unit.":
      return played({ ...xp(self), amount: 2 });
    case "On Attack: Give an Experience token to each other friendly Imperial unit.":
      return attack(xp(other(imperial)));
    case "On Attack: Give an Experience token to this unit.":
      return attack(xp(self));
    case "While you have the initiative, this unit gets +2/+0.":
      return [
        {
          kind: "constant",
          text: line,
          conditions: [{ type: "hasInitiative", controller: "friendly" }],
          effects: [stats(2)],
        },
      ];
    case "When Played: Exhaust attached unit.":
      return played(exhaust(attached));
    case "When Played: Give each enemy unit -7/-0 for this phase.":
      return played(phaseStats(-7, 0, units({ controller: "opponent" })));
    case "When Defeated: Deal 2 damage to each ground unit.":
      return defeated(damage({ ...all, arena: "ground" }, 2));
    case "When Played: Deal 3 damage to this unit.":
      return played(damage(self, 3));
    case "When Played: Heal up to 3 damage from a non-Vehicle unit.":
      return played({ ...heal(one({ withoutTraits: ["vehicle"] }), 3), upTo: true });
    case "When Played: You may ready another unit. If you do, heal damage from a base equal to that unit's cost.":
      return played(
        may(bind(another, { ...ready(chosen), then: [{ ...heal(oneBase), selectedCost: true }] })),
      );
    case "When Played: You may deal 2 damage to a unit. If you do, that unit's controller may deal 3 damage to a unit. If they do, that unit's controller may deal 4 damage to a unit.":
      return played(may({ ...damage(one(), 2), chain: [3, 4] }));
    case "When Played: Give a unit +2/+0 for this phase.":
      return played(phaseStats(2, 0, one()));
    case "When Played/On Attack: You may heal 1 damage from another unit or base.":
      return both(may(heal({ ...unitOrBase(), excludeSelf: true })));
    case "On Attack: You may deal 1 damage to an upgraded unit.":
      return attack(may(damage(one({ upgraded: true }))));
    case "When Played: Give a Shield token to a friendly Gungan unit.":
      return played(shield(friend({ traits: ["gungan"] })));
    case "When Played/On Attack: You may defeat a Shield token on a friendly Gungan unit. If you do, create a Beast token and give a Shield token to it.":
      return both(
        may({
          type: "removeShield",
          target: friend({ traits: ["gungan"], hasShield: true }),
          then: [{ ...beast, withShield: true }],
        }),
      );
    case "When Played: You may deal 3 damage to this unit. If you do, give a Shield token to it.":
      return played(may(damage(self, 3), shield(self)));
    case "When Played: Give a Shield token to each friendly ground unit without a Shield token on it.":
      return played(shield(units({ ...ground, hasShield: false })));
    case "When Played: You may defeat this unit. If you do, create a Beast token and deal 1 damage to it.":
      return played(may(defeat(self), { ...beast, withDamage: 1 }));
    case "When Played: Deal 4 damage to a friendly unit.":
      return played(damage(friend(), 4));
    case "Action [Exhaust]: Ready another unit.":
      return action(ready(another));
    case "When Played: Look at an opponent's hand. You may discard a card from it. If you do, they draw a card.":
      return played(peekHand);
    case "On Attack: You may ready a resource.":
      return attack(may(ready(resource)));
    case "When Played: Ready a friendly resource.":
      return played(ready(resource));
    case "When Played: Give a unit Grit for this phase.":
      return played(phaseKeyword("grit", one()));
    case "When Played: Give a unit Sentinel for this phase.":
      return played(phaseKeyword("sentinel", one()));
    case "When Played: You may defeat an upgrade that costs 3 or less.":
      return played(destroy({ maxCost: 3 }));
    case "When Played: You may give an Ewok unit +2/+2 for this phase. You may give a Rebel unit +2/+2 for this phase.":
      return played(...["ewok", "rebel"].map((t) => may(phaseStats(2, 2, one({ traits: [t] })))));
    case "On Attack: You may heal 3 damage from another unit.":
      return attack(may(heal(another, 3)));
    case "On Attack: You may deal 1 damage to a friendly unit. If it survives, give an Experience token to it.":
      return attack(may(bind(friend(), damage(chosen), xp({ ...chosen, zones: all.zones }))));
    case "When Defeated: Heal 2 damage from a base.":
      return defeated(heal(oneBase, 2));
    case "When Played: Deal 2 damage to a friendly ground unit and 2 damage to an enemy ground unit.":
      return played(...pair(2));
    case "On Attack: Deal 1 damage to a friendly ground unit and 1 damage to an enemy ground unit.":
      return attack(...pair(1));
    case "Each friendly unit with Sentinel gets +1/+1.":
      return [
        { kind: "constant", text: line, effects: [stats(1, 1, units({ keywords: ["sentinel"] }))] },
      ];
    case "When Played: Deal 1 damage to each other unit (including friendly units).":
      return played(damage({ ...all, excludeSelf: true }));
    case "On Attack: Heal 1 damage from a friendly unit. If you do, deal 1 damage to an enemy unit.":
      return attack({ ...heal(friend()), then: [damage(enemy())] });
    case "When Played: Give an Experience token to a unit.":
      return played(xp(one()));
    case "When Played: You may defeat a unit that costs 3 or less.":
      return played(may(defeat(one(costLimit))));
    case "On Attack: You may give a Shield token to another Resistance unit.":
      return attack(may(shield(one({ excludeSelf: true, traits: ["resistance"] }))));
    case "When Defeated: You may give a unit -1/-1 for this phase.":
      return defeated(may(phaseStats(-1, -1, one())));
    case "When Defeated: Give an Experience token to the friendly unit with the most power.":
      return defeated(xp(friend({ highestPower: true })));
    case "Action [Exhaust]: Give an Experience token to another unit. Then, if it has 6 or more power, draw a card.":
      return action(
        bind(another, xp(chosen), condition(hasTarget({ ...chosen, power: gte(6) }), [draw()])),
      );
    case "When Defeated: You may give an Experience token to a <uq> (unique) unit.":
      return defeated(may(xp(one({ unique: true }))));
    case "When Played: Give another friendly unit +2/+2 for this phase.":
      return played(phaseStats(2, 2, friend({ excludeSelf: true })));
    case "When Played: You may deal 3 damage to a ground unit.":
      return played(may(damage(one(ground), 3)));
    case "When Defeated: You may ready an Imperial unit.":
      return defeated(may(ready(one(imperial))));
    case "When Played: If you control a Vigilance unit, deal 2 damage to an enemy base and heal 2 damage from your base.":
      return check(
        hasTarget(units({ aspects: ["vigilance"] })),
        damage(enemyBase, 2),
        heal(base, 2),
      );
    case "Action [Exhaust]: Deal 4 damage to a unit.":
      return action(damage(one(), 4));
    case "When Played: Deal 4 damage to each other unit. Draw a card for each friendly unit defeated this way.":
      return played({ ...damage({ ...all, excludeSelf: true }, 4), drawPerFriendlyDefeat: true });
    case "On Attack: Give another friendly Heroism unit Raid 2 for this phase.":
      return attack(phaseKeyword("raid", friend({ excludeSelf: true, aspects: ["heroism"] }), 2));
    case "When Played: If you have the initiative, deal 2 damage to an enemy ground unit.":
      return check({ type: "hasInitiative", controller: "friendly" }, damage(enemy(ground), 2));
    case "When Played: Discard 2 cards from a deck. You may deal damage to a unit equal to the difference in those cards' costs.":
      return played(
        choose(
          ...["friendly", "opponent"].map((controller) =>
            option(controller, controller === "friendly" ? "Your deck" : "Opponent's deck", {
              type: "discardTop",
              controller,
              result: "difference",
            }),
          ),
        ),
      );
    case "When Played: Ready up to 3 units with combined cost 7 or less. They each gain Saboteur for this phase.":
      return played(pick(all, { type: "readyWithSaboteur" }, { max: 3, maxCombinedCost: 7 }));
    case "When Played: You may defeat a non-unique (non-unique) upgrade.":
      return played(destroy({ nonUnique: true }));
    case "On Attack: You may defeat an upgrade.":
      return attack(destroy());
    case "On Attack: Exhaust the defending unit.":
      return attack(exhaust({ ...defender, zones: all.zones }));
    case "Action [Exhaust]: Exhaust an enemy unit.":
      return action(exhaust(enemy()));
    case "When Defeated: Discard a card from your hand.":
      return defeated(discard);
    case "When Played/On Attack: Exhaust up to 2 units in the same arena with combined cost 4 or less.":
      return both(pick(all, { type: "exhaust" }, { max: 2, maxCombinedCost: 4, sameArena: true }));
    case "On Attack: Discard a card from your deck. If it costs 6 or more, this unit gets +4/+0 for this attack.":
      return attack({ type: "discardTop", controller: "friendly", result: "boostIfCostSix" });
    case "On Attack: You may heal 2 damage from another unit.":
      return attack(may(heal(another, 2)));
  }
}
