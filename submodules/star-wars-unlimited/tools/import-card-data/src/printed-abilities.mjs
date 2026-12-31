import { printedTargets } from "./printed-targets.mjs";
import {
  allHands,
  allResources,
  anyOf,
  atk,
  attached,
  attackWith,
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
  defender,
  defenderUnit,
  discard,
  draw,
  enemy,
  enemyPick,
  exhaust,
  friend,
  gain,
  gte,
  hand,
  hasCards,
  hasTarget,
  heal,
  inspect,
  lte,
  may,
  onPlayed,
  one,
  oneBase,
  option,
  other,
  pay,
  payCost,
  peekHand,
  per,
  phaseKeyword,
  phaseStats,
  pick,
  play,
  playAction,
  ready,
  recoverUnit,
  resource,
  rule,
  self,
  shield,
  stats,
  tap,
  theirDiscard,
  thisAttack,
  triggerFor,
  unitOrBase,
  units,
  weak,
  xp,
} from "./ability-parts.mjs";
import { otherTriggers } from "./printed-triggers.mjs";
import { playRules } from "./printed-plays.mjs";
import { deckRules } from "./printed-deck.mjs";
import { eventAbilities } from "./printed-events.mjs";
// Constrain each rule to a whole clause. A match for one effect inside an
// action or trigger must never turn that effect into a permanent modifier.
function grant(phrase, target = self) {
  const match = phrase.match(
    /^(Ambush|Grit|Hidden|Overwhelm|Saboteur|Sentinel|Shielded|(Raid|Restore) (\d+))$/i,
  );
  if (!match) return;
  return gain(
    (match[2] ?? match[1]).toLowerCase(),
    target,
    match[3] ? { amount: Number(match[3]) } : {},
  );
}
function bonuses(phrase) {
  const effects = phrase.split(" and ").map((part) => grant(part));
  return effects.every(Boolean) ? effects : undefined;
}
function qualification(text) {
  const base = text.match(/^you control (?:a|an) (\w+) base$/);
  if (base) return baseTrait(base[1]);
  const either = text.match(/^you control another (\w+) unit or (?:a|an) (\w+) base$/);
  if (either)
    return anyOf(hasTarget(other({ traits: [either[1].toLowerCase()] })), baseTrait(either[2]));
  const trait = text.match(/^you control another (\w+) unit$/);
  if (trait) return hasTarget(other({ traits: [trait[1].toLowerCase()] }));
  const range = text.match(/^you control another unit that costs (\d+) or (less|more)$/);
  if (range)
    return hasTarget(other({ cost: range[2] === "more" ? gte(+range[1]) : lte(+range[1]) }));
  const count = text.match(
    /^you control (\d+) or more (units|resources)(?: \(including this one\))?$/,
  );
  if (count)
    return count[2] === "units"
      ? hasTarget(units(), gte(+count[1]))
      : { type: "resources", controller: "friendly", comparison: gte(+count[1]) };
  const damage = text.match(/^a base has (\d+) or more damage on it$/);
  if (damage) return { type: "baseDamage", controller: "any", comparison: gte(+damage[1]) };
  if (text === "you control more units than an opponent")
    return { type: "controlsMoreUnits", controller: "friendly" };
  if (text === "an opponent controls a Unique unit")
    return hasTarget(units({ controller: "opponent", unique: true }));
  if (text === "each resource you control is exhausted") return { type: "allResourcesExhausted" };
  if (text === "this unit is damaged") return { type: "sourceIsDamaged" };
  if (text === "this unit is undamaged") return { type: "sourceStatus", damaged: false };
  if (text === "this unit is upgraded") return { type: "sourceIsUpgraded" };
  if (text === "this unit is ready") return { type: "sourceStatus", exhausted: false };
  if (
    text ===
    "there are 3 or more Command aspect icons among friendly units (including this one) and upgrades"
  )
    return { type: "aspectIcons", aspect: "command", comparison: gte(3) };
}
function auraTarget(phrase) {
  const group = phrase.match(
    /^(?:each )?(other )?(friendly|enemy) (?:(heroism|heroic|first order|republic|ewok|space|ground) )?units?(?: (with no abilities|that cost 3 or more))?$/,
  );
  if (!group) return;
  const [, exclude, control, tag, suffix] = group;
  const target = units({ controller: control === "enemy" ? "opponent" : "friendly" });
  if (exclude) target.excludeSelf = true;
  if (tag === "heroism" || tag === "heroic") target.aspects = ["heroism"];
  else if (tag === "space" || tag === "ground") target.arena = tag;
  else if (tag) target.traits = [tag];
  if (suffix === "with no abilities") target.noAbilities = true;
  if (suffix === "that cost 3 or more") target.cost = gte(3);
  return target;
}
function continuous(line, fortified) {
  const result = (effects, ...conditions) => [
    { kind: "constant", text: line, ...(conditions.length && { conditions }), effects },
  ];
  // Remove a trailing reminder, preserving qualifiers embedded in the text.
  const clause = line
    .replace(/[“”]/g, '"')
    .replaceAll("’", "'")
    .replace(/\s+\([^()]*\)("?|\.?)$/, "$1")
    .replace(/\.$/, "");
  const isGrant = clause.match(/^Attached base gains: "(.+)\."$/);
  const body = fortified && isGrant ? isGrant[1] : clause;
  const aura = body.match(
    /^(.+?) (?:gets? ([+-]\d+)\/([+-]\d+)(?: and gains? (.+))?|gains? (.+))$/,
  );
  if (aura) {
    const target = aura[1] === "Attached unit" ? attached : auraTarget(aura[1].toLowerCase());
    if (target) {
      const effects = [];
      if (aura[2]) effects.push(stats(+aura[2], +aura[3], target));
      if (aura[4] || aura[5]) {
        const keyword = grant(aura[4] ?? aura[5], target);
        if (!keyword) return;
        effects.push(keyword);
      }
      return result(effects);
    }
  }
  const qualified = body.match(
    /^While (.+?), (?:this unit|it|he|she) (?:gains (.+)|gets ([+-]\d+)\/([+-]\d+))$/,
  );
  if (qualified) {
    const condition = qualification(qualified[1]);
    const effects = qualified[2] ? bonuses(qualified[2]) : [stats(+qualified[3], +qualified[4])];
    if (effects && condition) return result(effects, condition);
  }
  const count = body.match(
    /^This unit (gets \+1\/\+0|gains Raid 1) for each other friendly (?:(\w+) )?unit$/,
  );
  if (count) {
    const selector = other(count[2] ? { traits: [count[2].toLowerCase()] } : {});
    return result([
      count[1].startsWith("gets")
        ? per("targetCount", { count: selector })
        : gain("raid", self, { per: "targetCount", count: selector }),
    ]);
  }
  const defend = body.match(/^This unit gets \+(\d+)\/\+0 while defending$/);
  if (defend) return result([stats(+defend[1])], { type: "sourceIsDefending" });
  switch (body) {
    case "This unit gains Raid 1 for each exhausted resource you control":
      return result([gain("raid", self, { per: "exhaustedResources" })]);
    case "For each upgrade on your base, this unit gets +1/+0 and gains Restore 1":
      return result([per("baseUpgrades"), gain("restore", self, { per: "baseUpgrades" })]);
    case "This unit gets +1/+0 for every 2 resources you control":
      return result([per("friendlyResources", { divisor: 2 })]);
    case "While attached unit is exhausted, it gains Sentinel":
      return result([gain("sentinel", { ...attached, exhausted: true })]);
    case "This unit gains each friendly leader's Traits except Force, even while she's not in play":
      return result([rule("leaderTraits")]);
    case "While a friendly Tusken unit is defending, it gets +1/+0 for each Raid it has":
      return result([per("raid", { target: units({ combat: "defending", traits: ["tusken"] }) })]);
    case "While this unit is attacking, the defending unit gets -3/-0":
      return result([stats(-3, 0, units({ controller: "opponent", combat: "defending" }))], atk);
    case "Enemy ground units get -1/-0 while attacking":
      return result([
        stats(-1, 0, units({ controller: "opponent", arena: "ground", combat: "attacking" })),
      ]);
    case "While attacking a unit that costs 3 or less, this unit gets +2/+0 and gains Overwhelm":
      return result(
        [stats(2), gain("overwhelm")],
        atk,
        hasTarget(units({ combat: "defending", controller: "opponent", cost: lte(3) })),
      );
    case "While attacking or defending, this unit deals combat damage after the other attacking or defending unit":
      return result([rule("combatDamageLast")]);
    case "While it's the first round of the game, this unit enters play ready":
      return result([rule("entersReady")], { type: "firstRound" });
    case "While you control a Tatooine base, friendly units enter play ready":
      return result([rule("entersReady", units())], baseTrait("tatooine"));
    case "Attached unit can't ready":
      return result([rule("cannotReady", attached)]);
    case "Friendly units can attack bases while using Ambush":
      return result([rule("ambushBases", units())]);
  }
}
function inCombat(line) {
  const triggered = (event, effects, ...conditions) => ({
    kind: "triggered",
    trigger: { event },
    text: line,
    effects,
    ...(conditions.length && { conditions }),
  });
  const when = (event, effects, ...conditions) => [triggered(event, effects, ...conditions)];
  const attack = (effects, ...conditions) => when("attack", effects, ...conditions);
  const deployed = (...effects) => when("deployed", effects);
  const end = (...effects) => when("attackEnds", effects);
  const mark = (target, bonus) => ({ type: "markDefender", target, bonus });
  const clause = line.replaceAll("’", "'").replace(/\s+\([^()]*\)$/, "");
  switch (clause) {
    case "When Deployed: Create a Beast token.":
      return deployed(beast);
    case "When Deployed: Resource the top card of your deck.":
      return deployed({
        type: "resource",
        target: { type: "card", controller: "friendly", zones: ["deck"], limit: 1 },
      });
    case "When Deployed: You may return a unit from your discard pile to your hand.":
      return deployed(
        may({
          type: "move",
          target: friend({ zones: ["discard"], cardTypes: ["unit"] }),
          to: "hand",
        }),
      );
    case "On Attack: You may give a Weakness token to a unit.":
      return attack([may(weak(one()))]);
    case "On Attack: You may give an Experience token to a damaged unit.":
      return attack([may(xp(one({ damaged: true })))]);
    case "On Attack: You may deal 1 damage to a unit.":
      return attack([may(damage(one()))]);
    case "On Attack: You may deal 2 damage to a unit with a token upgrade on it.":
      return attack([may(damage(one({ tokenUpgrade: true }), 2))]);
    case "On Attack: You may pay 1. If you do, create a Beast token.":
      return attack([pay(1, beast)]);
    case "On Attack: You may ready a friendly Creature unit and deal 1 damage to it.":
      return attack([may(bind(friend({ traits: ["creature"] }), ready(chosen), damage(chosen)))]);
    case "On Attack: If you control a unit that costs 3 or less, draw a card.":
      return attack([draw()], hasTarget(units({ cost: lte(3) })));
    case "On Attack: If your base is upgraded, draw a card.":
      return attack([draw()], { type: "baseUpgraded" });
    case "On Attack: You may choose an enemy unit. Prevent all combat damage that would be dealt to and dealt by that unit for this phase.":
      return attack([may({ type: "preventCombat", target: enemy() })]);
    case "On Attack: You may defeat another friendly unit. If you do, draw a card and heal 2 damage from your base.":
      return attack([
        may(
          bind(
            friend({ excludeSelf: true }),
            { type: "defeat", target: chosen },
            draw(),
            heal(base, 2),
          ),
        ),
      ]);
    case "On Attack: You may discard a card from your hand. If you do, this unit gets +2/+0 for this attack.":
      return attack([may(discard, thisAttack(self, 2))], hasCards());
    case "On Attack: If this is the first time this unit has attacked this phase, ready him.":
      return attack([ready(self)], { type: "firstAttack" });
    case "On Attack: You may double another friendly unit's power for this phase.":
      return attack([may({ type: "doublePower", target: friend({ excludeSelf: true }) })]);
    case "On Attack: If the defending unit is exhausted, it gets -4/-0 for this attack.":
      return attack([thisAttack(defender, -4)], defenderUnit({ exhausted: true }));
    case "On Attack: The defender gets -2/-0 for this attack.":
      return attack([thisAttack(defender, -2)], defenderUnit());
    case "On Attack: If the defending unit isn't a Droid or Vehicle, you may pay 2. If you do, give 2 Weakness tokens to it.":
      return attack(
        [pay(2, weak(defender, 2))],
        defenderUnit({ withoutTraits: ["droid", "vehicle"] }),
      );
    case "When Attack Ends: You may attack with another unit.":
      return end(may({ type: "attack", mode: "choose", attacker: other({ exhausted: false }) }));
    case "When Played/On Attack: You may give another First Order unit +2/+2 for this phase.":
      return ["played", "attack"].map((event) =>
        triggered(event, [
          may({
            ...stats(2, 2, friend({ traits: ["first order"], excludeSelf: true })),
            duration: "phase",
          }),
        ]),
      );
    case "When Played/On Attack/When Defeated: You may give an Experience token to another friendly unit. It gains Sentinel for this phase.":
      return ["played", "attack", "defeated"].map((event) =>
        triggered(event, [
          may(
            bind(friend({ excludeSelf: true }), xp(chosen), {
              ...gain("sentinel", chosen),
              duration: "phase",
            }),
          ),
        ]),
      );
    case "Action [Exhaust]: Choose an enemy unit. For this phase, while that unit is defending, the attacker gets +4/+0.":
      return [
        {
          kind: "action",
          trigger: { event: "action" },
          costs: [{ type: "exhaust", target: self }],
          text: line,
          effects: [mark(enemy(), 4)],
        },
      ];
  }
}
function activation(line) {
  const activation = line.replaceAll("’", "'").match(/^Action \[([^\]]+)\]: (.+)$/);
  if (!activation) return;
  const costs = [];
  for (const text of activation[1].split(", ")) {
    if (text === "Exhaust") costs.push({ type: "exhaust", target: self });
    else if (/^C=\d+$/.test(text))
      costs.push({ type: "payResources", amount: Number(text.slice(2)) });
    else if (text === "discard a card from your hand") costs.push(discard);
    else if (text === "defeat a friendly unit") costs.push({ type: "defeat", target: friend() });
    else if (text === "defeat this upgrade") costs.push({ type: "defeat", target: self });
    else return;
  }
  const result = (...effects) => [
    { kind: "action", trigger: { event: "action" }, costs, text: line, effects },
  ];
  switch (activation[2]) {
    case "Give a Weakness token to a unit without a Weakness token on it.":
      return result(weak(one({ hasWeakness: false })));
    case "Give an Experience token to a unit.":
      return result(xp(one()));
    case "Give an Experience token to a damaged unit.":
      return result(xp(one({ damaged: true })));
    case "Deal 1 damage to a unit.":
      return result(damage(one()));
    case "Create a Beast token.":
      return result(beast);
    case "Draw a card and heal 2 damage from your base.":
      return result(draw(), heal(base, 2));
    case "Ready a friendly Creature unit and deal 1 damage to it.":
      return result(bind(friend({ traits: ["creature"] }), ready(chosen), damage(chosen)));
    case "Heal 1 damage from a damaged enemy unit and give a Weakness token to it,":
    case "Heal 1 damage from a damaged enemy unit and give a Weakness token to it.":
      return result(bind(enemy({ damaged: true }), heal(chosen), weak(chosen)));
  }
}

function phaseRules(line) {
  const text = line.replace(/[“”]/g, '"').replaceAll("’", "'");
  const trigger = (event, effects, watch, conditions) => [
    {
      kind: "triggered",
      trigger: { event },
      text: line,
      effects,
      ...(watch && { watch }),
      ...(conditions && { conditions }),
    },
  ];
  const deck = { type: "card", zones: ["deck"] };
  const fort = text.match(/^Attached base gains: "(.+)"$/);
  const clause = fort?.[1] ?? text;
  const entered = { type: "choice", id: "entered" };
  const watchUnit = {
    type: "card",
    controller: "friendly",
    cardTypes: ["unit", "token", "leader"],
  };
  switch (clause) {
    case "When Played: You may defeat a unit that attacked your base this phase. If it's a leader unit, defeat this unit.":
      return trigger("played", [
        may(
          bind(
            one({ attackedFriendlyBase: true }),
            { type: "defeat", target: chosen },
            {
              type: "conditional",
              condition: hasTarget({ ...chosen, cardTypes: ["leader"] }),
              ifTrue: [{ type: "defeat", target: self }],
            },
          ),
        ),
      ]);
    case "When the regroup phase starts: You may defeat a base with 10 or less remaining HP.":
      return trigger("regroupStarts", [
        may({ type: "defeat", target: { ...oneBase, remainingHp: lte(10) } }),
      ]);
    case "When the regroup phase starts: Draw a card and deal 2 damage to this base.":
      return trigger("regroupStarts", [draw(), damage(base, 2)]);
    case "When a friendly unit is defeated: Heal 1 damage from this base.":
      return trigger("defeated", [heal(base)], watchUnit);
    case "When the action phase starts: You may discard a card from your hand. If you do, create a Beast token.":
      return trigger("actionStarts", [may(discard, beast)], null, [hasCards()]);
    case "When the regroup phase starts: Reveal the top card of your deck. if it's Aggression, deal 1 damage to an enemy unit.":
      return trigger("regroupStarts", [
        {
          type: "revealTop",
          controller: "friendly",
          match: { ...deck, aspects: ["aggression"] },
          yes: [damage(enemy())],
        },
      ]);
    case "When the action phase starts: Reveal the top card of your deck and an opponent's deck. For each card that costs 3 or more revealed this way, this unit gets -2/-2 for this phase.":
      return trigger("actionStarts", [
        {
          type: "revealTop",
          controller: "any",
          match: { ...deck, cost: gte(3) },
          yes: [{ ...stats(-2, -2), duration: "phase" }],
        },
      ]);
    case "When you take the initiative: You may deal 3 damage to your base. If you do, create a Beast token.":
      return trigger("initiativeTaken", [may(damage(base, 3), beast)]);
    case "When you resource a card (including during the regroup phase): Give an Experience token to this unit.":
      return trigger("resourced", [xp(self)]);
    case "When you play another unit that costs 3 or less: Heal 1 damage from your base.":
      return trigger("played", [heal(base)], units({ excludeSelf: true, cost: lte(3) }));
    case "When you play another Resistance card: This unit gets +1/+0 for this phase.":
      return trigger("played", [{ ...stats(1), duration: "phase" }], {
        type: "card",
        controller: "friendly",
        traits: ["resistance"],
        excludeSelf: true,
      });
    case "When you play another Rebel card: Deal 1 damage to a base.":
      return trigger("played", [damage(oneBase)], {
        type: "card",
        controller: "friendly",
        traits: ["rebel"],
        excludeSelf: true,
      });
    case "When you play a Fortification upgrade: Exhaust an enemy unit.":
      return trigger("played", [{ type: "exhaust", target: enemy() }], {
        type: "card",
        controller: "friendly",
        traits: ["fortification"],
        cardTypes: ["upgrade"],
      });
    case "When you play a unit with 3 or less power: You may defeat this upgrade. If you do, ready that unit.":
      return trigger(
        "played",
        [may({ type: "defeat", target: self }, ready(entered))],
        units({ power: lte(3) }),
      );
    case "When Played: If you control Grand Moff Tarkin, give an enemy unit -3/-0 for this phase.":
      return trigger("played", [{ ...stats(-3, 0, enemy()), duration: "phase" }], null, [
        hasTarget({
          type: "card",
          zones: ["leader", "groundArena", "spaceArena"],
          controller: "friendly",
          title: "Grand Moff Tarkin",
        }),
      ]);
    case "When a friendly unit with Ambush enters play: Give it Raid 1 and Saboteur for this phase.":
      return ["played", "deployed"].flatMap((event) =>
        trigger(
          event,
          [
            { ...gain("raid", entered), amount: 1, duration: "phase" },
            { ...gain("saboteur", entered), duration: "phase" },
          ],
          units({ keywords: ["ambush"] }),
        ),
      );
    case "You may look at the top card of your deck at any time.":
      return [{ kind: "constant", text: line, effects: [rule("lookAtTop", base)] }];
    case "Action [discard a card from your hand]: Deal 2 damage to a unit. Use this ability only once each phase.":
      return [
        {
          kind: "action",
          trigger: { event: "action" },
          costs: [discard],
          text: line,
          limit: "oncePerPhase",
          effects: [damage(one(), 2)],
        },
      ];
    case "Action [defeat this upgrade]: Choose a non-Vehicle unit. It doesn't ready during the next regroup phase.":
      return [
        {
          kind: "action",
          trigger: { event: "action" },
          costs: [{ type: "defeat", target: self }],
          text: line,
          effects: [{ type: "skipNextReady", target: one({ withoutTraits: ["vehicle"] }) }],
        },
      ];
    case "On Attack: Reveal the top card of your deck. If it costs 6 or more, draw it. Otherwise, discard it.":
      return trigger("attack", [
        {
          type: "revealTop",
          controller: "friendly",
          match: { ...deck, cost: gte(6) },
          yes: [draw()],
          no: [{ type: "discard", target: { type: "choice", id: "revealed" } }],
        },
      ]);
  }
}

function costRules(line) {
  const price = (rule, fields = {}, ...conditions) => [
    {
      kind: "constant",
      text: line,
      effects: [{ type: "playCost", rule, ...fields }],
      ...(conditions.length && { conditions }),
    },
  ];
  const self = (amount, condition) => price("self", { amount }, condition);
  switch (line) {
    case "Ignore the aspect penalties on upgrades with Fortify you play.":
      return price("baseFortify");
    case "While playing this unit, you may defeat any number of ready resources you control. For each resource defeated this way, this unit costs 3 less to play.":
      return price("defeatResources", { amount: 3 });
    case "While playing this unit, you may choose any number of friendly units. Deal 1 damage to each of them. For each unit chosen this way, this unit costs 1 less.":
      return price("damageUnits", { amount: 1 });
    case "While you control a Kashyyyk base, the first, second, and third units you play each round cost 1 less, 2 less, and 3 less, respectively.":
      return price("unitNumber", {}, baseTrait("kashyyyk"));
    case "This card costs 1 less to play for each friendly Rebel unit and leader.":
      return price("perTrait", { trait: "rebel", amount: 1 });
    case "While you have the initiative, this unit costs 1 less to play.":
      return self(1, { type: "hasInitiative", controller: "friendly" });
    case "While you control a Tatooine base, this event costs 1 less to play.":
      return self(1, baseTrait("tatooine"));
    case "If you control an upgraded base, this unit costs 2 less to play.":
      return self(2, { type: "baseUpgraded" });
    case "If a friendly unit was defeated this phase, this unit costs 2 less to play.":
      return self(2, {
        type: "unitsDefeatedThisPhase",
        controller: "friendly",
        comparison: gte(1),
      });
    case "While this unit is exhausted, cards your opponents play cost 3 resources more.":
      return price("opponent", { amount: 3 }, { type: "sourceStatus", exhausted: true });
    case "While this unit is in your discard pile, ignore the aspect penalties on cards you play named Darth Vader.":
      return price("namedFromDiscard", { title: "Darth Vader" });
    case "When Played/When Defeated: The next card you play this phase costs 9 resources less.":
      return ["played", "defeated"].map((event) => ({
        kind: "triggered",
        text: line,
        trigger: { event },
        effects: [{ type: "nextPlayDiscount", amount: 9 }],
      }));
    case "On Attack: You may pay 1 resource and discard a card from your hand. If you do, the next card you play this phase costs 3 resources less.":
      return [
        {
          kind: "triggered",
          text: line,
          trigger: { event: "attack" },
          conditions: [hasCards()],
          effects: [pay(1, discard, { type: "nextPlayDiscount", amount: 3 })],
        },
      ];
  }
}

function upgradeRules(line) {
  const host = (fields) => units({ controller: "any", isHost: true, ...fields });
  const played = (effects, filter) => [
    {
      kind: "triggered",
      trigger: { event: "played" },
      text: line,
      effects,
      ...(filter && { conditions: [hasTarget(host(filter))] }),
    },
  ];
  const attach = (events, effects) =>
    events.map((event) => ({
      kind: "triggered",
      trigger: { event },
      text: line,
      grantedToHost: true,
      effects,
    }));
  const top = { type: "card", zones: ["deck"], controller: "friendly", limit: 1 };
  const text = line
    .replace(/[“”]/g, '"')
    .replaceAll("’", "'")
    .replace(/\s+\([^()]*\)$/, "");
  switch (text) {
    case "Action [defeat this upgrade]: Put a non-Vehicle unit from your discard pile on top of your deck.":
      return [
        {
          kind: "action",
          trigger: { event: "action" },
          costs: [{ type: "defeat", target: self }],
          text: line,
          effects: [
            {
              type: "reorder",
              target: friend({
                zones: ["discard"],
                cardTypes: ["unit"],
                withoutTraits: ["vehicle"],
              }),
              destination: "topOfDeck",
            },
          ],
        },
      ];
    case "When Played: If attached unit is a Creature or a Force unit, create a Beast token.":
      return played([beast], { traits: ["creature", "force"] });
    case "If attached base would be dealt 5 or more damage, prevent that damage. If you do, defeat this upgrade and draw a card.":
      return [
        {
          kind: "replacement",
          text: line,
          trigger: { event: "replacement" },
          effects: [{ type: "preventDamage", target: base, minimum: 5, then: [draw()] }],
        },
      ];
    case "When Played: If attached unit is Chewbacca, resource the top card of your deck.":
      return played([{ type: "resource", target: top }], { title: "Chewbacca" });
    case "When Played: Reveal the top card of your deck. If it shares a Trait with a friendly unit, draw it.":
      return played([
        {
          type: "revealTop",
          match: { ...top, sharesTraitWithAlly: true },
          controller: "friendly",
          yes: [draw()],
        },
      ]);
    case "If attached unit is a Creature, it gains Grit.":
      return [
        { kind: "constant", text: line, effects: [gain("grit", host({ traits: ["creature"] }))] },
      ];
    case "When Played: If attached unit is a Villainy unit, you may deal 2 damage to a unit.":
      return played([may(damage(one(), 2))], { aspects: ["villainy"] });
    case "When Played: If attached unit is a Heroism unit, give a Shield token to it.":
      return played([{ type: "createToken", target: attached, token: "shield" }], {
        aspects: ["heroism"],
      });
    case 'Attached unit gains: "On Attack/When Defeated: Give an Experience token to another friendly unit."':
      return attach(["attack", "defeated"], [xp(friend({ excludeSelf: true }))]);
    case 'Attached unit gains: "On Attack: Discard a card from your hand."':
      return attach(["attack"], [discard]);
    case "When Played: You may return an upgrade that costs 3 or less to its owner's hand.":
      return played([may({ type: "chooseUpgrade", action: "return", maxCost: 3 })]);
  }
}

const evenExhausted = { ignoreExhausted: true, unitsOnly: true };
const swapKeywords = {
  type: "choose",
  choices: [
    {
      id: "raid",
      label: "Replace Raid with Restore",
      effects: [attackWith(units(), { replace: "raid" })],
    },
    {
      id: "restore",
      label: "Replace Restore with Raid",
      effects: [attackWith(units(), { replace: "restore" })],
    },
  ],
};
function customAttacks(card, line) {
  const text = line.replaceAll("’", "'").replace(/\s+\([^()]*\)$/, "");
  const played = (...effects) => onPlayed(line, ...effects);
  const action = (costs, ...effects) => playAction(line, costs, ...effects);
  const boost = (power, fields = {}) => attackWith(units(fields), { power });
  switch (text) {
    case "Action [Exhaust]: Attack with a unit. For this attack, replace any Raid it has or gains with Restore, or vice versa.":
      return action([tap], swapKeywords);
    case "Action: Attack with a unit. For this attack, replace any Raid it has or gains with Restore, or vice versa.":
      return action([], swapKeywords);
    case "Action [C=1, Exhaust]: Attack with a Heroic unit. It gains Grit for this attack.":
      return action(
        [payCost(1), tap],
        attackWith(units({ aspects: ["heroism"] }), { keyword: "grit" }),
      );
    case "Action [C=2, Exhaust]: Attack with a unit, even if it's exhausted. It can't attack bases for this attack.":
      return action([payCost(2), tap], attackWith(units(), evenExhausted));
    case "Action: Attack with a unit, even if it's exhausted. It can't attack bases for this attack. Use this ability only once each round.":
      return [{ ...action([], attackWith(units(), evenExhausted))[0], limit: "oncePerRound" }];
    case "Action [C=1, Exhaust]: Attack with a unit. It gains Restore 2 for this attack.":
      return action([payCost(1), tap], attackWith(units(), { keyword: "restore", amount: 2 }));
    case "Action [Exhaust]: Attack with a unit. After completing this attack, if the attacker survived, you may ready a resource.":
      return action(
        [tap],
        attackWith(units(), undefined, [
          {
            type: "conditional",
            condition: hasTarget({
              type: "choice",
              id: "usedAttacker",
              zones: ["groundArena", "spaceArena"],
            }),
            ifTrue: [may(ready(resource))],
          },
        ]),
      );
    case "Action [1 resource, discard a card from your hand]: Attack with a unit. It gets +2/+0 for this attack.":
      return action([payCost(1), discard], boost(2));
    case "When Played: You may attack with another unit, even if it's exhausted. For this attack, it gains Overwhelm and can't attack bases.":
      return played(may(attackWith(other(), { ...evenExhausted, keyword: "overwhelm" })));
    case "When Played: You may attack with a unit.":
      return played(may(attackWith()));
    case "When you play a unit (including this one): You may attack with a unit. It gets +2/+0 for this attack.":
      return [{ ...played(may(boost(2)))[0], watch: units() }];
  }
  if (card.cardType !== "event") return;
  switch (text) {
    case "Move a space unit to the ground unit (it's now a ground unit). If you do, you may attack with a ground unit. It gets +2/+0 for this attack.":
      return played(
        bind(
          one({ arena: "space" }),
          { type: "move", target: chosen, to: "groundArena" },
          may(boost(2, { arena: "ground" })),
        ),
      );
    case "Attack with a friendly unit. Then attack with it again, even if it's exhausted. It can't attack bases for the second attack.":
      return played(
        attackWith(units(), undefined, [
          attackWith({ type: "choice", id: "usedAttacker" }, evenExhausted),
        ]),
      );
    case "Deal 1 damage to an enemy unit.":
      return played(damage(enemy()));
    case "If you control an Endor base, you may attack with a unit. It gets +2/+0 for this attack.":
      return [{ ...played(may(boost(2)))[0], conditions: [baseTrait("endor")] }];
    case "Attack with a Creature unit. It gets +4/+0 for this attack.":
      return played(boost(4, { traits: ["creature"] }));
    case "Attack with a unit. If it shares a Trait with another friendly unit, it gets +2/+0 for this attack.":
      return played(attackWith(units(), { powerWithSharedTrait: 2 }));
    case "Attack with a unit, even if it's exhausted. That unit can't attack bases for this attack.":
      return played(attackWith(units(), evenExhausted));
    case "Attack with a space unit. If you do, attack with a ground unit, and that ground unit gets +2/+0 for this attack.":
      return played(
        attackWith(units({ arena: "space" }), undefined, [boost(2, { arena: "ground" })]),
      );
    case "Attack with a damaged unit. It gets +2/+0 for this attack.":
      return played(boost(2, { damaged: true }));
    case "You may attack with a unit. it gets +3/+0 for this attack.":
      return played(may(boost(3)));
    case "Attack with a unit. It gets +1/+0 for this attack and deals its combat damage before the defender.":
      return played(attackWith(units(), { power: 1, strikeFirst: true }));
    case "Attack with a unit. It gets +2/+0 and gains Saboteur for this attack.":
      return played(attackWith(units(), { power: 2, keyword: "saboteur" }));
  }
}

export function printedModes(text) {
  // Standalone keywords are already emitted by the keyword parser.
  if (text.startsWith("Overwhelm\nOn Attack/When Defeated:"))
    text = text.slice("Overwhelm\n".length);
  const normalized = text.replaceAll("’", "'").replace(/\s+/g, " ").trim();
  switch (normalized) {
    case "When you play an upgrade on this unit: Choose one that hasn't been chosen this phase: Give an Experience token to him. Heal 3 damage from your base. Draw a card.":
      return triggerFor(
        text,
        ["played"],
        [
          {
            ...choose(
              option("experience", "Give an Experience token", xp(self)),
              option("heal", "Heal 3 from your base", heal(base, 3)),
              option("draw", "Draw a card", draw()),
            ),
            onceEachPerPhase: true,
          },
        ],
        { conditions: [{ type: "playedOnSelf" }] },
      );
    case "On Attack/When Defeated: If you control an Endor base, each opponent chooses one: You deal 3 damage to a unit or base they control. They discard a card from their hand and defeat a resource they control.":
      return triggerFor(
        text,
        ["attack", "defeated"],
        [
          {
            ...choose(
              option("damage", "Opponent deals 3 damage", damage(unitOrBase("opponent"), 3)),
              option(
                "discard",
                "Discard a card and defeat a resource",
                theirDiscard,
                defeat({
                  ...allResources,
                  controller: "opponent",
                  select: true,
                  limit: 1,
                  chooseBy: "opponent",
                }),
              ),
            ),
            chooseBy: "opponent",
          },
        ],
        { conditions: [baseTrait("endor")] },
      );
    case "When Played: Choose one: Attack with a unit. It gets +2/+0 for this attack. Look at an opponent's hand. You may discard a card from it. If you do, they draw a card.":
      return onPlayed(
        text,
        choose(
          option("attack", "Attack with +2 power", attackWith(units(), { power: 2 })),
          option("hand", "Look at the opponent's hand", peekHand),
        ),
      );
    case "On Attack: Choose one: Ready a resource. Deal 1 damage to a ground unit. Look at the top card of your deck. You may discard it.":
      return triggerFor(
        text,
        ["attack"],
        [
          choose(
            option("resource", "Ready a resource", ready(resource)),
            option("damage", "Deal 1 damage", damage(one({ arena: "ground" }))),
            option("look", "Look at your top card", inspect("discard", 1, { optional: true })),
          ),
        ],
      );
    case "When Played: You may choose one: Play a unit that was defeated this phase from your discard pile. It costs 5 resources less. Choose a unit that entered play this phase. It gets -5/-5 for this phase.":
      return onPlayed(
        text,
        may(
          choose(
            option("recover", "Play a defeated unit", recoverUnit),
            option("weaken", "Give -5/-5", phaseStats(-5, -5, one({ enteredThisPhase: true }))),
          ),
        ),
      );
    case "When Played: Choose one: Give a unit Sentinel for this phase. A unit loses Sentinel for this phase.":
      return onPlayed(
        text,
        choose(
          option("gain", "Gain Sentinel", phaseKeyword("sentinel", one())),
          option("lose", "Lose Sentinel", {
            type: "loseKeyword",
            keyword: "sentinel",
            target: one(),
            duration: "phase",
          }),
        ),
      );
    case "When Played: Choose two. You may choose the same option more than once: Give a Shield token to a unit. Attack with a unit, even if it's exhausted. It can't attack bases for this attack.": {
      const choose = {
        type: "choose",
        choices: [
          {
            id: "shield",
            label: "Give a Shield",
            effects: [{ type: "createToken", token: "shield", target: one(), amount: 1 }],
          },
          { id: "attack", label: "Attack a unit", effects: [attackWith(units(), evenExhausted)] },
        ],
      };
      return onPlayed(text, choose, choose);
    }
  }
}

function selectionRules(line) {
  const text = line.replaceAll("’", "'");
  const played = (...effects) => onPlayed(line, ...effects);
  switch (text) {
    case "When Played/On Attack: You may choose a token upgrade attached to another unit. Give another one of those tokens to that unit.":
      return triggerFor(
        line,
        ["played", "attack"],
        [
          may(
            bind(one({ excludeSelf: true, tokenUpgrade: true }), {
              type: "selectUpgrades",
              mode: "copyToken",
              host: chosen,
            }),
          ),
        ],
      );
    case "When Played: If you control a Naboo base, you may defeat any number of ground units with combined power equal to or less than this unit's power. Deal damage to this unit equal to the combined power of the defeated units.":
      return played(
        condition(baseTrait("naboo"), [
          pick(
            units({ controller: "any", arena: "ground" }),
            { type: "defeat", damageSourceByPower: true },
            { powerLimitedBySource: true },
          ),
        ]),
      );
    case "When Played: Each friendly unit (including this one) deals 1 damage to a different enemy unit.":
      return played(
        pick(
          units({ controller: "opponent" }),
          { type: "damage", amount: 1 },
          { max: { per: units() }, required: true },
        ),
      );
    case "When Played: If you control a unit that costs 1 or less, each opponent discards a card from their hand.":
      return played(condition(hasTarget(units({ cost: lte(1) })), [theirDiscard]));
    case "When Played: An opponent chooses a unit they control. Give a Weakness token to it.":
      return played(weak(enemyPick()));
    case "When Played/On Attack: An opponent chooses a unit or base they control. You may deal 2 damage to it.":
      return triggerFor(
        line,
        ["played", "attack"],
        [bind({ ...unitOrBase("opponent"), chooseBy: "opponent" }, may(damage(chosen, 2)))],
      );
    case "When Played: Each player chooses a unit they control. Deal 3 damage to each chosen unit.":
      return played(
        pick(
          units({ controller: "any" }),
          { type: "damage", amount: 3 },
          { max: 1, eachPlayer: true, required: true },
        ),
      );
    case "On Attack: Each player with 4 or more cards in their hand discards a card from their hand.":
      return triggerFor(
        line,
        ["attack"],
        ["friendly", "opponent"].map((controller) =>
          condition(hasTarget({ ...allHands, controller }, gte(4)), [
            controller === "friendly" ? discard : theirDiscard,
          ]),
        ),
      );
    case "When Played: Return 3 friendly resources to their owners' hands. Then, you may resource up to 3 cards from your hand.":
      return played(
        pick(allResources, { type: "bounce" }, { max: 3, required: true }),
        pick({ ...allHands, controller: "friendly" }, { type: "resource" }, { max: 3 }),
      );
  }
}

function boardRules(line) {
  const text = line
    .replaceAll("’", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replace(/\s+\([^()]*\)$/, "");
  const always = (...effects) => [{ kind: "constant", text: line, effects }];
  const played = (...effects) => onPlayed(line, ...effects);
  switch (text) {
    case "When Played: You may exhaust a unit.":
      return played(may(exhaust(one())));
    case "Draw 2 more cards in your starting hand.":
      return always({ type: "drawAdjustment", amount: 2, moment: "opening" });
    case "Draw 1 more card during the regroup phase.":
      return always({ type: "drawAdjustment", amount: 1, moment: "regroup" });
    case "Each opponent can't ready more than 1 ground unit and 1 space unit during the regroup phase.":
      return always(rule("limitReady", units({ controller: "opponent" })));
    case "Each other friendly Separatist unit gains Restore 1.":
      return always(gain("restore", other({ traits: ["separatist"] }), { amount: 1 }));
    case "Each other friendly Rebel unit gains Raid 2 and Saboteur.":
      return always(
        gain("raid", other({ traits: ["rebel"] }), { amount: 2 }),
        gain("saboteur", other({ traits: ["rebel"] })),
      );
    case 'Each unit (including friendly units) loses all "When Defeated" abilities.':
      return always(rule("loseWhenDefeated", units({ controller: "any" })));
    case "On Attack: Name a Trait. Enemy cards, including those not in play, lose that Trait for this phase.":
      return triggerFor(line, ["attack"], [{ type: "suppressTrait" }]);
    case "When Played: This unit doesn't ready during the next regroup phase.":
      return played({ type: "skipNextReady", target: self });
    case "Bases can't be healed.":
      return always({
        type: "loseHealing",
        target: { type: "base", controller: "any" },
        duration: "continuous",
      });
    case "When Played: Deal 4 damage to a base.":
      return played(damage(oneBase, 4));
    case "This unit enters play ready.":
      return always(rule("entersReady"));
  }
}

export function printedAbilities(card, line) {
  return (
    printedTargets(line) ??
    otherTriggers(line) ??
    boardRules(line) ??
    upgradeRules(line) ??
    customAttacks(card, line) ??
    playRules(card, line) ??
    deckRules(card, line) ??
    eventAbilities(card, line) ??
    costRules(line) ??
    phaseRules(line) ??
    selectionRules(line) ??
    activation(line) ??
    inCombat(line) ??
    continuous(line, card.keywords?.includes("fortify"))
  );
}
