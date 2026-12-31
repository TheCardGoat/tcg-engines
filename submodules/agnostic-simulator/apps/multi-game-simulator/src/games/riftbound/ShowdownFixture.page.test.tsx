import { might } from "@tcg/riftbound-engine";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";
import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ShowdownFixturePage } from "./ShowdownFixture.page";
import type { BotMatch } from "./bot-match";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { botPresentationCues } from "./bot-presentation";

const presentation = vi.hoisted(() => ({ busy: false, begin: vi.fn(), tabletop: vi.fn() }));
vi.mock("./use-automated-presentation", async () => {
  const { projectRiftboundPractice } = await import("./practice-projection");
  return {
    useAutomatedPresentation: (match: BotMatch) => ({
      board: projectRiftboundPractice(match.session.state),
      busy: presentation.busy,
      visible: true,
      begin: presentation.begin,
      reset: () => {},
      cues: [],
      renderOverlay: () => null,
      captureTransitionRef: { current: null },
    }),
  };
});
vi.mock("./RiftboundTabletop", async () => {
  const { RiftboundFieldDamageControls } = await import("./RiftboundFieldDamageControls");
  return {
    RiftboundTabletop: (props: RiftboundTabletopProps) => {
      presentation.tabletop(props);
      return (
        <>
          {props.boardControls}
          {props.boardInteraction?.damageBoardControls && (
            <RiftboundFieldDamageControls controls={props.boardInteraction.damageBoardControls} />
          )}
        </>
      );
    },
  };
});
beforeEach(() => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  vi.useFakeTimers();
  presentation.busy = false;
  presentation.begin.mockClear();
  history.replaceState(null, "", "/?fixture=showdown&scene=damage");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const open = () =>
  render(
    <MantineProvider env="test">
      <ShowdownFixturePage />
    </MantineProvider>,
  );
const tick = () =>
  act(() => {
    vi.advanceTimersByTime(500);
  });

it("defaults to bot play and resolves combat through the presentation path", () => {
  open();
  expect((screen.getByRole("checkbox", { name: "Bot enabled" }) as HTMLInputElement).checked).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Assign damage" }));
  tick();
  expect(screen.getByText("Step 2")).toBeTruthy();
  const resolved: BotMatch = presentation.begin.mock.calls.at(-1)![0];
  expect(resolved.session.state.showdown).toBeUndefined();
  expect(resolved.session.state.events.some((event) => event.type === "combatDamage")).toBe(true);
  expect(botPresentationCues(resolved, resolved.cursor, "p1")).toContain("combat.hit");
});

it("cancels a queued bot move when paused and supports manual stepping", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: "Assign damage" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Bot enabled" }));
  tick();
  expect(screen.getByText("Step 1")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Advance opponent" }));
  expect(screen.getByText("Step 2")).toBeTruthy();
});

it("waits for presentation settlement and cancels stale work on reset", () => {
  const view = open();
  fireEvent.click(screen.getByRole("button", { name: "Assign damage" }));
  presentation.busy = true;
  view.rerender(
    <MantineProvider env="test">
      <ShowdownFixturePage />
    </MantineProvider>,
  );
  tick();
  expect(screen.getByText("Step 1")).toBeTruthy();
  presentation.busy = false;
  view.rerender(
    <MantineProvider env="test">
      <ShowdownFixturePage />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Reset$/ }));
  tick();
  expect(screen.getByText("Step 0")).toBeTruthy();
});

const presentedState = () => (presentation.begin.mock.calls.at(-1)![0] as BotMatch).session.state;

it.each(["save", "banish"] as const)(
  "Smite demo applies the controller’s %s choice and consumes only that replacement",
  (choice) => {
    history.replaceState(null, "", "/?fixture=showdown&scene=smite-hourglass");
    open();
    const board = presentation.tabletop.mock.calls.at(-1)![0] as RiftboundTabletopProps;
    const target = Object.values(board.state.cards).find(
      (card) => card.cardId === (choice === "save" ? "ogn-077-298" : "unl-112-219"),
    )!;
    expect(board.boardInteraction!.candidateIds.has(target.id)).toBe(true);
    expect(
      screen.queryByRole("button", { name: /^(Sacrifice Zhonya|Banish Irresistible)/ }),
    ).toBeNull();
    act(() => {
      expect(board.boardInteraction!.onCard(target.id)).toBe(true);
    });
    const state = presentedState();
    const cards = Object.values(state.cards);
    const unit = cards.find((c) => c.cardId === "unl-112-219")!;
    const gear = cards.find((c) => c.cardId === "ogn-077-298")!;
    if (choice === "save") {
      expect(unit).toMatchObject({ zone: "board", location: "p1:base", ready: false, damage: 0 });
      expect(gear.zone).toBe("trash");
    } else {
      expect(unit.zone).toBe("banished");
      expect(gear.zone).toBe("board");
    }
    expect(state.prompt?.type).not.toBe("deathReplacement");
  },
);

it("Rengar demo pays for Ambush and applies both Mask bonuses across automatic passes", async () => {
  history.replaceState(null, "", "/?fixture=showdown&scene=rengar-mask");
  open();
  fireEvent.click(screen.getByRole("checkbox", { name: "Bot enabled" }));
  const hunter = createShowdownFixture("rengar-mask").players.p1.hand[0];
  const board = presentation.tabletop.mock.calls.at(-1)![0] as RiftboundTabletopProps;
  act(() => {
    board.boardInteraction!.onCard(hunter);
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
  const opponent = () => fireEvent.click(screen.getByRole("button", { name: "Advance opponent" }));
  const strength = () => might(presentedState(), presentedState().cards[hunter]);
  expect(presentedState().cards[hunter]).toMatchObject({
    zone: "board",
    ready: false,
    location: "battlefield:0",
  });
  expect(strength()).toBe(7);
  opponent();
  expect(strength()).toBe(8);
});
