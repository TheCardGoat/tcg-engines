import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes, runeBoard } from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
export const fields = ["ogn-278-298", "ogn-280-298"];
export const runes = testRunes;
export const resources = () => runeBoard(8);
export function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function fund(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  repeated = false,
) {
  const card = getGameplayCard(cardId),
    extra = repeated ? card.behavior?.repeat?.[0].cost : undefined;
  game.energy(player, card.cost.energy + (extra?.energy ?? 0));
  if (card.cost.power) game.power(player, runes[card.cost.domains[0]], card.cost.power);
  if (extra?.power) game.power(player, runes[extra.domains[0] ?? "body"], extra.power);
}
export function bargain(repeated = false) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["sfd-034-221", "ogn-064-298"],
        board: [
          ...resources(),
          { cardId: "ogn-219-298" },
          { cardId: "ogn-098-298" },
          { cardId: "ogn-098-298" },
          { cardId: "ogs-014-024" },
          { cardId: "ogn-113-298" },
        ],
      },
      p2: { hand: ["sfd-136-221"], board: resources() },
    },
    fields,
  );
  const original = game.id("p1", "sfd-034-221"),
    unit = game.id("p1", "ogn-219-298", "board"),
    counter = game.id("p2", "sfd-136-221");
  fund(game, "sfd-034-221");
  game.playerOne.play(original, { targets: [[unit]] });
  game.pass();
  fund(game, "sfd-136-221", "p2", repeated);
  game.playerTwo.play(counter, {
    targets: repeated ? [[original], [original]] : [[original]],
    repeat: repeated ? [0] : [],
  });
  settle(game);
  return { game, original, unit, counter };
}
