import { m } from "../../i18n/messages";
import { RIFTBOUND_MAIN_DECK_BACK } from "./card-backs";
import { useBotSideboardDeadline } from "./use-bot-sideboard-deadline";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Stack } from "@mantine/core";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import {
  availableMatchBattlefields,
  type MatchAction,
  type MatchState,
} from "@tcg/riftbound-engine";
import { initSimulatorSoundService } from "@tcg/simulator-presentation/audio/sound-service";
import { openingCard, RiftboundOpeningBattlefields } from "./RiftboundMatchOpening";
import { RiftboundPreparationCards } from "./RiftboundPreparationCards";
import { RiftboundSeriesPreparation } from "./RiftboundSeriesPreparation";
import { RiftboundPreparationShell } from "./RiftboundPreparationShell";
import { useOpeningDelay } from "./opening-timing";
import { RiftboundSideboard, riftboundPreparationChampions } from "./RiftboundSideboard";

/** Reveal steps do not reroll the engine's committed setup or advance gameplay. */
export function RiftboundPracticePreparation({
  series,
  onPrepare,
  onPractice,
  onExpire,
  error,
}: {
  series: MatchState;
  onPrepare: (action: MatchAction) => boolean;
  onPractice: () => void;
  onExpire?: (base: MatchState) => void;
  error: string | null;
}) {
  const { settings } = useSimulatorSettings();
  const [legendsSeen, setLegendsSeen] = useState(series.bestOf === 1 || series.results.length > 0);
  const [randomized, setRandomized] = useState(false);
  const revealRoot = useRef<HTMLDivElement>(null);
  const selectedBounds = useRef<{ x: number; y: number; width: number; height: number }[]>([]);
  useLayoutEffect(() => {
    if (!randomized || !selectedBounds.current.length) return;
    const animations = Array.from(
      revealRoot.current
        ?.closest(".riftbound-duel")
        ?.querySelectorAll<HTMLElement>(".riftbound-duel-field .riftbound-prepared-face") ?? [],
    ).map((image, index) => {
      const from = selectedBounds.current[index];
      if (!from) return;
      const to = image.getBoundingClientRect();
      if (!to.width || !to.height) return;
      return image.animate(
        [
          {
            transformOrigin: "0 0",
            transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    });
    return () => animations.forEach((animation) => animation?.cancel());
  }, [randomized]);
  const [battlefieldsSeen, setBattlefieldsSeen] = useState(false);
  const [orderSeen, setOrderSeen] = useState(false);

  const [field, setField] = useState<string>();
  const deadlineAt = useBotSideboardDeadline(
    series,
    !!onExpire && legendsSeen && (series.bestOf !== 1 || (battlefieldsSeen && orderSeen)),
    (base) => onExpire?.(base),
  );
  const step = !legendsSeen
    ? 0
    : (series.bestOf === 1 && !randomized) || series.phase === "selectBattlefields"
      ? 1
      : series.phase === "prepareGame" || (series.bestOf === 1 && !orderSeen)
        ? 2
        : 3;
  const skipSideboard =
    !series.registered.p1.sideboard?.length &&
    riftboundPreparationChampions(series.decks.p1).length < 2;
  const autoSubmittedGame = useRef<number | null>(null);
  const [autoSubmitFailed, setAutoSubmitFailed] = useState(false);
  useEffect(() => {
    if (step !== 3 || series.phase !== "sideboarding" || !skipSideboard || series.ready.p1) return;
    const game = series.results.length;
    if (autoSubmittedGame.current === game) return;
    autoSubmittedGame.current = game;
    // No editor has mounted, so confirmation retains the original list.
    if (!onPrepare({ type: "confirmPreparation" })) setAutoSubmitFailed(true);
  }, [step, series, skipSideboard, onPrepare]);
  const randomizing = legendsSeen && series.bestOf === 1 && !randomized;
  useOpeningDelay(randomizing ? 1400 : undefined, "randomize-fields", () => {
    if (
      settings.animationSpeed !== "off" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      selectedBounds.current = Array.from(
        revealRoot.current?.querySelectorAll<HTMLImageElement>(".riftbound-shuffle-front") ?? [],
      ).map((image) => {
        const box = image.getBoundingClientRect();
        // The landscape face is contained within the portrait shuffle card.
        const width = box.width;
        const height = (width * 744) / 1039;
        return { x: box.x, y: box.y + (box.height - height) / 2, width, height };
      });
    }
    setRandomized(true);
  });
  useOpeningDelay(
    !legendsSeen ? 400 : series.bestOf === 1 && randomized && !battlefieldsSeen ? 600 : undefined,
    `reveal:${legendsSeen ? "fields" : "legends"}`,
    () => {
      if (!legendsSeen) setLegendsSeen(true);
      else setBattlefieldsSeen(true);
    },
  );
  const renderStep = () => {
    if (!legendsSeen || (series.bestOf === 1 && !battlefieldsSeen)) {
      return (
        <div className="riftbound-opening-preparation" ref={revealRoot}>
          <Stack
            align="center"
            gap="lg"
            className="riftbound-series-preparation riftbound-reveal-preparation"
          >
            {randomizing ? (
              <>
                <div
                  className="riftbound-field-randomizing riftbound-field-quick"
                  data-motion-off={settings.animationSpeed === "off" || undefined}
                  role="status"
                  aria-label={m.you_and_the_bot_are_randomly_selecting_battlefields()}
                >
                  {(["p1", "p2"] as const).map((player) => (
                    <div className="riftbound-field-randomizing-seat" key={player}>
                      <div className="riftbound-field-randomizing-stack" aria-hidden="true">
                        {[0, 1, 2].map((index) => (
                          <div className={`riftbound-shuffle-card card-${index}`} key={index}>
                            <div className="riftbound-shuffle-inner">
                              <img
                                className="riftbound-shuffle-back"
                                src={RIFTBOUND_MAIN_DECK_BACK}
                                alt=""
                              />
                              {index === 1 && series.selected[player] && (
                                <div className="riftbound-shuffle-front">
                                  {openingCard(series.selected[player]).renderFace?.()}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      <strong>{player === "p1" ? m.you() : m.bot()}</strong>
                    </div>
                  ))}
                </div>
              </>
            ) : series.bestOf === 1 ? null : (
              <>
                <h1 tabIndex={-1} data-autofocus>
                  {legendsSeen ? m.your_battlefields() : m.meet_the_legends()}
                </h1>
                <div className="riftbound-duel-reveal-cards">
                  <RiftboundPreparationCards
                    series={series}
                    battlefields={legendsSeen}
                    fieldsOnly={legendsSeen}
                    hideLegendNames
                  />
                  {!legendsSeen && (
                    <span className="riftbound-duel-versus" aria-hidden="true">
                      {m.vs()}
                    </span>
                  )}
                </div>
              </>
            )}
          </Stack>
        </div>
      );
    }
    if (series.phase === "selectBattlefields")
      return (
        <RiftboundOpeningBattlefields
          fields={availableMatchBattlefields(series, "p1")}
          selected={field}
          onSelect={setField}
          match
          onConfirm={() => {
            if (!field) return;
            void initSimulatorSoundService().catch(() => undefined);
            onPrepare({ type: "selectBattlefield", cardId: field });
          }}
          onRandom={onPractice}
        />
      );
    if (series.phase === "prepareGame" || (series.bestOf === 1 && !orderSeen))
      return (
        <RiftboundSeriesPreparation
          series={series}
          cinematic
          inspecting={false}
          onPrepare={onPrepare}
          onSideboard={() => setOrderSeen(true)}
          error={error}
        />
      );
    if (series.phase === "sideboarding" && skipSideboard && !autoSubmitFailed) return null;
    if (series.phase === "sideboarding")
      return (
        <RiftboundSideboard
          deck={series.decks.p1}
          cinematic
          deadlineAt={deadlineAt}
          instruction={onExpire ? m.click_a_card_to_move_it_at_0_00_your() : undefined}
          format={series.format}
          gameNumber={series.results.length + 1}
          series={series}
          onPrepare={onPrepare}
          error={error}
        />
      );
    return null;
  };
  return (
    <RiftboundPreparationShell series={series} step={step} onInspectionChange={() => undefined}>
      {renderStep()}
    </RiftboundPreparationShell>
  );
}
