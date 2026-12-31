// @vitest-environment jsdom
import { act, useLayoutEffect, type ReactNode } from "react";
import {
  SimulatorEntityVisualProvider,
  createSimulatorAnimationScope,
  useAnimationRuntime,
  type AnimationNodeRegistry,
} from "../animation";
import { CardGrid } from "./CardGrid";
import { CardFan } from "./CardFan";
import { CompactHandZone } from "./CompactHandZone";
import { ZoneCardTargetsContext } from "./ZoneCardFace";
import { CardZone } from "./CardZone";
import { CardRow } from "./CardRow";
import { SingleCardZone } from "./SingleCardZone";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  SimulatorEntity,
  SimulatorEntityDecoration,
  SimulatorZone,
} from "@tcg/simulator-contract";
import { expect, test, vi } from "vite-plus/test";
import { CardCounterRow } from "./CardCounterRow";
import { DeckStackZone } from "./DeckStackZone";
import { DiscardPileZone } from "./DiscardPileZone";
import { FaceDownCards } from "./FaceDownCards";
import { TabletopCounterBadge } from "./TabletopCounterBadge";

const counter = (id: string, value: string): SimulatorEntityDecoration => ({
  id,
  ariaLabel: id,
  slot: "top-end",
  content: { kind: "text", text: value },
});
const counters = [counter("bonus", "2"), counter("level", "1"), counter("damage", "5")];

test("a dense row respects the game's pinned counter and never restores one from an old view", () => {
  const summary = (items: SimulatorEntityDecoration[], start = false) => {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      <CardCounterRow
        counters={items}
        limit={2}
        pinnedId="damage"
        overflowPosition={start ? "start" : "end"}
      >
        {(item) => <span>{item.id}</span>}
      </CardCounterRow>,
    );
    return host.textContent;
  };
  expect(summary(counters, true)).toBe("+1bonusdamage");
  expect(summary(counters)).toBe("bonusdamage+1");
  expect(summary(counters.slice(0, 2))).toBe("bonuslevel");
  expect(summary([])).toBe("");
});

test("marker value and accessible label are independent of the visible skin", () => {
  const html = renderToStaticMarkup(
    <>
      <TabletopCounterBadge variant="marker" label="Shield" value={0} />
      <TabletopCounterBadge variant="marker" label="Damage" value={3} aria-label="Three damage">
        <b>DMG</b>3
      </TabletopCounterBadge>
    </>,
  );
  expect(html).toContain('aria-label="Shield: 0">0');
  expect(html).toContain('aria-label="Three damage"><b>DMG</b>3');
});

test("face-down rows expose the public count and only anonymous back slots", () => {
  const renderBack = vi.fn((index: number, total: number) => (
    <i>
      {index}/{total}
    </i>
  ));
  const html = renderToStaticMarkup(
    <FaceDownCards label="Hand of 17 cards" count={17} limit={2} renderBack={renderBack} />,
  );
  expect(html).toContain('aria-label="Hand of 17 cards"');
  expect(html).toContain('data-count="17"');
  expect(renderBack.mock.calls).toEqual([
    [0, 2],
    [1, 2],
  ]);
  renderBack.mockClear();
  const empty = renderToStaticMarkup(<FaceDownCards as="span" count={0} renderBack={renderBack} />);
  expect(empty).toContain('aria-hidden="true"');
  expect(renderBack).not.toHaveBeenCalled();
});

const card: SimulatorEntity = {
  id: "card-1",
  ownerId: "seat",
  kind: "card",
  face: "public",
  title: "Private name",
  subtitle: "hidden",
  imageUrl: "secret.webp",
  states: ["ready"],
  traits: ["private"],
  stats: [],
  decorations: counters,
};

test("a custom deck face receives only the back, and an empty discard ignores a stale face", () => {
  const renderTopEntity = vi.fn((top: SimulatorEntity) => <span>{JSON.stringify(top)}</span>);
  const html = renderToStaticMarkup(
    <>
      <DeckStackZone
        zone={undefined}
        entities={[card]}
        entityCount={1}
        renderTopEntity={renderTopEntity}
      />
      <DiscardPileZone
        zone={undefined}
        entities={[card]}
        entityCount={0}
        renderTopEntity={renderTopEntity}
      />
    </>,
  );
  expect(renderTopEntity).toHaveBeenCalledOnce();
  expect(html).toContain("Deck, 1 card");
  expect(html).toContain("Hidden card");
  expect(html).not.toMatch(/secret.webp|Private name|damage|private/);
});

test("passive stacks have no button, and a selectable deck dispatches the original card only on activation", async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const onSelect = vi.fn();
  const props = { zone: undefined, entities: [card], entityCount: 1 };
  const render = (node: ReactNode) =>
    act(async () =>
      root.render(
        <SimulatorEntityVisualProvider renderer={({ entity }) => <span>{entity.title}</span>}>
          {node}
        </SimulatorEntityVisualProvider>,
      ),
    );
  try {
    await render(
      <>
        <DeckStackZone {...props} />
        <DiscardPileZone {...props} />
        <SingleCardZone {...props} />
        <CardRow entities={[card]} />
      </>,
    );
    expect(host.querySelector("button")).toBeNull();
    await render(<DeckStackZone {...props} onSelect={onSelect} />);
    expect(host.innerHTML).not.toContain("Private name");
    expect(onSelect).not.toHaveBeenCalled();
    await act(async () => host.querySelector("button")!.click());
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(card);
    await render(<DeckStackZone {...props} entities={[]} onSelect={onSelect} />);
    expect(host.querySelector("button")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("hidden faces never expose their identity through zone controls or custom visuals", () => {
  const hidden = { ...card, face: "hidden" as const };
  const props = { zone: undefined, entities: [hidden], entityCount: 1 };
  const inspect = (entity: SimulatorEntity) => <span>{JSON.stringify(entity)}</span>;
  const markup = renderToStaticMarkup(
    <SimulatorEntityVisualProvider renderer={({ entity }) => inspect(entity)}>
      <SingleCardZone {...props} />
      <CardRow entities={[hidden]} ariaLabel="Rival" />
      <CompactHandZone entities={[hidden]} onSelect={vi.fn()} />
      <CardGrid entities={[hidden]} onSelect={vi.fn()} showTitles />
      <CardGrid entities={[hidden]} renderCard={inspect} />
      <CardFan entities={[hidden]} onSelect={vi.fn()} />
      <CardFan entities={[hidden]} renderCard={inspect} />
      <DiscardPileZone {...props} renderTopEntity={inspect} />
    </SimulatorEntityVisualProvider>,
  );
  expect(markup).toContain("Hidden card");
  expect(markup).not.toMatch(/secret.webp|Private name|card-1|private|damage/);
});

test("board targets override normal selection only for visible, eligible cards in the live zone", async () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const onSelect = vi.fn();
  const selectEntity = vi.fn();
  const other = { ...card, id: "other", title: "Other" };
  const hidden = { ...card, id: "private-id", face: "hidden" as const };
  const render = (selectedIds: Set<string>) =>
    act(async () =>
      root.render(
        <SimulatorEntityVisualProvider renderer={({ entity }) => <span>{entity.title}</span>}>
          <ZoneCardTargetsContext
            value={{ candidateIds: new Set([card.id, hidden.id]), selectedIds, selectEntity }}
          >
            <CardRow entities={[card, other, hidden]} onSelect={onSelect} />
          </ZoneCardTargetsContext>
          <CardRow entities={[card]} />
        </SimulatorEntityVisualProvider>,
      ),
    );
  try {
    await render(new Set());
    const buttons = host.querySelectorAll("button");
    expect(buttons).toHaveLength(3);
    expect(buttons[0]?.getAttribute("aria-label")).toBe("Private name, Valid target");
    expect(buttons[2]?.getAttribute("aria-label")).toBe("Hidden card");
    expect(host.querySelectorAll('[data-card-interaction="targetable"]')).toHaveLength(1);
    await act(async () => {
      buttons[0]?.click();
      buttons[1]?.click();
    });
    expect(selectEntity).toHaveBeenCalledExactlyOnceWith(card.id);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(other);
    await render(new Set([card.id]));
    expect(buttons[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0]?.getAttribute("aria-label")).toBe("Private name, Selected target");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

test("each zone owns one anchor across layout changes, including compact fans and stacks", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const scope = createSimulatorAnimationScope<null>();
  const root = createRoot(document.createElement("div"));
  const ref = { kind: "zone" as const, id: "slot", ownerId: "seat" };
  const registries: AnimationNodeRegistry[] = [];
  function ReadRegistry() {
    const { registry } = useAnimationRuntime();
    useLayoutEffect(() => {
      registries.push(registry);
    }, [registry]);
    return null;
  }
  try {
    for (const layoutHint of ["stack", "row", "fan", "grid"] as const) {
      const zone: SimulatorZone = {
        id: ref.id,
        ownerId: ref.ownerId,
        label: "Slot",
        role: "battlefield",
        entityIds: [card.id],
        visibility: "public",
        hint: "",
        count: 1,
        layoutHint,
      };
      for (const compact of [false, true]) {
        await act(async () =>
          root.render(
            <scope.Root
              sessionKey="test"
              initialVersion={1}
              initialState={null}
              viewerSeatId="seat"
              animationSpeed="off"
              projection={{ getEntity: () => card, getZone: () => zone }}
              entityRenderer={({ entity }) => <span>{entity.title}</span>}
            >
              <ReadRegistry />
              <CardZone zone={zone} entities={[card]} entityCount={1} compact={compact} />
            </scope.Root>,
          ),
        );
        expect(registries.at(-1)?.get(ref), `${layoutHint} compact=${compact}`).toHaveLength(1);
      }
    }
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
  expect(registries[0]?.get(ref)).toHaveLength(0);
});
