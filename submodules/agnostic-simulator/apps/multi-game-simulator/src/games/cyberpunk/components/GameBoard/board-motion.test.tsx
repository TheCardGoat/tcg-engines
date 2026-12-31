// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PresentationSettingsProvider } from "@tcg/simulator-presentation/settings";
import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { MobileSellReveal } from "./CenterRow";
import { useSetupShuffle } from "./useSetupShuffle";

vi.mock("../../engine", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../engine")>()),
  useEngineOptional: () => ({ matchState: { G: { gamePhase: "setup", turnMetadata: {} } } }),
}));

vi.mock("./CardImage", () => ({
  CardImage: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Shuffle() {
  const shuffling = useSetupShuffle(false);
  return <div data-testid="shuffle" data-active={shuffling} />;
}

test.each(["normal", "fast", "slow"] as const)(
  "keeps the third Legend visible at %s speed",
  async (speed) => {
    vi.useFakeTimers();
    render(
      <PresentationSettingsProvider speed={speed}>
        <Shuffle />
      </PresentationSettingsProvider>,
    );
    const shuffle = screen.getByTestId("shuffle");
    const end = cardMotionMs("feedback", speed) + 2 * cardMotionMs("stagger", speed);
    await act(() => vi.advanceTimersByTime(end - 1));
    expect(shuffle.dataset.active).toBe("true");
    await act(() => vi.advanceTimersByTime(1));
    expect(shuffle.dataset.active).toBe("false");
  },
);

test("mobile sale follows the CSS flight and Off never replays a sale or shuffle", () => {
  const board = (speed: "normal" | "off", id: number) => (
    <PresentationSettingsProvider speed={speed}>
      <Shuffle />
      <MobileSellReveal
        sale={{ id, side: "player", cardName: "Card", cardId: "card" }}
        opponent={false}
      />
    </PresentationSettingsProvider>
  );
  const view = render(board("off", 1));
  expect(screen.getByTestId("shuffle").dataset.active).toBe("false");
  expect(screen.queryByTestId("mobile-sell-reveal")).toBeNull();
  view.rerender(board("normal", 1));
  expect(screen.getByTestId("shuffle").dataset.active).toBe("false");
  expect(screen.queryByTestId("mobile-sell-reveal")).toBeNull();
  view.rerender(board("normal", 2));
  fireEvent.animationEnd(screen.getByText("Card"));
  fireEvent.animationEnd(screen.getByTestId("mobile-sell-reveal"));
  expect(screen.queryByTestId("mobile-sell-reveal")).toBeNull();
  view.rerender(board("normal", 3));
  expect(screen.getByTestId("mobile-sell-reveal")).toBeTruthy();
  view.rerender(board("off", 3));
  expect(screen.queryByTestId("mobile-sell-reveal")).toBeNull();
});
