import type { FabAmount } from "@tcg/flesh-and-blood-types";
import { collectDeclaredTargets } from "../kernel/trigger-declaration.ts";
import type { FabRulesSnapshot } from "../kernel/transaction-kernel.ts";
import type { CommittedEvent, FabEventBindings } from "./events.ts";
import { type FabRulesStackLayer } from "./layers.ts";
import { conditionHolds, effectsForLayer, resolveLayerAmount } from "./proposals/shared.ts";
import { buildFabRulesView } from "./state-rules-view.ts";
import type { FabTargetRef } from "./targets.ts";

/** Identify the particular declaration, not just the physical card. A
 * permanent can have several activations on the stack at the same time. */
function declaredLayer(
  state: FabRulesSnapshot,
  event: CommittedEvent,
): FabRulesStackLayer | undefined {
  switch (event.name) {
    case "play":
      return [...state.rulesStack]
        .reverse()
        .find(
          (entry) => entry.kind === "card" && entry.instanceId === event.data.object.instanceId,
        );
    case "activate":
      return [...state.rulesStack]
        .reverse()
        .find(
          (entry) =>
            entry.kind === "activated" &&
            entry.source.instanceId === event.data.object.instanceId &&
            entry.abilityId === event.data.abilityId,
        );
    case "declare-triggered-layer":
      return event.data.layer;
    default:
      return undefined;
  }
}

/** Each face of a melded card keeps its own target map, including the
 * left face before the right face resolves (CR 8.3.38). */
export function declaredDamageSteps(layer: FabRulesStackLayer) {
  const steps =
    layer.kind === "card"
      ? layer.resolutionPlan.steps
      : [{ effects: effectsForLayer(layer), targets: layer.targets }];
  const cursor = layer.kind === "card" ? layer.resolutionPlan.cursor : 0;
  return steps.flatMap(({ effects, targets }, step) => {
    if (step < cursor || Object.keys(targets).length === 0) return [];
    const requirements = effects.flatMap((effect, index) =>
      collectDeclaredTargets(effect, `effect-${index}`).filter(
        (entry) => entry.damageAmount !== undefined,
      ),
    );
    return requirements.length ? [{ step, targets, requirements }] : [];
  });
}

/** CR 1.8.2. X defined only as the effect resolves is still zero when
 * declaring the target. An explicit constant in X + N remains known. */
function declaredAmount(
  state: FabRulesSnapshot,
  layer: FabRulesStackLayer,
  amount: FabAmount,
): number {
  if (typeof amount === "number") return amount;
  if (amount.type === "conditional") {
    return declaredAmount(
      state,
      layer,
      conditionHolds(state, layer, amount.condition) ? amount.then : (amount.else ?? 0),
    );
  }
  if (amount.type === "count") return amount.plus ?? 0;
  return resolveLayerAmount(state, layer, amount) ?? 0;
}

function targetHeroId(state: FabRulesSnapshot, target: FabTargetRef): string | undefined {
  if (target.kind === "player") return target.playerId;
  if (state.objects[target.ref.instanceId]?.incarnation !== target.ref.incarnation) return;
  return state.playerIds.find((seat) =>
    state.containers.zonesByPlayerId[seat]?.heroZone.includes(target.ref.instanceId),
  );
}

/** Group only the simultaneous assignments of a single source. During
 * rules-view construction the caller uses static amounts to avoid
 * evaluating that same rules view recursively. */
export function someDeclaredHeroDamage(
  state: FabRulesSnapshot,
  layer: FabRulesStackLayer,
  amountOf: (amount: FabAmount) => number,
  visit: (playerId: string, amount: number) => boolean,
): boolean {
  for (const { targets, requirements } of declaredDamageSteps(layer)) {
    const totals = new Map<string, number>();
    for (const { key, damageAmount, damageGroup } of requirements) {
      if (damageAmount === undefined) continue;
      const amount = amountOf(damageAmount);
      for (const target of targets[key] ?? []) {
        const heroId = targetHeroId(state, target);
        if (!heroId) continue;
        // Only add assignments made by the very same simultaneous effect.
        const group = `${damageGroup ?? key}:${heroId}`;
        const total = (totals.get(group) ?? 0) + amount;
        totals.set(group, total);
        if (visit(heroId, total)) return true;
      }
    }
  }
  return false;
}

/** CR 1.8.5f. Check this source against the life of its actual target at
 * declaration. Damage due from other sources never contributes to lethality. */
export function lethalDamageDeclaration(
  state: FabRulesSnapshot,
  event: CommittedEvent,
  controllerId: string,
): FabEventBindings | null {
  const lethal = (playerId: string, amount: number) => {
    const life = state.players[playerId]?.life;
    return playerId !== controllerId && life !== undefined && amount > 0 && amount >= life;
  };
  if (event.name === "attack") {
    const { target, object } = event.data;
    if (target.kind !== "hero") return null;
    const power =
      buildFabRulesView(state).combat()?.attack?.current.numeric.power ??
      object.current.numeric.power ??
      0;
    return lethal(target.playerId, power) ? {} : null;
  }
  const layer = declaredLayer(state, event);
  if (!layer) return null;
  if (
    someDeclaredHeroDamage(state, layer, (amount) => declaredAmount(state, layer, amount), lethal)
  ) {
    return { "targeted-layer": layer.layerId };
  }
  return null;
}
