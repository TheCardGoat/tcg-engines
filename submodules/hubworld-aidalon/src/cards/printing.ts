import type { CardDefinition } from "../types";
export type Printing = CardDefinition & { constant?: string };

export function describePrinting(card: Printing): CardDefinition {
  const rules = [card.constant];
  if (card.rush) rules.push(`Rush ${card.rush}.`);
  if (card.refund) rules.push(`Refund ${card.refund}.`);
  const abilities = [...(card.abilities ?? [])];
  if (card.cache)
    abilities.unshift({
      timing: "reaction",
      text: `Cache ${card.cache}: Put ${card.cache} shards on this card when forged.`,
    });
  for (const ability of abilities)
    rules.push(`${ability.timing[0].toUpperCase()}${ability.timing.slice(1)} — ${ability.text}`);
  if (card.cipher) rules.push(`Cipher — ${card.cipher}`);
  return { ...card, abilities, text: rules.filter(Boolean).join("\n") };
}
