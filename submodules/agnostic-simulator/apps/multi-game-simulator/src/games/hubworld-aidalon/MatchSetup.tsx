import { Button, Radio, Select } from "@mantine/core";
import {
  starterDecks,
  cards,
  botStrategies,
  isBotStrategy,
  type BotStrategy,
  type Seat,
} from "@tcg/hubworld-aidalon-engine";
import { cardFaceUrl } from "./card-art";
import type { PracticeMode } from "./session";

const strategyLabels: Record<BotStrategy, string> = {
  balanced: "Balanced",
  raider: "Raider",
  warden: "Warden",
};

interface Props {
  decks: [string, string];
  onDecks: (decks: [string, string]) => void;
  first: Seat;
  onFirst: (seat: Seat) => void;
  mode: PracticeMode;
  onMode: (mode: PracticeMode) => void;
  strategy: BotStrategy;
  onStrategy: (strategy: BotStrategy) => void;
  onBegin: () => void;
  onCancel?: () => void;
}
export function MatchSetup({
  decks,
  onDecks,
  first,
  onFirst,
  mode,
  onMode,
  strategy,
  onStrategy,
  onBegin,
  onCancel,
}: Props) {
  return (
    <section className="hwa-setup" aria-label="Match setup">
      <div className="hwa-setup-intro">
        <small>Prime Collective</small>
        <h2>Choose your seekers</h2>
      </div>
      <Radio.Group
        label="Practice mode"
        value={mode}
        onChange={(v) => onMode(v === "hotseat" ? "hotseat" : "bot")}
      >
        <div className="hwa-modes">
          <Radio value="bot" label="Play against computer" />
          <Radio value="hotseat" label="Pass and play" />
        </div>
      </Radio.Group>
      {mode === "bot" && (
        <Select
          label="Computer strategy"
          value={strategy}
          data={botStrategies.map((value) => ({ value, label: strategyLabels[value] }))}
          allowDeselect={false}
          onChange={(value) => {
            if (isBotStrategy(value)) onStrategy(value);
          }}
        />
      )}
      <div className="hwa-setup-seats">
        {([0, 1] as const).map((seat) => {
          const current = starterDecks.find((d) => d.id === decks[seat])!;
          const seeker = cards[current.seeker];
          return (
            <div key={seat} className="hwa-setup-seat" data-seat={seat}>
              <img src={cardFaceUrl(seeker)} alt={seeker.name} />
              <Select
                label={`Player ${seat + 1} seeker`}
                value={decks[seat]}
                data={starterDecks.map((deck) => ({ label: deck.name, value: deck.id }))}
                allowDeselect={false}
                onChange={(value) => {
                  if (value) onDecks(seat === 0 ? [value, decks[1]] : [decks[0], value]);
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="hwa-setup-footer">
        <Select
          label="First player"
          value={String(first)}
          allowDeselect={false}
          data={[
            { label: "Player 1", value: "0" },
            { label: "Player 2", value: "1" },
          ]}
          onChange={(v) => onFirst(v === "1" ? 1 : 0)}
        />
        <Button className="hwa-primary" onClick={onBegin}>
          Start match
        </Button>
      </div>
      {onCancel && (
        <button className="hwa-link" onClick={onCancel}>
          Return to match
        </button>
      )}
    </section>
  );
}
