import { Tooltip } from "@mantine/core";
import { CardGrid } from "@tcg/simulator-ui";
import type { CardView, GameView, Move, Seat } from "@tcg/hubworld-aidalon-engine";
import { Check, Repeat2, Ticket } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { cardFaceUrl } from "./card-art";
import { cardEntity, CardTile } from "./Cards";

interface Props {
  view: GameView;
  viewer: Seat;
  moves: Move[];
  onPlay: (id: string) => void;
  onInspect: (card: CardView) => void;
}

export function OpeningCouncil({ view, viewer, moves, onPlay, onInspect }: Props) {
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion() || settings.animationSpeed === "off";
  const council = view.players[viewer].council;
  const rival = viewer === 0 ? 1 : 0;
  const confirm = moves.find((move) => move.kind === "mulliganConfirm");
  const toggles = moves.filter((move) => move.kind === "mulliganToggle");
  return (
    <section className="hwa-opening" aria-label="Match decisions">
      <div className="hwa-matchup" aria-label="Starting Seekers">
        {([viewer, rival] as const).map((seat, index) => {
          const seeker = view.players[seat].seeker;
          return (
            <Tooltip
              key={seat}
              className="hwa-seeker-preview"
              label={
                <img
                  src={cardFaceUrl(seeker.definition)}
                  alt={`${seeker.definition?.name} full card`}
                />
              }
              position="bottom"
              offset={8}
              openDelay={180}
              events={{ hover: true, focus: true, touch: false }}
            >
              <motion.button
                type="button"
                className="hwa-opening-seeker"
                data-motion-anchor={seat + ":hud"}
                data-motion-fallback={seat + ":network " + seat + ":council"}
                aria-haspopup="dialog"
                onClick={() => onInspect(seeker)}
                initial={reduced ? false : { opacity: 0, x: index ? 26 : -26 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.32 }}
              >
                <span className="hwa-opening-portrait">
                  <img src={cardFaceUrl(seeker.definition)} alt="" />
                </span>
                <span>
                  <small>
                    {index ? "Opponent" : "You"}
                    {seat === view.firstPlayer && " · First"}
                  </small>
                  <strong>{seeker.definition?.name}</strong>
                </span>
              </motion.button>
            </Tooltip>
          );
        })}
        <span className="hwa-versus" aria-label="versus">
          VS
        </span>
      </div>
      <header className="hwa-opening-heading">
        <h2>{confirm ? "Opening Council" : "Computer is playing"}</h2>
        <p>
          {confirm
            ? "Select any cards to replace, or keep your Council."
            : "Your opponent is choosing their opening Council."}
        </p>
      </header>
      <section
        className="hwa-opening-cards"
        data-motion-anchor={viewer + ":council"}
        aria-label="Your council"
      >
        <CardGrid
          entities={council.map(cardEntity)}
          animated={false}
          scrollable={false}
          ariaLabel="Opening Council cards"
          renderCard={(entity) => {
            const index = council.findIndex((card) => card.id === entity.id);
            const card = council[index];
            const toggle = toggles.find((move) => move.cardId === entity.id);
            return (
              <motion.div
                className="hwa-dealt-card"
                initial={reduced ? false : { opacity: 0, y: 28, rotate: -5 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{
                  duration: reduced ? 0 : 0.32,
                  delay: reduced ? 0 : 0.18 + index * 0.075,
                }}
              >
                <CardTile
                  anchor={viewer + ":council:" + index}
                  card={card}
                  selected={!!toggle?.selected}
                  onPick={() => (toggle ? onPlay(toggle.id) : onInspect(card))}
                  onInspect={() => onInspect(card)}
                />
                {toggle?.selected && (
                  <span className="hwa-replace-stamp" aria-hidden="true">
                    <Repeat2 aria-hidden="true" /> Replace
                  </span>
                )}
              </motion.div>
            );
          }}
        />
      </section>
      {confirm && (
        <button className="hwa-boarding-ticket" onClick={() => onPlay(confirm.id)}>
          <Ticket aria-hidden="true" />
          <strong aria-live="polite">{confirm.label}</strong>
          <Check aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
