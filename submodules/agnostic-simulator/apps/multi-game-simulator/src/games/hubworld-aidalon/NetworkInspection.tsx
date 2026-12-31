import type { CardView, PlayerView, Seat } from "@tcg/hubworld-aidalon-engine";
import { CardTile } from "./Cards";

interface Props {
  seat: Seat;
  player: PlayerView;
  onRead: (card: CardView) => void;
}

export function NetworkInspection({ seat, player, onRead }: Props) {
  const known = player.knownNetwork ?? [];
  return (
    <section aria-label="Network contents">
      <p>
        {player.networkCount} {player.networkCount === 1 ? "card" : "cards"} in the Network.
      </p>
      {known.length ? (
        <>
          <p>Known cards, starting from the top.</p>
          <ol className="hwa-network-known" aria-label="Known cards, top first">
            {known.map((definition, index) => {
              // The projection publishes a printing and position. It never gives this inspector the hidden instance ID.
              const card: CardView = {
                id: `network-${seat}-${index}`,
                definition,
                forged: false,
                exhausted: false,
                tokens: 0,
              };
              return (
                <li key={card.id}>
                  <CardTile card={card} onPick={() => onRead(card)} />
                </li>
              );
            })}
          </ol>
          <p>{player.networkCount - known.length} hidden.</p>
        </>
      ) : (
        player.networkCount > 0 && <p>The card faces are hidden.</p>
      )}
    </section>
  );
}
