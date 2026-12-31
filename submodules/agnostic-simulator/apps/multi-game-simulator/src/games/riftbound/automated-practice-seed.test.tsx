import { MantineProvider } from "@mantine/core";
import { act, cleanup, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { RiftboundAutomatedPracticePage } from "./AutomatedPractice.page";

const sessions = vi.hoisted(() => ({ seeds: [] as number[], positions: [] as string[] }));
vi.mock("./use-automated-presentation", async () => {
  const { projectRiftboundPractice } = await import("./practice-projection");
  return {
    useAutomatedPresentation: (match: import("./bot-match").BotMatch) => {
      sessions.seeds.push(match.session.config.seed);
      sessions.positions.push(
        JSON.stringify({
          deck: match.session.state.players.p1.deck,
          hand: match.session.state.players.p1.hand,
          battlefields: match.session.state.battlefields,
        }),
      );
      return {
        board: projectRiftboundPractice(match.session.state),
        busy: false,
        visible: true,
        cues: [],
        captureTransitionRef: { current: null },
        review: { steps: [] },
        reset: vi.fn(),
      };
    },
  };
});
vi.mock("./RiftboundSeriesPreparation", () => ({ RiftboundSeriesPreparation: () => null }));
vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: (props: RiftboundTabletopProps) => <div>{props.sidebarExtra}</div>,
}));
afterEach(() => {
  cleanup();
  sessions.seeds = [];
  sessions.positions = [];
  vi.restoreAllMocks();
});
const view = () => (
  <MantineProvider env="test">
    <RiftboundAutomatedPracticePage />
  </MantineProvider>
);
function randomWord(word: number) {
  return vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
    if (array instanceof Uint32Array) array[0] = word;
    return array;
  });
}

it("uses a fresh seed on remount and keeps it stable on rerender", () => {
  const random = randomWord(16);
  const first = render(view());
  expect(screen.getByLabelText("Shuffle seed").getAttribute("value")).toBe("17");
  expect(new Set(sessions.seeds)).toEqual(new Set([17]));
  const firstPosition = sessions.positions[0];
  first.rerender(view());
  expect(random).toHaveBeenCalledTimes(1);
  expect(new Set(sessions.positions)).toEqual(new Set([firstPosition]));
  first.unmount();
  random.mockRestore();
  sessions.seeds = [];
  sessions.positions = [];
  randomWord(9999);
  render(view());
  expect(screen.getByLabelText("Shuffle seed").getAttribute("value")).toBe("10000");
  expect(new Set(sessions.seeds)).toEqual(new Set([10000]));
  expect(sessions.positions[0]).not.toBe(firstPosition);
});

it("waits until after hydration to create the randomized match", async () => {
  const random = randomWord(2147483646);
  const container = document.createElement("div");
  container.innerHTML = renderToString(view());
  expect(container.textContent).toContain("Preparing game…");
  expect(random).not.toHaveBeenCalled();
  expect(sessions.seeds).toEqual([]);
  document.body.append(container);
  const errors: unknown[] = [];
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    await act(async () => {
      root = hydrateRoot(container, view(), {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    expect(errors).toEqual([]);
    expect(new Set(sessions.seeds)).toEqual(new Set([2147483647]));
    expect(screen.getByLabelText("Shuffle seed").getAttribute("value")).toBe("2147483647");
  } finally {
    await act(async () => root?.unmount());
    container.remove();
  }
});
