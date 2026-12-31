import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-280-298", "ogn-297-298"];
export const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
export const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
export function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
export function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export const hourglass = "ogn-077-298",
  vengeance = "ogn-229-298",
  highlander = "ogs-020-024";
export function choose(game: RiftboundTestEngine, unit: string, source: string) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choice");
  const option = prompt.options.find((o) => o.unit === unit && o.source === source);
  if (!option) throw new Error("Missing replacement option");
  game.asPlayer(prompt.player).chooseDeathReplacement(unit, option.id);
}
export function basic(copies = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [vengeance, vengeance, "ogn-005-298", "ogn-123-298"],
        trash: ["ogn-037-298"],
        board: resources(),
      },
      p2: {
        board: [
          ...resources(),
          ...Array.from({ length: copies }, () => ({ cardId: hourglass })),
          { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 },
          { cardId: "ogn-049-298", location: "battlefield:1" },
        ],
      },
    },
    fields,
  );
}
