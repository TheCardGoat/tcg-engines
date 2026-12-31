import type { PendingTrigger } from "./types.ts";
import type {
  AcAbilityCost,
  AcEffect,
  AcTarget,
  AcTargetDeclaration,
} from "@tcg/alpha-clash-types";

export function collectChosenSelectorEntries(
  effects: readonly AcEffect[],
): { target: AcTarget; index: number }[] {
  const found: { target: AcTarget; index: number }[] = [];
  const add = (target: AcTarget, index = 0) =>
    found.push({ target, index: target.type === "declared" ? target.index : index });
  const walk = (list: readonly AcEffect[]): void => {
    for (const effect of list) {
      switch (effect.type) {
        case "discardHand":
        case "discard":
        case "detach":
        case "putIntoOwnerResource":
        case "limitFurtherAttacks":
        case "sendIncomingInsteadOfEntering":
        case "engageIncomingClash":
        case "grantPlayFromOblivion":
        case "bindTarget":
        case "tutor":
        case "takeControl":
        case "turnFaceUp":
        case "revealCards":
        case "revealTop":
        case "replayVictory":
        case "selectEnterEffects":
        case "lookAtHand":
        case "revealHand":
        case "negateEnterEffects":
        case "negate":
        case "returnToHand":
        case "returnToDeckTop":
        case "returnToDeckBottom":
        case "sendAfterClash":
        case "preventClashDamage":
        case "redirectNextNonClashDamage":
        case "preventNextDamage":
        case "grantProtection":
        case "preventSendingToOblivion":
        case "distract":
        case "copyKeywords":
        case "empower":
        case "graft":
        case "defeat":
        case "damageOwnController":
        case "dealDamage":
        case "copyAction":
        case "gainHealth":
        case "loseHealth":
        case "draw":
        case "createTokens":
        case "copyTokens":
        case "diminish":
        case "modifyStats":
        case "switchStats":
        case "gainKeyword":
        case "stripKeyword":
        case "grantAbility":
        case "suppressAbilities":
        case "watchDefeat":
        case "watchClashDamageToContender":
        case "watchDamageToContender":
        case "sendToOblivion":
        case "banish":
        case "replaceDefenders":
        case "ready":
        case "putClashFaceDown":
        case "readyAfterClash":
        case "readyAtEndOfTurn":
        case "engage":
        case "exhaust":
        case "removeExhaust":
        case "mustAttackNextTurn":
        case "playerChoice":
        case "useDefenseForClashDamage":
        case "preventNextGlobalDamage":
        case "preventAttacking":
        case "preventObstructing":
        case "requireObstruction":
        case "preventAttachment":
        case "moveCounters":
        case "addCounters":
        case "doubleCounters":
          if (
            effect.target &&
            (effect.target.type === "declared" ||
              ((effect.target.type === "card" ||
                effect.target.type === "contender" ||
                effect.target.type === "contenderOrClash" ||
                effect.target.type === "player") &&
                effect.target.chosen))
          )
            add(effect.target);
          if (
            effect.target?.type === "playerCards" &&
            (effect.target.player.type === "declared" || effect.target.player.chosen)
          )
            add(effect.target.player);
          if (effect.type === "returnToDeckBottom" || effect.type === "sendToOblivion") {
            for (const target of effect.additionalTargets ?? []) {
              if (target.type === "declared" || ("chosen" in target && target.chosen)) add(target);
            }
          }
          if (effect.type === "banish") walk(effect.thenIfDifferentTypes ?? []);
          if (effect.type === "detach") walk(effect.thenIfDetached ?? []);
          if (effect.type === "modifyStats") {
            // 601.1c: targets used to calculate a modifier are also declared before payment.
            for (const amount of [effect.attack, effect.defense]) {
              if (typeof amount !== "object" || !("target" in amount)) continue;
              const target = amount.target;
              if (target.type === "declared" || ("chosen" in target && target.chosen)) add(target);
              if (
                target.type === "playerCards" &&
                (target.player.type === "declared" || target.player.chosen)
              )
                add(target.player);
            }
          }
          if (effect.type === "engage") walk(effect.thenIfEngaged ?? []);
          if (effect.type === "putClashFaceDown") walk(effect.thenIfMoved ?? []);
          if (effect.type === "dealDamage") {
            walk(effect.thenIfDealt ?? []);
            // 603.3. Only explicitly numbered targets are declared on
            // the original effect. The defeat trigger makes its own choices.
            if (effect.thenIfDefeated)
              found.push(
                ...collectChosenSelectorEntries(effect.thenIfDefeated).filter(
                  (entry) => entry.target.type === "declared",
                ),
              );
          }
          break;
        case "copyClashUntilEndOfTurn":
          add(effect.target);
          add(effect.original);
          break;
        case "withX":
          walk(effect.effects);
          break;
        case "wrath":
          if (effect.declareTargets) walk(effect.effects);
          break;
        case "removeCountersAmong":
          if (effect.target.type === "declared") add(effect.target);
          walk(effect.then ?? []);
          break;
        case "removeCounters":
          if (
            effect.target.type === "declared" ||
            (effect.target.type === "card" && effect.target.chosen)
          )
            add(effect.target);
          walk(effect.then ?? []);
          break;
        case "banishUntilLeavesPlay":
          for (const target of [effect.target, effect.until])
            if (target.type === "declared" || (target.type === "card" && target.chosen))
              add(target);
          break;
        case "attach":
          // A two-target attachment consumes two declared targets: the
          // Weapon, then the host (rule 113.6b).
          if (
            effect.weapon.type === "declared" ||
            (effect.weapon.type === "card" && effect.weapon.chosen)
          )
            add(effect.weapon);
          if (
            effect.host &&
            (effect.host.type === "declared" || ("chosen" in effect.host && effect.host.chosen))
          ) {
            add(effect.host, 1);
          }
          walk(effect.then ?? []);
          walk(effect.otherwise ?? []);
          break;
        case "optionalAttach":
          for (const target of [effect.weapon, effect.host])
            if (target.type === "declared" || ("chosen" in target && target.chosen)) add(target);
          walk(effect.then ?? []);
          walk(effect.otherwise ?? []);
          break;
        case "foretell":
          if (
            effect.target &&
            (effect.target.type === "declared" ||
              ("chosen" in effect.target && effect.target.chosen))
          )
            add(effect.target);
          // 601.1c: targets after Foretell are declared before payment, not after ordering.
          walk(effect.then ?? []);
          break;
        case "effectGroup":
          walk(effect.effects);
          break;
        case "optional":
          found.push(...collectChosenCostSelectorEntries(effect.cost));
          walk(effect.effects);
          break;
        case "chooseCount":
        case "selectCards":
          walk(effect.then);
          break;
        case "conditional":
          walk(effect.then);
          if (effect.otherwise) walk(effect.otherwise);
          break;
        default:
          break;
      }
    }
  };
  walk(effects);
  return found;
}

export function collectChosenSelectors(effects: readonly AcEffect[]): AcTarget[] {
  return collectChosenSelectorEntries(effects).map((entry) => entry.target);
}

/** Targets printed in a payment are declared with the resulting effect. */
export function collectChosenCostSelectorEntries(
  cost: AcAbilityCost | undefined,
): { target: AcTarget; index: number }[] {
  if (!cost || !("target" in cost)) return [];
  const target = cost.target;
  return target.type === "declared" || ("chosen" in target && target.chosen)
    ? [{ target, index: target.type === "declared" ? target.index : 0 }]
    : [];
}

/** A chosen payment occupies the first declaration. Explicit references
 * can reuse a previous slot, including a target modified more than once. */
export function activationSelectorEntries(
  effects: readonly AcEffect[],
  cost: AcAbilityCost | undefined,
) {
  const entries = collectChosenCostSelectorEntries(cost);
  let next = entries.length;
  for (const effect of effects) {
    const count = effect.type === "attach" ? 2 : 1;
    for (const entry of collectChosenSelectorEntries([effect]).slice(0, count)) {
      const index = entry.target.type === "declared" ? entry.index : next;
      entries.push({ ...entry, index });
      next = Math.max(next, index + 1);
    }
  }
  return entries;
}

export function hasPluralTarget(trigger: PendingTrigger): boolean {
  return (
    !!trigger.ability.distinctTargets ||
    trigger.ability.effects.some((e) => e.type === "sendToOblivion" && e.upToKeywordCount)
  );
}

/** Preserve the side and target count when a declared play is copied or redirected. */
export function selectorAt(declaration: AcTargetDeclaration, index: number, total: number) {
  if (declaration.pairedTarget && index >= total / 2) return declaration.pairedTarget;
  if (declaration.finalTarget && index === total - 1) return declaration.finalTarget;
  return declaration.target;
}

/** Rule 702.1d. The targets of the preceding selected modes occupy the first slots.
 * A mode's top-level declared selectors are numbered from zero in that mode.
 */
export function combineModeEffects(
  modes: readonly { readonly effects: readonly AcEffect[] }[],
): AcEffect[] {
  let offset = 0;
  return modes.flatMap((mode) => {
    const base = offset;
    return mode.effects.map((effect) => {
      if (!("target" in effect) || effect.target?.type !== "declared") return effect;
      const index = base + effect.target.index;
      offset = Math.max(offset, index + 1);
      if (!base) return effect;
      return Object.assign({}, effect, { target: { ...effect.target, index } });
    });
  });
}
