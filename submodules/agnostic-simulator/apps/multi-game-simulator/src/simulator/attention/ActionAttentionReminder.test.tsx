import { MantineProvider } from "@mantine/core";
import { advanceTimers } from "../../testing/advance-timers";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ActionAttentionReminder } from "./ActionAttentionReminder";

const playSound = vi.fn();
vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({
  playActionAttentionSound: (valid: () => boolean) => playSound(valid),
}));

function show(key = "decision-1") {
  return render(
    <MantineProvider>
      <ActionAttentionReminder
        decision={{ key, label: "Your priority" }}
        onShowAction={() => undefined}
      />
    </MantineProvider>,
  );
}

describe("ActionAttentionReminder", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    });
    window.localStorage.clear();
    playSound.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("waits one minute before showing a reminder and stops when the decision ends", () => {
    const view = show();
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    expect(screen.queryByText("The game is waiting for you.")).toBeNull();
    advanceTimers(60_000);
    expect(screen.getByText("The game is waiting for you.")).toBeTruthy();
    expect(playSound).toHaveBeenCalledTimes(1);
    view.rerender(
      <MantineProvider>
        <ActionAttentionReminder decision={null} />
      </MantineProvider>,
    );
    advanceTimers(60_000);
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    expect(playSound).toHaveBeenCalledTimes(1);
  });

  it("lets the player dismiss the current decision and re-arms for a new one", () => {
    const view = show();
    advanceTimers(60_000);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss reminder for this decision" }));
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    advanceTimers(61_000);
    expect(playSound).toHaveBeenCalledTimes(1);
    view.rerender(
      <MantineProvider>
        <ActionAttentionReminder decision={{ key: "decision-2", label: "Your decision" }} />
      </MantineProvider>,
    );
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    advanceTimers(60_000);
    expect(screen.getByText("Your decision")).toBeTruthy();
  });

  it("repeats the sound every seven seconds while the nudge stays visible", () => {
    show();
    advanceTimers(60_000);
    expect(playSound).toHaveBeenCalledTimes(1);
    advanceTimers(6_999);
    expect(playSound).toHaveBeenCalledTimes(1);
    advanceTimers(1);
    expect(playSound).toHaveBeenCalledTimes(2);
    advanceTimers(7_000);
    expect(playSound).toHaveBeenCalledTimes(3);
    advanceTimers(21_000);
    expect(playSound).toHaveBeenCalledTimes(6);
  });

  it("starts a fresh delay after the player makes a move and priority stays with them", () => {
    const view = show("state-1");
    advanceTimers(60_000);
    expect(screen.getByTestId("action-attention-reminder")).toBeTruthy();
    view.rerender(
      <MantineProvider>
        <ActionAttentionReminder decision={{ key: "state-2", label: "Your priority" }} />
      </MantineProvider>,
    );
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    advanceTimers(59_000);
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    expect(playSound).toHaveBeenCalledTimes(1);
    advanceTimers(1_000);
    expect(screen.getByTestId("action-attention-reminder")).toBeTruthy();
    expect(playSound).toHaveBeenCalledTimes(2);
  });

  it("respects the player sound preference", () => {
    show();
    advanceTimers(60_000);
    fireEvent.click(screen.getByRole("checkbox", { name: "Reminder sound" }));
    playSound.mockClear();
    advanceTimers(30_000);
    expect(playSound).not.toHaveBeenCalled();
  });

  it("restarts the inactivity delay when the player interacts", () => {
    show();
    advanceTimers(55_000);
    fireEvent.pointerDown(document.body);
    advanceTimers(59_000);
    expect(screen.queryByText("The game is waiting for you.")).toBeNull();
    advanceTimers(1_000);
    expect(screen.getByText("The game is waiting for you.")).toBeTruthy();
  });

  it("alerts a hidden tab without replacing the live match title", () => {
    const originalTitle = document.title;
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const view = show();
    expect(document.title).toBe(originalTitle);
    expect(playSound).not.toHaveBeenCalled();
    advanceTimers(60_000);
    expect(playSound).toHaveBeenCalledTimes(1);

    view.rerender(
      <MantineProvider>
        <ActionAttentionReminder decision={null} />
      </MantineProvider>,
    );
    expect(document.title).toBe(originalTitle);
    visibility.mockRestore();
  });

  it("takes the player to the marked action surface", () => {
    const target = document.createElement("div");
    target.dataset.actionAttentionTarget = "";
    const scrollIntoView = vi.fn();
    const focus = vi.fn();
    target.scrollIntoView = scrollIntoView;
    target.focus = focus;
    document.body.append(target);
    render(
      <MantineProvider>
        <ActionAttentionReminder decision={{ key: "decision-1", label: "Your priority" }} />
      </MantineProvider>,
    );
    advanceTimers(60_000);
    fireEvent.click(screen.getByRole("button", { name: "Show action" }));
    expect(scrollIntoView).toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    target.remove();
  });

  it("sends the thinking message and stops reminders for this decision", () => {
    const onThinking = vi.fn();
    render(
      <MantineProvider>
        <ActionAttentionReminder
          decision={{ key: "decision-1", label: "Your priority" }}
          onThinking={onThinking}
        />
      </MantineProvider>,
    );
    advanceTimers(60_000);
    fireEvent.click(screen.getByRole("button", { name: "I’m thinking" }));
    expect(onThinking).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("action-attention-reminder")).toBeNull();
    const soundsWhenDismissed = playSound.mock.calls.length;
    advanceTimers(160_000);
    expect(playSound).toHaveBeenCalledTimes(soundsWhenDismissed);
  });
});
