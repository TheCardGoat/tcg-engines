import { useState } from "react";
import { MantineProvider } from "@mantine/core";
import { advanceTimers } from "../../testing/advance-timers";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createMatch, type MatchState } from "@tcg/riftbound-engine";
import { RIFTBOUND_DEMO_DECK } from "./practice";
import { chooseBotSeriesPreparation, prepareBotSeries, recordBotSeriesGame } from "./bot-series";
import { RiftboundPracticePreparation } from "./RiftboundPracticePreparation";

vi.mock("@tcg/simulator-presentation/canvas", () => ({ SimulatorEffectCanvas: () => null }));
vi.mock("../../simulator/settings/SimulatorSettingsProvider", () => ({
  useSimulatorSettings: () => ({ settings: { animationSpeed: "off" } }),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("focuses the preparation dialog without opening a legend preview", () => {
  vi.useFakeTimers();
  const series = prepareBotSeries(
    createMatch({
      players: [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK],
      seed: 17,
      bestOf: 1,
      bestOfOneSideboarding: true,
      policy: "tournament",
    }),
  );
  render(
    <MantineProvider env="test">
      <RiftboundPracticePreparation
        series={series}
        error={null}
        onPrepare={vi.fn()}
        onPractice={vi.fn()}
      />
    </MantineProvider>,
  );
  advanceTimers(1);
  const dialog = screen.getByRole("dialog", { name: "Game preparation: Battlefields" });
  expect(document.activeElement).toBe(dialog);
  for (const legend of screen.getAllByRole("button", { name: /Preview .* Champion Legend:/ })) {
    expect(legend.getAttribute("aria-expanded")).toBe("false");
  }
  advanceTimers(1399);
  advanceTimers(600);
  expect(document.activeElement).toBe(dialog);
  const legend = screen.getByRole("button", {
    name: "Preview your Champion Legend: Garen, Might of Demacia, Starter",
  });
  act(() => legend.focus());
  expect(legend.getAttribute("aria-expanded")).toBe("true");
});

for (const chooser of ["p1", "p2"] as const) {
  it(`combines Legends and battlefields, allows champion changes and sideboarding when ${chooser} wins the toss`, async () => {
    vi.useFakeTimers();
    const deck = {
      ...RIFTBOUND_DEMO_DECK,
      main: ["ogs-013-024", ...RIFTBOUND_DEMO_DECK.main.slice(1)],
      sideboard: ["ogn-210-298"],
    };
    let latest = prepareBotSeries(
      createMatch({
        players: [deck, RIFTBOUND_DEMO_DECK],
        seed: 17,
        bestOf: 1,
        bestOfOneSideboarding: true,
        policy: "tournament",
        designatedPlayer: chooser,
      }),
    );
    const originalFields = { ...latest.selected };
    function Harness() {
      const [series, setSeries] = useState<MatchState>(latest);
      return (
        <MantineProvider env="test">
          <RiftboundPracticePreparation
            series={series}
            error={null}
            onPractice={vi.fn()}
            onPrepare={(action) => {
              latest = chooseBotSeriesPreparation(latest, action);
              setSeries(latest);
              return true;
            }}
          />
        </MantineProvider>
      );
    }
    render(<Harness />);
    const shell = screen.getByRole("dialog", { name: "Game preparation: Battlefields" });
    expect(screen.queryByRole("heading", { name: "Meet the Legends" })).toBeNull();
    expect(screen.getByLabelText("Your Champion Legend")).toBeTruthy();
    expect(screen.getByLabelText("Bot Champion Legend")).toBeTruthy();
    expect(screen.queryByLabelText("Your Battlefield")).toBeNull();
    advanceTimers(1399);
    expect(screen.getByRole("status", { name: /randomly selecting battlefields/ })).toBeTruthy();
    advanceTimers(1);
    expect(screen.getByLabelText("Your Battlefield")).toBeTruthy();
    expect(screen.getByLabelText("Bot Battlefield")).toBeTruthy();
    expect(latest.selected).toEqual(originalFields);
    advanceTimers(599);
    expect(screen.queryByRole("heading", { name: "The opening toss" })).toBeNull();
    advanceTimers(1);
    expect(screen.getByRole("heading", { name: "The opening toss" })).toBeTruthy();
    advanceTimers(1);
    if (chooser === "p1") fireEvent.click(screen.getByRole("button", { name: "Play second" }));
    advanceTimers(2000);
    expect(screen.getByRole("dialog", { name: "Game preparation: Deck" })).toBe(shell);
    expect(screen.getByRole("heading", { name: "Prepare your deck" })).toBeTruthy();
    expect(screen.getByText("Plays first")).toBeTruthy();
    expect(screen.getByText("Plays second")).toBeTruthy();
    expect(screen.getByLabelText("Bot Champion Legend")).toBeTruthy();
    expect(screen.getByLabelText("Bot Battlefield")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Change champion" }));
    fireEvent.change(screen.getByLabelText("Choose champion"), {
      target: { value: "ogs-013-024" },
    });
    expect(screen.getByRole("button", { name: "Preview Garen, Commander" })).toBeTruthy();
    expect(latest.decks.p1.champion).toBe(deck.champion); // draft stays private until commit
    fireEvent.click(screen.getByRole("button", { name: "Move Garen, Rugged to sideboard" }));
    fireEvent.click(screen.getByRole("button", { name: "Move Daring Poro to main deck" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
    expect(latest.phase).toBe("playing");
    expect(latest.decks.p1.champion).toBe("ogs-013-024");
    expect(latest.decks.p1.sideboard).toEqual([deck.champion]);
    expect(latest.selected).toEqual(originalFields);
    const game = recordBotSeriesGame(latest);
    expect(game.session.state.phase).toBe("mulligan");
    expect(game.session.config.players[0].champion).toBe("ogs-013-024");
    expect(game.session.state.firstPlayer).toBe("p2");
  });
}

it("starts the sideboarding deadline only after the ordered reveals", () => {
  vi.useFakeTimers();
  const series = prepareBotSeries(
    createMatch({
      players: [{ ...RIFTBOUND_DEMO_DECK, sideboard: ["ogs-013-024"] }, RIFTBOUND_DEMO_DECK],
      seed: 17,
      bestOf: 1,
      bestOfOneSideboarding: true,
      policy: "tournament",
      designatedPlayer: "p2",
    }),
  );
  const expire = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundPracticePreparation
        series={series}
        error={null}
        onPractice={vi.fn()}
        onPrepare={vi.fn()}
        onExpire={expire}
      />
    </MantineProvider>,
  );
  expect(screen.queryByRole("button", { name: /Pause reveal|Resume reveal/ })).toBeNull();
  advanceTimers(1400);
  advanceTimers(600);
  advanceTimers(1);
  advanceTimers(2000);
  expect(screen.getByLabelText("Preparation remaining").textContent).toContain("1:00");
  advanceTimers(59999);
  expect(expire).not.toHaveBeenCalled();
  advanceTimers(1);
  expect(expire).toHaveBeenCalledExactlyOnceWith(series);
});

it("pauses automatic reveals when the tab is hidden", () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const series = prepareBotSeries(
    createMatch({
      players: [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK],
      seed: 17,
      bestOf: 1,
      bestOfOneSideboarding: true,
      policy: "tournament",
    }),
  );
  render(
    <MantineProvider env="test">
      <RiftboundPracticePreparation
        series={series}
        error={null}
        onPrepare={vi.fn()}
        onPractice={vi.fn()}
      />
    </MantineProvider>,
  );
  hidden.mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  advanceTimers(10000);
  expect(screen.getByRole("status", { name: /randomly selecting battlefields/ })).toBeTruthy();
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  advanceTimers(1400);
  advanceTimers(600);
  expect(screen.getByRole("heading", { name: "The opening toss" })).toBeTruthy();
});

it("completes the combined opening in two seconds while inspecting a legend", () => {
  vi.useFakeTimers();
  const series = prepareBotSeries(
    createMatch({
      players: [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK],
      seed: 17,
      bestOf: 1,
      bestOfOneSideboarding: true,
      policy: "tournament",
    }),
  );
  render(
    <MantineProvider env="test">
      <RiftboundPracticePreparation
        series={series}
        error={null}
        onPrepare={vi.fn()}
        onPractice={vi.fn()}
      />
    </MantineProvider>,
  );
  expect(screen.getAllByText("Garen, Might of Demacia, Starter")).toHaveLength(2);
  const own = screen.getByRole("button", {
    name: "Preview your Champion Legend: Garen, Might of Demacia, Starter",
  });
  const bot = screen.getByRole("button", {
    name: "Preview bot Champion Legend: Garen, Might of Demacia, Starter",
  });
  fireEvent.mouseEnter(own);
  expect(own.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(bot);
  advanceTimers(1400);
  advanceTimers(600);
  expect(screen.getByRole("heading", { name: "The opening toss" })).toBeTruthy();
});

it("keeps hover and click previews available for docked battlefields", () => {
  vi.useFakeTimers();
  const series = prepareBotSeries(
    createMatch({
      players: [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK],
      seed: 17,
      bestOf: 1,
      bestOfOneSideboarding: true,
      policy: "tournament",
    }),
  );
  render(
    <MantineProvider env="test">
      <RiftboundPracticePreparation
        series={series}
        error={null}
        onPrepare={vi.fn()}
        onPractice={vi.fn()}
      />
    </MantineProvider>,
  );
  advanceTimers(1400);
  advanceTimers(600);
  const docked = screen.getByRole("button", { name: "Your Battlefield" });
  fireEvent.mouseEnter(docked);
  expect(docked.getAttribute("aria-expanded")).toBe("true");
  fireEvent.mouseLeave(docked);
  advanceTimers(200);
  expect(docked.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(docked);
  fireEvent.mouseLeave(docked);
  advanceTimers(10000);
  expect(docked.getAttribute("aria-expanded")).toBe("true");
});

for (const sideboard of [undefined, []]) {
  it(`retains champion selection with ${sideboard ? "empty" : "absent"} sideboard`, () => {
    vi.useFakeTimers();
    const deck = {
      ...RIFTBOUND_DEMO_DECK,
      main: ["ogs-013-024", ...RIFTBOUND_DEMO_DECK.main.slice(1)],
      sideboard,
    };
    let latest = prepareBotSeries(
      createMatch({
        players: [deck, RIFTBOUND_DEMO_DECK],
        seed: 17,
        bestOf: 1,
        bestOfOneSideboarding: true,
        policy: "tournament",
        designatedPlayer: "p2",
      }),
    );
    const submitted = vi.fn();
    function Harness() {
      const [series, setSeries] = useState(latest);
      return (
        <MantineProvider env="test">
          <RiftboundPracticePreparation
            series={series}
            error={null}
            onPractice={vi.fn()}
            onPrepare={(action) => {
              submitted(action);
              latest = chooseBotSeriesPreparation(latest, action);
              setSeries(latest);
              return true;
            }}
          />
        </MantineProvider>
      );
    }
    render(<Harness />);
    advanceTimers(1400);
    advanceTimers(600);
    advanceTimers(1);
    advanceTimers(2000);
    expect(submitted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Change champion" }));
    fireEvent.change(screen.getByLabelText("Choose champion"), {
      target: { value: "ogs-013-024" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
    expect(latest.phase).toBe("playing");
    expect(latest.decks.p1.champion).toBe("ogs-013-024");
    expect(latest.decks.p1.main).toContain(deck.champion);
  });

  it(`automatically confirms the original list with ${sideboard ? "empty" : "absent"} sideboard`, () => {
    vi.useFakeTimers();
    const deck = { ...RIFTBOUND_DEMO_DECK, sideboard };
    let latest = prepareBotSeries(
      createMatch({
        players: [deck, RIFTBOUND_DEMO_DECK],
        seed: 17,
        bestOf: 1,
        bestOfOneSideboarding: true,
        policy: "tournament",
        designatedPlayer: "p2",
      }),
    );
    const original = latest.decks.p1;
    const submitted = vi.fn();
    function Harness() {
      const [series, setSeries] = useState(latest);
      return (
        <MantineProvider env="test">
          <RiftboundPracticePreparation
            series={series}
            error={null}
            onPractice={vi.fn()}
            onPrepare={(action) => {
              submitted(action);
              latest = chooseBotSeriesPreparation(latest, action);
              setSeries(latest);
              return true;
            }}
          />
        </MantineProvider>
      );
    }
    render(<Harness />);
    act(() => {
      vi.advanceTimersByTime(1400);
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    act(() => {
      vi.advanceTimersByTime(1);
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByRole("heading", { name: "Prepare your deck" })).toBeNull();
    expect(submitted).toHaveBeenCalledExactlyOnceWith({ type: "confirmPreparation" });
    expect(latest.phase).toBe("playing");
    expect(latest.decks.p1).toEqual(original);
  });
}
