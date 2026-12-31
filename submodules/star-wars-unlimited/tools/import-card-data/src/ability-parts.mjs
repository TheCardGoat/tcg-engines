export const self = { type: "self" };
export const attached = { type: "attachedUnit" };
export const gte = (value) => ({ operator: "gte", value });
export const lte = (value) => ({ operator: "lte", value });
export const units = (fields = {}) => ({
  type: "card",
  controller: "friendly",
  zones: ["groundArena", "spaceArena"],
  cardTypes: ["unit", "token", "leader"],
  ...fields,
});
export const other = (fields = {}) => units({ ...fields, excludeSelf: true });
export const hasTarget = (target, comparison) => ({
  type: "hasTarget",
  target,
  ...(comparison && { comparison }),
});
export const baseTrait = (trait) =>
  hasTarget({
    type: "card",
    controller: "friendly",
    zones: ["base"],
    cardTypes: ["base"],
    traits: [trait.toLowerCase()],
  });
export const anyOf = (...conditions) => ({ type: "anyOf", conditions });
export const stats = (power, hp = 0, target = self) => ({
  type: "modifyStats",
  target,
  power,
  hp,
  duration: "continuous",
});
export const per = (per, fields = {}) => ({
  type: "modifyStatsPer",
  per,
  target: self,
  power: 1,
  hp: 0,
  duration: "continuous",
  ...fields,
});
export const gain = (keyword, target = self, fields = {}) => ({
  type: "gainKeyword",
  target,
  keyword,
  duration: "continuous",
  ...fields,
});
export const rule = (rule, target = self) => ({ type: "unitRule", target, rule });
export const atk = { type: "sourceIsAttacking" };

export const one = (filter = {}) => units({ controller: "any", select: true, limit: 1, ...filter });
export const enemy = (filter = {}) => one({ controller: "opponent", ...filter });
export const friend = (filter = {}) => one({ controller: "friendly", ...filter });
export const base = { type: "base", controller: "friendly" };
export const defender = { type: "choice", id: "defender" };
export const chosen = { type: "choice", id: "selected" };
export const bind = (target, ...effects) => ({ type: "withTarget", target, effects });
export const draw = (amount = 1) => ({ type: "draw", controller: "friendly", amount });
export const weak = (target, amount = 1) => ({
  type: "createToken",
  target,
  token: "weakness",
  amount,
});
export const xp = (target) => ({ type: "distribute", target, mode: "experience", amount: 1 });
export const damage = (target, amount = 1) => ({ type: "damage", target, amount });
export const heal = (target, amount = 1) => ({ type: "heal", target, amount });
export const ready = (target) => ({ type: "ready", target });
export const hasCards = (amount = 1) => ({
  type: "cardsInHand",
  controller: "friendly",
  comparison: gte(amount),
});
export const may = (...effects) => ({ type: "optional", effects });
export const beast = { type: "createToken", token: "beast", amount: 1 };
export const oneBase = {
  type: "card",
  zones: ["base"],
  cardTypes: ["base"],
  select: true,
  limit: 1,
};
export const hand = (filter = {}) => ({
  type: "card",
  controller: "friendly",
  zones: ["hand"],
  select: true,
  limit: 1,
  ...filter,
});
export const discard = { type: "discard", target: hand(), amount: 1 };
export const defenderUnit = (filter = {}) =>
  hasTarget(units({ controller: "opponent", combat: "defending", ...filter }));
export const pay = (amount, ...effects) => ({
  type: "conditional",
  condition: { type: "readyResources", amount },
  ifTrue: [may({ type: "payResources", amount }, ...effects)],
});
export const thisAttack = (target, power) => ({ ...stats(power, 0, target), duration: "attack" });

export const attackWith = (attacker = units(), modifier, then) => ({
  type: "attack",
  mode: "choose",
  attacker,
  ...(modifier && { modifier }),
  ...(then && { then }),
});
export const resource = {
  type: "card",
  zones: ["resource"],
  controller: "friendly",
  select: true,
  limit: 1,
  exhausted: true,
};
export const payCost = (amount) => ({ type: "payResources", amount });
export const tap = { type: "exhaust", target: self };
export const onPlayed = (text, ...effects) => [
  { kind: "triggered", trigger: { event: "played" }, text, effects },
];
export const playAction = (text, costs, ...effects) => [
  { kind: "action", trigger: { event: "action" }, text, costs, effects },
];

export const nonLeader = { cardTypes: ["unit", "token"] };
export const unitOrBase = (controller = "any") =>
  one({
    zones: ["groundArena", "spaceArena", "base"],
    cardTypes: ["unit", "token", "leader", "base"],
    controller,
  });
export const phaseStats = (power, hp = 0, target = chosen) => ({
  ...stats(power, hp, target),
  duration: "phase",
});
export const phaseKeyword = (keyword, target = chosen, amount) =>
  gain(keyword, target, { duration: "phase", ...(amount && { amount }) });
export const defeat = (target) => ({ type: "defeat", target });
export const condition = (condition, ifTrue, ifFalse) => ({
  type: "conditional",
  condition,
  ifTrue,
  ...(ifFalse && { ifFalse }),
});
export const bounce = (target) => ({ type: "move", target, to: "hand" });
export const exhaust = (target) => ({ type: "exhaust", target });
export const shield = (target) => ({ type: "createToken", target, token: "shield", amount: 1 });
export const chooseArena = (effect) => ({
  type: "choose",
  choices: ["ground", "space"].map((id) => ({
    id,
    label: id === "ground" ? "Ground" : "Space",
    effects: [effect(id)],
  })),
});
export const atRegroup = (...effects) => ({
  type: "delayed",
  trigger: { event: "regroupStarts" },
  effects,
});
export const choose = (...choices) => ({ type: "choose", choices });
export const option = (id, label, ...effects) => ({ id, label, effects });

export const pick = (from, result, options = {}) => ({
  type: "selectCards",
  from,
  result,
  ...options,
});
export const allHands = { type: "card", zones: ["hand"] };
export const allResources = { type: "card", zones: ["resource"], controller: "friendly" };
export const enemyPick = (fields = {}) => enemy({ ...fields, chooseBy: "opponent" });
export const enemyHand = hand({ controller: "opponent", chooseBy: "opponent" });
export const theirDiscard = { type: "discard", target: enemyHand, amount: 1 };
export const triggerFor = (text, events, effects, fields = {}) =>
  events.map((event) => ({ kind: "triggered", trigger: { event }, text, effects, ...fields }));

export const peekHand = {
  type: "inspect",
  depth: "all",
  source: "opponentHand",
  mode: "discardReplace",
  optional: true,
};
export const topCard = { type: "card", zones: ["deck"], controller: "friendly", limit: 1 };
export const asResource = (target = topCard, fields = {}) => ({
  type: "resource",
  target,
  ...fields,
});
export const inspect = (mode, depth = 1, fields = {}) => ({
  type: "inspect",
  mode,
  depth,
  ...fields,
});

export const play = (target, fields = {}) => ({ type: "play", target, ...fields });
export const fallenUnits = {
  type: "card",
  controller: "friendly",
  cardTypes: ["unit"],
  zones: ["discard"],
};
export const recoverUnit = play({ ...fallenUnits, defeatedThisPhase: true }, { discount: 5 });
