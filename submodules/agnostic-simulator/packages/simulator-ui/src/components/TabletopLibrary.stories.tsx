import { CardCounterRow } from "./CardCounterRow";
import { FaceDownCards } from "./FaceDownCards";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { CardRow } from "./CardRow";
import { TabletopCounterBadge } from "./TabletopCounterBadge";
import { TabletopCoin } from "./TabletopCoin";
import { TabletopDie, TabletopDieButton } from "./TabletopDie";
import { StoryCase, StoryFrame, StoryGrid } from "../storybook/StoryFrame";
import { entities } from "../storybook/fixtures";

const meta = {
  title: "Simulator UI/Tabletop Library",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function SelectionExample() {
  const [selected, setSelected] = useState<string>();
  return (
    <>
      <div role="group" aria-label="Choose a die" className="flex flex-wrap gap-3">
        {[4, 6, 8, 10, 12, 20].map((sides) => (
          <TabletopDieButton
            key={sides}
            actionLabel={`Select d${sides} showing ${sides - 1}`}
            selected={selected === `d${sides}`}
            onClick={() => setSelected(`d${sides}`)}
          >
            <TabletopDie label={`d${sides}`} value={sides - 1} />
          </TabletopDieButton>
        ))}
        <TabletopDieButton actionLabel="d6 unavailable" disabled>
          <TabletopDie label="d6" value={2} />
        </TabletopDieButton>
      </div>
      <p role="status" className="text-[var(--board-text)]">
        {selected ? `Selected ${selected}` : "Choose a die with click, Enter, or Space."}
      </p>
    </>
  );
}

export const Dice: Story = {
  render: () => (
    <StoryFrame title="Dice · presentation and input">
      <StoryGrid>
        <StoryCase title="Opening coin and game-supplied mark">
          <div className="flex items-center gap-3">
            <TabletopCoin label="Opening coin" />
            <TabletopCoin label="Sun side up">☀</TabletopCoin>
          </div>
        </StoryCase>
        <StoryCase title="Numeric, symbolic, and unresolved">
          <div className="flex flex-wrap gap-3">
            <TabletopDie label="d20" value={17} />
            <TabletopDie label="Hit" value="★" />
            <TabletopDie label="d6" />
            <TabletopDie label="d10" value={0} />
          </div>
        </StoryCase>
        <StoryCase title="Game-owned face">
          <TabletopDie label="Shield die" value="block" appearance="bare">
            <span className="grid h-14 w-14 place-items-center rounded-full border-2 text-2xl">
              ◆
            </span>
          </TabletopDie>
        </StoryCase>
        <StoryCase title="Controlled selection">
          <SelectionExample />
        </StoryCase>
      </StoryGrid>
    </StoryFrame>
  ),
};

function TabletopExample({ game }: { game: "cyberpunk" | "gundam" }) {
  const [selectedCard, setSelectedCard] = useState<string>();
  return (
    <StoryFrame title={`Shared blocks · ${game} theme`} game={game}>
      <div className="flex flex-wrap gap-3" role="group" aria-label="Player counters">
        <TabletopCounterBadge label="Score" value={12} />
        <TabletopCounterBadge label="Resources" value="3 / 5" mono />
        <TabletopCounterBadge label="Deck" value={28} />
      </div>
      <CardRow
        entities={entities.slice(0, 3)}
        selectedId={selectedCard}
        ariaLabel="Select a card"
        onSelect={(entity) => setSelectedCard(entity.id)}
      />
      <SelectionExample />
    </StoryFrame>
  );
}

export const SharedComposition: Story = {
  render: () => (
    <div className="grid gap-4 lg:grid-cols-2">
      <TabletopExample game="cyberpunk" />
      <TabletopExample game="gundam" />
    </div>
  ),
};

export const PublicCounts: Story = {
  render: () => (
    <StoryFrame title="Public counts">
      <StoryGrid>
        {[0, 1, 12].map((count) => (
          <StoryCase key={count} title={`Hand · ${count}`}>
            <FaceDownCards
              className="flex items-center"
              count={count}
              limit={5}
              label={`Hand, ${count} cards`}
              renderBack={() => (
                <span className="block h-20 w-14 -mr-6 rounded border bg-slate-800" />
              )}
            >
              <span className="ml-8">{count}</span>
            </FaceDownCards>
          </StoryCase>
        ))}
        <StoryCase title="Counters with a pinned value and overflow">
          <CardCounterRow
            className="flex items-center gap-2"
            limit={2}
            counters={["Energy", "Health", "Shield", "Damage"].map((id, i) => ({
              id,
              ariaLabel: id,
              slot: "top-end",
              content: { kind: "text", text: String(i) },
            }))}
            pinnedId="Damage"
          >
            {(item) => (
              <TabletopCounterBadge
                label={item.ariaLabel}
                value={item.content.kind === "text" ? item.content.text : ""}
              />
            )}
          </CardCounterRow>
        </StoryCase>
      </StoryGrid>
    </StoryFrame>
  ),
};
