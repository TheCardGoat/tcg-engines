import { m } from "../../i18n/messages";
import { useEffect, useRef, useState } from "react";
import { motion, useIsPresent } from "motion/react";
import { useFrame } from "@react-three/fiber";
import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import type { MatchAction, MatchState } from "@tcg/riftbound-engine";
import { CardReference } from "@tcg/simulator-presentation/card-reference";
import { openingCard } from "./RiftboundMatchOpening";
import { SimulatorEffectCanvas } from "@tcg/simulator-presentation/canvas";
import { TurnOrderCoin } from "@tcg/simulator-presentation/opening";
import { TabletopCoin } from "@tcg/simulator-ui";
import { useSimulatorAudio } from "../../simulator/audio";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { useOpeningDelay } from "./opening-timing";

function CoinVisual({ revealed, onLand }: { revealed: boolean; onLand: () => void }) {
  const clock = useRef(0);
  useFrame((_, delta) => {
    if (!document.hidden && !revealed) clock.current += Math.min(50, delta * 1000);
  }, -1);
  return (
    <TurnOrderCoin
      clock={clock}
      phase={revealed ? "hold" : "toss"}
      reduced={false}
      onLand={onLand}
    />
  );
}

/** Reveal the engine's existing chooser. Presentation never rolls or changes a native result. */
export function RiftboundSeriesPreparation({
  series,
  onPrepare,
  onSideboard,
  error,
  cinematic = false,
  inspecting = false,
}: {
  series: MatchState;
  onPrepare: (action: MatchAction) => void;
  onSideboard?: () => void;
  error: string | null;
  cinematic?: boolean;
  inspecting?: boolean;
}) {
  const firstGame = series.results.length === 0;
  const present = useIsPresent();
  const [revealed, setRevealed] = useState(!firstGame);
  const [mounted, setMounted] = useState(false);
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion() || settings.animationSpeed === "off";
  const { playCue } = useSimulatorAudio();
  const launched = useRef(false);
  const landed = useRef(false);
  const onLand = () => {
    if (landed.current || !firstGame) return;
    landed.current = true;
    playCue("random.coin");
  };
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!firstGame || reduced || launched.current) return;
    launched.current = true;
    playCue("random.coin");
  }, [firstGame, reduced, playCue]);
  // The result remains available without WebGL, and animation-off never waits on a canvas.
  useOpeningDelay(revealed ? undefined : reduced ? 0 : 1500, "series-coin", () =>
    setRevealed(true),
  );
  useEffect(() => {
    if (revealed) onLand();
  }, [revealed]);
  const automaticContinue =
    cinematic &&
    revealed &&
    !!series.firstPlayer &&
    series.phase === "sideboarding" &&
    !!onSideboard;
  useOpeningDelay(automaticContinue && !inspecting ? 2000 : undefined, "order-confirmed", () =>
    onSideboard?.(),
  );
  const winner = series.chooser === "p1" ? m.you() : m.bot();
  const coinFace = <TabletopCoin label={m.the_opening_toss()} />;
  return (
    <motion.div
      className="riftbound-opening-preparation"
      inert={!present}
      aria-hidden={!present}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.24 }}
      data-turn-order={revealed ? "revealed" : "tossing"}
    >
      <Stack align="center" gap="lg" className="riftbound-series-preparation">
        {!cinematic && (
          <Text tt="uppercase" size="xs" c="dimmed">
            {m.riftbound_best_of()} {series.bestOf} {m.game()} {series.results.length + 1}
          </Text>
        )}
        {!cinematic && series.bestOf === 1 && (
          <Text size="sm" c="dimmed" ta="center" maw={440}>
            {m.in_best_of_one_one_of_each_player_s_three()}
          </Text>
        )}
        <h1>{firstGame ? m.the_opening_toss() : m.choose_the_first_player()}</h1>
        {firstGame && (
          <div className="riftbound-opening-coin" aria-hidden="true">
            {mounted && !reduced ? (
              <SimulatorEffectCanvas active={!revealed} fallback={coinFace}>
                <CoinVisual revealed={revealed} onLand={onLand} />
              </SimulatorEffectCanvas>
            ) : (
              coinFace
            )}
          </div>
        )}
        <motion.div
          key={`${revealed}:${series.firstPlayer ?? "choosing"}`}
          className="riftbound-order-result"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.2 }}
        >
          {!revealed ? (
            <>
              <strong>{m.flipping_the_coin()}</strong>
              <span>{m.the_winner_chooses_who_plays_first()}</span>
            </>
          ) : (
            <>
              <strong>
                {firstGame
                  ? m.winner_won_the_toss({ winner })
                  : series.chooser === "p1"
                    ? m.you_choose_who_plays_first()
                    : m.bot_chooses_who_plays_first()}
              </strong>
              {series.firstPlayer ? (
                <motion.span
                  layoutId={cinematic ? "play-order" : undefined}
                  className="riftbound-first-player-badge"
                >
                  {series.firstPlayer === "p1" ? m.you_play_first() : m.bot_plays_first()}
                </motion.span>
              ) : (
                <span>{m.choose_to_play_first_or_second()}</span>
              )}
            </>
          )}
        </motion.div>
        <div className="riftbound-order-actions">
          {revealed && !series.firstPlayer && series.chooser === "p1" && (
            <Group justify="center">
              <Button
                data-primary
                onClick={() => onPrepare({ type: "chooseFirstPlayer", player: "p1" })}
              >
                {m.play_first()}
              </Button>
              <Button
                variant="default"
                onClick={() => onPrepare({ type: "chooseFirstPlayer", player: "p2" })}
              >
                {m.play_second()}
              </Button>
            </Group>
          )}
          {revealed && series.firstPlayer && !automaticContinue && (
            <Button
              data-primary
              onClick={() =>
                series.phase === "sideboarding"
                  ? onSideboard?.()
                  : onPrepare({ type: "confirmPreparation" })
              }
            >
              {series.phase === "sideboarding" ? m.continue_to_sideboarding() : m.begin_opening()}
            </Button>
          )}
        </div>
        {!cinematic && (
          <Group justify="center" className="riftbound-prepared-fields">
            {[series.selected.p1, series.selected.p2].map((id, index) => {
              if (!id) return null;
              const card = openingCard(id);
              return (
                <figure
                  key={index}
                  className="riftbound-prepared-field"
                  aria-label={index === 0 ? m.your_battlefield() : m.bot_battlefield()}
                >
                  {card.renderFace?.()}
                  <figcaption>
                    <Text size="xs" c="dimmed" ta="center">
                      {index === 0 ? m.your_battlefield() : m.bot_battlefield()}
                    </Text>
                    <CardReference
                      card={{
                        id,
                        label: card.name,
                        renderFace: card.renderFace,
                        imageUrl: card.imageUrl,
                        aspectRatio: 1039 / 744,
                      }}
                      previewWidth={520}
                      aria-label={m.preview_value1_battlefield_name({
                        value1: index === 0 ? m.your_seat() : m.bot_seat(),
                        name: card.name,
                      })}
                    />
                  </figcaption>
                </figure>
              );
            })}
          </Group>
        )}
        {error && <Alert color="red">{error}</Alert>}
      </Stack>
    </motion.div>
  );
}
