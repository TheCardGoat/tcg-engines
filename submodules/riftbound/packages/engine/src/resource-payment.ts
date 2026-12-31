import type { Cost, Domain, Power } from "@tcg/riftbound-types";
import type { EnergyPayment, GameState, PlayerId, ResourceSpend } from "./types.ts";
import { requireLegal, ResourceShortfall } from "./legality.ts";

/** Allocate restricted pools before general resources; callers refresh derived board state. */
export function payResources(
  state: GameState,
  player: PlayerId,
  cost: Cost,
  purpose: "spell" | "gear" | undefined,
  deflect = 0,
  selected?: Power[],
  additionalPower: readonly (readonly Domain[])[] = [],
  energyPayment?: EnergyPayment,
  unitPlayOrActivation = false,
  unitOrGearPlay = false,
  showdownActive = false,
): ResourceSpend[] {
  const p = state.players[player];
  const spellAvailable = purpose === "spell" ? p.spellEnergy : 0;
  const showdownAvailable = showdownActive ? (p.showdownEnergy ?? 0) : 0;
  const unitAvailable = unitPlayOrActivation ? (p.unitEnergy ?? 0) : 0;
  const unit = energyPayment ? (energyPayment.unit ?? 0) : Math.min(unitAvailable, cost.energy);
  const spell = energyPayment
    ? (energyPayment.spell ?? 0)
    : Math.min(spellAvailable, cost.energy - unit);
  const showdown = energyPayment
    ? (energyPayment.showdown ?? 0)
    : Math.min(showdownAvailable, cost.energy - spell - unit);
  requireLegal(
    [spell, showdown, unit].every((amount) => Number.isSafeInteger(amount) && amount >= 0) &&
      spell <= spellAvailable &&
      showdown <= showdownAvailable &&
      unit <= unitAvailable &&
      spell + showdown + unit <= cost.energy,
    "Invalid restricted Energy payment",
  );
  if (p.energy + spell + showdown + unit < cost.energy)
    throw new ResourceShortfall("Insufficient energy", "energy");
  const power = { ...p.power };
  // Spend the more restricted play-only pool before Power also usable for abilities.
  const restrictedPools = [
    unitOrGearPlay ? p.permanentPlayPower : undefined,
    purpose === "spell" ? p.spellPower : purpose === "gear" ? p.gearPower : undefined,
  ].flatMap((pool) => (pool ? [pool] : []));
  const restrictedPower: Partial<Record<Power, number>> = {};
  const spentRestricted: Partial<Record<Power, number>> = {};
  for (const pool of restrictedPools)
    for (const value of Object.keys(pool) as Power[])
      restrictedPower[value] = (restrictedPower[value] ?? 0) + (pool[value] ?? 0);
  const chosen: Power[] = [];
  const requiredPower = cost.power + additionalPower.length;
  const eligibleFor = (index: number, value: Power): boolean => {
    const domains = index < cost.power ? cost.domains : (additionalPower[index - cost.power] ?? []);
    return (
      index >= requiredPower || value === "universal" || !domains.length || domains.includes(value)
    );
  };
  if (!selected) {
    // Search complete payments: a flexible earlier cost must not consume the only
    // Power that can satisfy a later domain-specific cost (e.g. Nocturne + Accelerate).
    const available = { ...power },
      restrictedAvailable = { ...restrictedPower };
    const values = [
      ...new Set([...Object.keys(restrictedAvailable), ...Object.keys(available)]),
    ] as Power[];
    const failed = new Set<string>();
    let furthest = 0;
    const allocate = (index: number): Power[] | undefined => {
      furthest = Math.max(furthest, index);
      if (index === requiredPower + deflect) return [];
      const key = `${index}:${values.map((value) => (available[value] ?? 0) + (restrictedAvailable[value] ?? 0)).join(",")}`;
      if (failed.has(key)) return;
      const preferred = [...values].sort(
        (a, b) =>
          Number((restrictedAvailable[b] ?? 0) > 0) - Number((restrictedAvailable[a] ?? 0) > 0),
      );
      for (const value of preferred) {
        if (!eligibleFor(index, value)) continue;
        const pool = (restrictedAvailable[value] ?? 0) > 0 ? restrictedAvailable : available;
        if (!(pool[value] ?? 0)) continue;
        pool[value]!--;
        const rest = allocate(index + 1);
        pool[value]!++;
        if (rest) return [value, ...rest];
      }
      failed.add(key);
      return;
    };
    selected = allocate(0);
    if (!selected)
      throw new ResourceShortfall(
        "Insufficient or wrong-domain power",
        "power",
        furthest < cost.power ? cost.domains : (additionalPower[furthest - cost.power] ?? []),
      );
  }
  for (let i = 0; i < requiredPower + deflect; i++) {
    const eligible = (value: Power): boolean => eligibleFor(i, value);
    const restrictedValue = (Object.keys(restrictedPower) as Power[]).find(
      (value) => (restrictedPower[value] ?? 0) > 0 && eligible(value),
    );
    const value =
      selected?.[i] ??
      restrictedValue ??
      (Object.keys(power) as Power[]).find((value) => (power[value] ?? 0) > 0 && eligible(value));
    const useRestricted = !!value && (restrictedPower[value] ?? 0) > 0;
    requireLegal(value && eligible(value), "Insufficient or wrong-domain power");
    if (!useRestricted && !(power[value] ?? 0))
      throw new ResourceShortfall(
        "Insufficient or wrong-domain power",
        "power",
        value === "universal" ? undefined : [value],
      );
    chosen.push(value);
    if (useRestricted) {
      restrictedPower[value]!--;
      spentRestricted[value] = (spentRestricted[value] ?? 0) + 1;
    } else power[value]!--;
  }
  requireLegal(
    !selected || selected.length === chosen.length,
    "Power selection must match the cost",
  );
  const payment: ResourceSpend[] = [];
  const generalEnergy = cost.energy - spell - showdown - unit;
  for (const [pool, amount] of [
    ["general", generalEnergy],
    ["spell", spell],
    ["unit", unit],
    ["showdown", showdown],
  ] as const)
    if (amount) payment.push({ pool, resource: "energy", amount });
  for (const value of new Set(chosen)) {
    const amount = (p.power[value] ?? 0) - (power[value] ?? 0);
    if (amount) payment.push({ pool: "general", resource: value, amount });
  }
  p.power = power;
  p.powerSpentThisTurn = (p.powerSpentThisTurn ?? 0) + chosen.length;
  for (const value of Object.keys(spentRestricted) as Power[]) {
    let remaining = spentRestricted[value] ?? 0;
    for (const pool of restrictedPools) {
      const spent = Math.min(remaining, pool[value] ?? 0);
      if (spent) {
        pool[value] = (pool[value] ?? 0) - spent;
        payment.push({
          pool:
            pool === p.permanentPlayPower
              ? "permanentPlay"
              : pool === p.spellPower
                ? "spell"
                : "gear",
          resource: value,
          amount: spent,
        });
      }
      remaining -= spent;
    }
  }
  p.energy -= generalEnergy;
  if (unit) p.unitEnergy = (p.unitEnergy ?? 0) - unit;
  p.spellEnergy -= spell;
  if (showdown) p.showdownEnergy = (p.showdownEnergy ?? 0) - showdown;
  return payment;
}
