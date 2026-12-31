import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { RiftboundPriorityControls } from "./RiftboundPriorityControls";
import { humanDecisionDescription } from "./human-decision";
import { createRiftboundDemo } from "./practice";
import { choiceLabel } from "./choice-label";
import { m } from "../../i18n/messages";
import { simulatorLocale } from "../../i18n/locale";

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
});

it.each([
  [
    "pt-BR",
    "Preparando a partida…",
    "Controles de prioridade",
    "Recusar",
    "Mantenha a mão inicial",
  ],
  ["en-US", "Preparing game…", "Priority controls", "Decline", "Keep your opening hand"],
])(
  "uses the link language %s for setup, controls and native choices",
  (lang, loading, group, decline, prompt) => {
    window.history.replaceState(
      {},
      "",
      "/riftbound/simulator/practice?mode=bot&demo=1&lang=" + lang,
    );
    expect(m.preparing_game()).toBe(loading);
    render(
      <MantineProvider env="test">
        <RiftboundPriorityControls
          preferences={{ mode: "auto", skipResourceOnly: false, holdNext: false }}
          onChange={() => {}}
        />
      </MantineProvider>,
    );
    expect(screen.getByRole("group", { name: group })).toBeTruthy();
    expect(choiceLabel("Decline")).toBe(decline);
    expect(humanDecisionDescription(createRiftboundDemo(42))).toContain(prompt);
  },
);

it("keeps unrelated simulator routes in English", () => {
  expect(simulatorLocale(new URL("https://tcg.online/gundam/simulator/practice?lang=pt-BR"))).toBe(
    "en",
  );
});
