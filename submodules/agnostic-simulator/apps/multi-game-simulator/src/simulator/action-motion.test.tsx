// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { AnimationSpeed } from "@tcg/simulator-runtime/animation";
import { useActionMotion } from "./action-motion";

const playCue = vi.hoisted(() => vi.fn());
vi.mock("./audio", () => ({ useSimulatorAudio: () => ({ playCue }) }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  playCue.mockClear();
});

function Table({
  speed,
  scope = "seat",
  external = false,
}: {
  speed: AnimationSpeed;
  scope?: string;
  external?: boolean | "primary";
}) {
  const { root, present, overlay } = useActionMotion(speed, scope);
  return (
    <main ref={root}>
      <button
        data-motion-anchor="deck"
        onClick={() =>
          present({
            label: "Draw",
            externalAudio: external ? (cue) => external === true || cue !== "card.draw" : undefined,
            externalCaption: !!external,
            cue: "phase.change",
            paths: [{ from: "deck", to: "hand", cue: "card.draw", mask: true }],
            highlights: [],
          })
        }
      >
        Draw
      </button>
      <section data-motion-anchor="hand" aria-label="Hand" />
      {overlay}
    </main>
  );
}
it("settles an in-flight draw exactly once when motion is disabled", () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 50, 70),
  );
  const { rerender } = render(<Table speed="normal" />);
  fireEvent.click(screen.getByRole("button"));
  const hand = screen.getByRole("region");
  expect(hand.hasAttribute("data-arriving")).toBe(true);
  expect(playCue.mock.calls).toEqual([["phase.change"]]);
  rerender(<Table speed="off" />);
  expect(hand.hasAttribute("data-arriving")).toBe(false);
  rerender(<Table speed="fast" />);
  expect(playCue.mock.calls).toEqual([["phase.change"], ["card.draw"]]);
});
it("removes pending cards and cancels contact audio on a private handoff", () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 50, 70),
  );
  const { rerender } = render(<Table speed="normal" />);
  fireEvent.click(screen.getByRole("button"));
  expect(document.querySelector(".action-flight")).toBeTruthy();
  rerender(<Table speed="normal" scope="shared" />);
  expect(document.querySelector(".action-flight")).toBeNull();
  expect(document.querySelector("[data-arriving]")).toBeNull();
  expect(playCue.mock.calls).toEqual([["phase.change"]]);
});

it("keeps card motion but emits no caption or sound when the surface owns both", () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 50, 70),
  );
  const { rerender } = render(<Table speed="normal" external />);
  fireEvent.click(screen.getByRole("button"));
  expect(document.querySelector(".action-flight")).toBeTruthy();
  expect(document.querySelector(".action-caption")).toBeNull();
  rerender(<Table speed="off" external />);
  expect(playCue).not.toHaveBeenCalled();
});

it("keeps the draw on a flight when the surface handles only the primary cue", () => {
  render(<Table speed="off" external="primary" />);
  fireEvent.click(screen.getByRole("button"));
  expect(playCue.mock.calls).toEqual([["card.draw"]]);
});
