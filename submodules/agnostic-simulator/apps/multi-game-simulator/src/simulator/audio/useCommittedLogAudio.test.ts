// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { useCommittedLogAudio } from "./useCommittedLogAudio";

const playCue = vi.hoisted(() => vi.fn());
vi.mock("./SimulatorAudioProvider", () => ({ useSimulatorAudio: () => ({ playCue }) }));
afterEach(() => {
  cleanup();
  playCue.mockClear();
});

it("plays committed public updates once and skips history, sync, handoff and undo", () => {
  const first = { entries: ["deal"], scope: "player1", version: 1, silent: false };
  const { rerender, unmount } = renderHook(
    (props) =>
      useCommittedLogAudio({
        ...props,
        cues: (added) => added.map(() => "card.draw"),
      }),
    { initialProps: first },
  );
  expect(playCue).not.toHaveBeenCalled();
  const next = { ...first, entries: ["deal", "draw"], version: 2 };
  rerender(next);
  rerender({ ...next });
  expect(playCue).toHaveBeenCalledExactlyOnceWith("card.draw", expect.any(AbortSignal));
  const pending = playCue.mock.calls[0]![1];
  rerender(first);
  expect(pending.aborted).toBe(true);
  rerender({ ...next, silent: true });
  rerender(next);
  const opponent = { ...next, scope: "player2", version: 3, entries: ["deal", "draw", "turn"] };
  rerender(opponent);
  expect(playCue).toHaveBeenCalledOnce();
  rerender({ ...opponent, version: 4, entries: [...opponent.entries, "draw"] });
  expect(playCue).toHaveBeenCalledTimes(2);
  unmount();
  expect(playCue.mock.calls[1]![1].aborted).toBe(true);
});
