import type { SwuEffect, SwuChoice, SwuTarget } from "@tcg/star-wars-unlimited-types";
import {
  getDefinition,
  effectiveTraits,
  effectivePower,
  opponentOf,
  activeTitle,
  moveCardToZone,
} from "./state.ts";
import { resolveTarget, type ResolutionContext } from "./targets.ts";
import type { RuntimeCard } from "./types.ts";

type Select = Extract<SwuEffect, { type: "selectCards" | "selectUpgrades" }>;

// Store selections in the next choice instead of mutating the board. All
// legality checks use the same snapshot, including repeated token recipients.
function ask(
  effect: Select,
  context: ResolutionContext,
  options: SwuChoice[],
  prompt: string,
  optional: boolean,
) {
  const { state, playerId, sourceId } = context;
  const chooser =
    effect.type === "selectCards" && effect.chooseBy === "opponent"
      ? opponentOf(playerId)
      : playerId;
  if (optional)
    options.push({ id: "done", label: "Done", effects: [{ ...effect, confirmed: true }] });
  state.pendingChoices.push({
    id: "choice-" + state.nextChoiceNumber++,
    playerId: chooser,
    resolveFor: playerId,
    sourceId,
    prompt,
    choices: context.choices,
    options,
  });
}

export function selectCards(
  effect: Extract<SwuEffect, { type: "selectCards" }>,
  context: ResolutionContext,
): SwuEffect[] {
  const { state, sourceId } = context;
  const chooser = effect.firstPicks ? opponentOf(context.playerId) : context.playerId;
  const pool = resolveTarget(effect.from, context).filter(
    (c) => !effect.eachPlayer || c.controller === chooser,
  );
  const { result, chosen = [] } = effect;
  const repeat = result.type === "weakness";
  const max =
    effect.leave !== undefined
      ? Math.max(0, pool.length - effect.leave)
      : typeof effect.max === "number"
        ? effect.max
        : effect.max
          ? resolveTarget(effect.max.per, context).length
          : pool.length;
  const required = effect.required || effect.leave !== undefined;
  const picked =
    required && max >= pool.length && !effect.sharedTrait && !effect.powerLimitedBySource && !repeat
      ? pool.map((c) => c.instanceId)
      : chosen;
  const selected = picked.map((id) => state.cards[id]);
  const power = effect.powerLimitedBySource
    ? selected.reduce((sum, c) => sum + effectivePower(state, c), 0)
    : 0;
  const totalCost = selected.reduce(
    (sum, c) => sum + (getDefinition(state, c.instanceId).cost ?? 0),
    0,
  );
  if (!effect.confirmed && picked.length < max) {
    const limit = effect.powerLimitedBySource
      ? effectivePower(state, state.cards[sourceId])
      : Infinity;
    const eligible = pool.filter((c) => {
      if (effect.sameArena && selected.length && selected[0].zone !== c.zone) return false;
      if (
        effect.maxCombinedCost !== undefined &&
        totalCost + (getDefinition(state, c.instanceId).cost ?? 0) > effect.maxCombinedCost
      )
        return false;
      if (!repeat && picked.includes(c.instanceId)) return false;
      if (effect.powerLimitedBySource && power + effectivePower(state, c) > limit) return false;
      return (
        !effect.sharedTrait ||
        effectiveTraits(state, c).some((trait) =>
          selected.every((other) => effectiveTraits(state, other).includes(trait)),
        )
      );
    });
    if (eligible.length) {
      ask(
        effect,
        context,
        eligible.map((card) => ({
          id: card.instanceId,
          label: activeTitle(state, card),
          effects: [{ ...effect, chosen: [...picked, card.instanceId] }],
        })),
        "Choose cards",
        !required,
      );
      return [];
    }
  }

  if (effect.eachPlayer && !effect.firstPicks)
    return [{ ...effect, firstPicks: picked, chosen: [], confirmed: false, chooseBy: "opponent" }];
  const ids = [...(effect.firstPicks ?? []), ...picked];
  if (!ids.length) return [];
  const target: SwuTarget = { type: "card", instanceIds: ids };
  switch (result.type) {
    case "bottom":
      return ids.map((id) => ({
        type: "reorder",
        target: { type: "card", instanceId: id },
        destination: "bottomOfDeck",
      }));
    case "weakness":
      return [{ type: "giveWeakness", recipients: ids }];
    case "bonus":
      return [
        { type: "modifyStats", target, duration: "phase", power: result.power, hp: result.hp },
      ];
    case "defeat": {
      const effects: SwuEffect[] = [{ type: "defeat", target }];
      if (result.damageSourceByPower && !ids.includes(sourceId))
        effects.push({ type: "damage", target: { type: "self" }, amount: power });
      if (result.exhaustPerUnit)
        effects.push({
          type: "selectCards",
          required: true,
          max: result.exhaustPerUnit * ids.length,
          from: {
            type: "card",
            controller: "opponent",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
          },
          result: { type: "exhaust" },
        });
      return effects;
    }
    case "discard":
      return [{ type: "discard", target, amount: ids.length }];
    case "resource":
      return [{ type: "resource", target }];
    case "readyWithSaboteur":
      return [
        { type: "ready", target },
        { type: "gainKeyword", target, keyword: "saboteur", duration: "phase" },
      ];
    case "ready":
      return [{ type: "ready", target }];
    case "exhaust":
      return [{ type: "exhaust", target }];
    case "bounce":
      return [{ type: "move", target, to: "hand" }];
    case "damage":
      return [{ type: "damage", target, amount: result.amount }];
  }
}

type Upgrade = {
  id: string;
  label: string;
  token?: "shield" | "experience" | "advantage" | "weakness";
};
function upgrades(context: ResolutionContext, card: RuntimeCard) {
  const { state } = context;
  const pool: Upgrade[] = [];
  for (let i = 0; i < card.shield; i++)
    pool.push({ id: "shield-" + i, label: "Shield", token: "shield" });
  for (let i = 0; i < card.experience; i++)
    pool.push({ id: "experience-" + i, label: "Experience", token: "experience" });
  for (const id of card.upgrades) {
    const definition = getDefinition(state, id);
    const token = definition.canonicalId;
    pool.push({
      id,
      label: definition.title,
      ...(token === "weakness" || token === "advantage" ? { token } : {}),
    });
  }
  return pool;
}

export function selectUpgrades(
  effect: Extract<SwuEffect, { type: "selectUpgrades" }>,
  context: ResolutionContext,
): SwuEffect[] {
  const { state } = context;
  const host = resolveTarget(effect.host, context)[0];
  if (!host) return [];
  const copy = effect.mode === "copyToken";
  const pool = upgrades(context, host).filter((u) => !copy || u.token);
  const ids = effect.chosen ?? [];
  const available = pool.filter((u) => !ids.includes(u.id));
  if (!effect.confirmed && available.length && (!copy || !ids.length)) {
    ask(
      effect,
      context,
      available.map(({ id, label }) => ({
        id,
        label,
        effects: [{ ...effect, chosen: [...ids, id] }],
      })),
      "Choose upgrades",
      !copy,
    );
    return [];
  }
  const picked = pool.filter((item) => ids.includes(item.id));
  if (copy) {
    const token = picked[0]?.token;
    if (!token) return [];
    return token === "experience"
      ? [{ type: "distribute", mode: "experience", target: effect.host, amount: 1 }]
      : [{ type: "createToken", token, target: effect.host, amount: 1 }];
  }
  for (const item of picked) {
    if (item.token === "experience") host.experience--;
    else if (item.token === "shield") host.shield--;
    else moveCardToZone(state, item.id, "discard");
  }
  return [];
}

// Include Shield and Experience counters, token cards and pilots.
// An upgrade token that would leave play ceases to exist.
export function chooseUpgrade(
  effect: Extract<SwuEffect, { type: "chooseUpgrade" }>,
  context: ResolutionContext,
) {
  const { state, playerId, sourceId } = context;
  const options: SwuChoice[] = [];
  for (const host of Object.values(state.cards)) {
    if (!["base", "groundArena", "spaceArena"].includes(host.zone)) continue;
    for (const item of upgrades(context, host)) {
      const cost = item.token ? 0 : (getDefinition(state, item.id).cost ?? 0);
      if (effect.maxCost !== undefined && cost > effect.maxCost) continue;
      if (effect.nonUnique && !item.token && getDefinition(state, item.id).unique) continue;
      if (!effect.host) {
        options.push({
          id: host.instanceId + "/" + item.id,
          label: item.label + " on " + activeTitle(state, host),
          effects: [{ ...effect, host: host.instanceId, upgradeId: item.id }],
        });
      } else if (host.instanceId === effect.host && item.id === effect.upgradeId) {
        if (item.token === "shield") host.shield--;
        else if (item.token === "experience") host.experience--;
        else
          moveCardToZone(
            state,
            item.id,
            item.token ? "outsideTheGame" : effect.action === "return" ? "hand" : "discard",
          );
        return;
      }
    }
  }
  if (options.length)
    state.pendingChoices.push({
      id: "choice-" + state.nextChoiceNumber++,
      playerId,
      sourceId,
      prompt: "Choose an upgrade to " + effect.action,
      options,
    });
}
