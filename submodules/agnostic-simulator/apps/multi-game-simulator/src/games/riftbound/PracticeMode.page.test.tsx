import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useRiftboundPresentation } from "./card-localization";
import { RiftboundPracticeModePage } from "./PracticeMode.page";

vi.mock("./BotMatch.page", () => ({ RiftboundBotMatchPage: () => <div>Two bot seats</div> }));
vi.mock("./Practice.page", () => ({ RiftboundPracticePage: () => <div>Manual seats</div> }));
vi.mock("./AutomatedPractice.page", () => ({
  RiftboundAutomatedPracticePage: function Demo() {
    const { locale } = useRiftboundPresentation();
    return <div lang={locale}>Human and bot seats</div>;
  },
}));
afterEach(cleanup);

function open(mode: string) {
  render(
    <MantineProvider env="test">
      <MemoryRouter initialEntries={[`/riftbound/simulator/practice?mode=${mode}`]}>
        <RiftboundPracticeModePage />
      </MemoryRouter>
    </MantineProvider>,
  );
}

it("routes bot-versus-bot to the automated viewer", async () => {
  open("bots");
  expect(await screen.findByText("Two bot seats")).toBeTruthy();
  expect(screen.queryByText("Manual seats")).toBeNull();
});

it("keeps manual practice separate from human-versus-bot", async () => {
  open("manual");
  expect(await screen.findByText("Manual seats")).toBeTruthy();
  cleanup();
  open("bot");
  expect(await screen.findByText("Human and bot seats")).toBeTruthy();
  expect(screen.queryByText("Two bot seats")).toBeNull();
});

it("opens a Portuguese bot demo without replacing the saved card language", async () => {
  const storage = { getItem: () => "en-US", setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal("localStorage", storage);
  try {
    open("bot&demo=1&lang=pt-BR");
    expect((await screen.findByText("Human and bot seats")).lang).toBe("pt-BR");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
