import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { attachments, might, type GameState } from "@tcg/riftbound-engine";

/** Identify physical copies consistently when the player rearranges the damage order. */
export function damageUnitLabels(state: GameState, ids: readonly string[]): Map<string, string> {
  const units = [...ids].sort().map((id) => {
    const card = state.cards[id];
    const gearCounts = new Map<string, number>();
    for (const item of attachments(state, card)) {
      const name = getGameplayCard(item.cardId).name;
      gearCounts.set(name, (gearCounts.get(name) ?? 0) + 1);
    }
    const gear = [...gearCounts.keys()].sort().map((name) => {
      const count = gearCounts.get(name)!;
      return count > 1 ? `${count} × ${name}` : name;
    });
    const modifier = [card.buff ? `+${card.buff} buff` : "", ...gear].filter(Boolean).join(" · ");
    return { id, name: getGameplayCard(card.cardId).name, modifier, might: might(state, card) };
  });
  return new Map(
    units.map((unit) => {
      const copies = units.filter((other) => other.name === unit.name);
      if (copies.length === 1) return [unit.id, unit.name];
      const others = copies.filter(
        (other) => other.id !== unit.id && other.modifier === unit.modifier,
      );
      const parts = [unit.modifier];
      if (others.some((other) => other.might === unit.might))
        parts.unshift(`Copy ${copies.indexOf(unit) + 1}`);
      else if (others.length || !unit.modifier) parts.push(`${unit.might} Might`);
      return [unit.id, `${unit.name} (${parts.filter(Boolean).join(" · ")})`];
    }),
  );
}
