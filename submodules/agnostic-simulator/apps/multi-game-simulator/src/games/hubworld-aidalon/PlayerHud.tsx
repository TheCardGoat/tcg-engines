import { GalleryHorizontalEnd, Layers3, Trophy } from "lucide-react";
import { cardActionLabel } from "./card-actions";
import { cardFaceUrl } from "./card-art";
import type { CardView, Move, PlayerView, Seat } from "@tcg/hubworld-aidalon-engine";

interface Props {
  seat: Seat;
  player: PlayerView;
  bot: boolean;
  ownCouncil: boolean;
  first: boolean;
  priority?: string;
  targetLabel?: string;
  moves: Move[];
  onPlay: (id: string) => void;
  onSeeker: (card: CardView, element: HTMLElement) => void;
  onZone: (label: string, cards: CardView[]) => void;
}
export function PlayerHud({
  seat,
  player,
  bot,
  ownCouncil,
  first,
  priority,
  targetLabel,
  moves,
  onPlay,
  onSeeker,
  onZone,
}: Props) {
  const gain = moves.find((m) => m.kind === "gain");
  const seekerAction = targetLabel ?? cardActionLabel(player.seeker, moves);
  const seekerName = player.seeker.definition?.name ?? "";
  return (
    <section
      className="hwa-hud"
      data-delta-outside=""
      data-motion-anchor={seat + ":hud"}
      data-motion-fallback={seat + ":council"}
      data-seat={seat}
      data-active={!!priority || undefined}
      aria-label={`Player ${seat + 1} status`}
    >
      <button
        className="hwa-seeker"
        data-motion-anchor={seat + ":seeker"}
        data-legal={!!seekerAction || undefined}
        aria-description={seekerAction || undefined}
        title={seekerAction || undefined}
        onClick={(e) => onSeeker(player.seeker, e.currentTarget)}
      >
        <span className="hwa-portrait">
          <img src={cardFaceUrl(player.seeker.definition)} alt="" />
        </span>
        <span className="hwa-seeker-ticket">
          <small>
            {bot ? (seat === 0 ? "You" : "Computer") : `Player ${seat + 1}`}
            {first ? " · First" : ""}
          </small>
          <strong data-long-name={seekerName.length > 13 || undefined}>{seekerName}</strong>
        </span>
        {seekerAction && (
          <span className="hwa-action-label" aria-hidden>
            {targetLabel ? "Choose" : seekerAction}
          </span>
        )}
        <span key={priority} className="hwa-priority">
          {priority ?? "Waiting"}
        </span>
      </button>
      <div className="hwa-hud-tokens">
        <span
          className="hwa-token"
          data-motion-anchor={seat + ":actions"}
          aria-label={`Actions: ${player.actions}`}
          title="Actions"
        >
          <span aria-hidden="true" className="hwa-symbol" data-symbol="action" />
          <b>{player.actions}</b>
          <small>Actions</small>
        </span>
        <button
          className="hwa-token"
          data-motion-anchor={seat + ":shards"}
          title={gain?.label ?? "Shards"}
          aria-label={gain?.label ?? `Shards: ${player.shards}`}
          disabled={!gain}
          data-legal={!!gain || undefined}
          onClick={() => gain && onPlay(gain.id)}
        >
          <span aria-hidden="true" className="hwa-symbol" data-symbol="shard" />
          <b>{player.shards}</b>
          <small>{gain ? "Gain 1" : "Shards"}</small>
        </button>
        <span
          className="hwa-token"
          data-motion-anchor={seat + ":heat"}
          aria-label={`Heat: ${player.heat}`}
          title="Heat"
        >
          <span aria-hidden="true" className="hwa-symbol" data-symbol="heat" />
          <b>{player.heat}</b>
          <small>Heat</small>
        </span>
        <button
          className="hwa-token"
          onClick={() => onZone(`Player ${seat + 1} scrap`, player.scrap)}
          data-motion-anchor={seat + ":scrapHud"}
          data-motion-fallback={seat + ":scrap"}
          title="Inspect scrap"
        >
          <Layers3 />
          <b>{player.scrap.length}</b>
          <small>Scrap</small>
        </button>
        <button
          className="hwa-token"
          onClick={() => onZone(`Player ${seat + 1} score`, player.score)}
          data-motion-anchor={seat + ":scoreHud"}
          data-motion-fallback={seat + ":score"}
          title="Secured agents"
        >
          <Trophy />
          <b>{player.score.length}/3</b>
          <small>Agents</small>
        </button>
        {ownCouncil && (
          <button
            className="hwa-token"
            aria-label="Inspect council"
            title="Inspect council"
            onClick={() => onZone("Your council", player.council)}
          >
            <GalleryHorizontalEnd />
            <b>{player.council.length}</b>
            <small>Council</small>
          </button>
        )}
      </div>
    </section>
  );
}
