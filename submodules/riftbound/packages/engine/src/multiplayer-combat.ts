import { damagePrompt, previewCombatDamage } from "./combat.ts";
import { createEmptyGameState, createInstance } from "./setup.ts";

/** Project the two combatants into the native damage-order and lethal-threshold calculation. */
export function multiplayerCombatDefeats<Seat>(
  rng: number,
  field: number,
  battlefield: string,
  attacker: Seat,
  defender: Seat,
  legends: [string | undefined, string | undefined],
  units: readonly {
    id: number;
    cardId: string;
    controller: Seat;
    field: number | null;
    ready: boolean;
    mightThisTurn?: number;
  }[],
  seat: Seat,
  order: readonly number[],
) {
  const view = createEmptyGameState(rng);
  const location = `battlefield:${field}` as const;
  view.phase = "main";
  view.battlefields = [{ id: location, cardId: battlefield, owner: "p2", controller: "p2" }];
  view.showdown = {
    location,
    attacker: "p1",
    defender: "p2",
    focus: "p1",
    combat: true,
    closed: true,
    passes: 0,
    assignments: {},
  };
  if (legends[0]) createInstance(view, legends[0], "p1", "legend");
  if (legends[1]) createInstance(view, legends[1], "p2", "legend");
  const nativeIds = new Map<number, string>();
  for (const unit of units) {
    if (unit.controller !== attacker && unit.controller !== defender) continue;
    const controller = unit.controller === attacker ? "p1" : "p2";
    const card = createInstance(view, unit.cardId, controller, "board");
    card.location = unit.field === null ? `${controller}:base` : `battlefield:${unit.field}`;
    card.ready = unit.ready;
    if (unit.mightThisTurn) card.modifiers.push({ amount: unit.mightThisTurn });
    nativeIds.set(unit.id, card.id);
  }
  const player = seat === attacker ? "p1" : "p2";
  damagePrompt(view, player);
  const preview = previewCombatDamage(
    view,
    player,
    order.map((id) => nativeIds.get(id) ?? "unknown"),
  );
  if (preview.status === "invalid") throw new Error(preview.reason);
  if (preview.status !== "ready") throw new Error("Combat damage requires a replacement choice");
  return order.filter((_, i) => preview.entries[i].defeat !== "no");
}
