import { useLayoutEffect, type ReactNode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BoardTransferContacts, type TransferContacts } from "./transfer-contacts";
import { useBoardArrival, useBoardContactsReady } from "./use-board-arrival";
afterEach(cleanup);

it("waits for the scene completion and routes an ongoing move to the newest batch", () => {
  let contacts: TransferContacts = {
    onReady: vi.fn(),
    onLand: vi.fn(),
    signal: new AbortController().signal,
  };
  const first = contacts;
  const { result, rerender } = renderHook(
    ({ move, reduced }) => {
      useLayoutEffect(() => {
        if (move) arrival.start();
      }, [move]);
      const arrival = useBoardArrival("unit", reduced);
      return arrival;
    },
    {
      initialProps: { move: true, reduced: false },
      wrapper: ({ children }: { children: ReactNode }) => (
        <BoardTransferContacts.Provider value={contacts}>{children}</BoardTransferContacts.Provider>
      ),
    },
  );
  expect(first.onLand).not.toHaveBeenCalled();
  contacts = { ...contacts, onLand: vi.fn() };
  rerender({ move: true, reduced: false });
  expect(contacts.onLand).not.toHaveBeenCalled();
  act(() => result.current.complete());
  expect(first.onLand).not.toHaveBeenCalled();
  expect(contacts.onLand).toHaveBeenCalledWith("unit");
});

it("settles immediately for reduced motion and ignores aborted batches", () => {
  const controller = new AbortController();
  const contacts = { onReady: vi.fn(), onLand: vi.fn(), signal: controller.signal };
  const { result, rerender } = renderHook(
    ({ reduced }) => {
      useLayoutEffect(() => {
        arrival.start();
      }, []);
      const arrival = useBoardArrival("unit", reduced);
      return arrival;
    },
    {
      initialProps: { reduced: false },
      wrapper: ({ children }: { children: ReactNode }) => (
        <BoardTransferContacts.Provider value={contacts}>{children}</BoardTransferContacts.Provider>
      ),
    },
  );
  expect(contacts.onLand).not.toHaveBeenCalled();
  rerender({ reduced: true });
  expect(contacts.onLand).toHaveBeenCalledOnce();
  controller.abort();
  act(() => result.current.complete());
  expect(contacts.onLand).toHaveBeenCalledOnce();
});

it("releases missing scene targets and cancels unavailable-renderer notifications", () => {
  const controller = new AbortController();
  const contacts = { onReady: vi.fn(), onLand: vi.fn(), signal: controller.signal };
  const { rerender } = renderHook(({ ids }) => useBoardContactsReady(ids), {
    initialProps: { ids: ["visible"] },
    wrapper: ({ children }: { children: ReactNode }) => (
      <BoardTransferContacts.Provider value={contacts}>{children}</BoardTransferContacts.Provider>
    ),
  });
  expect(contacts.onReady).toHaveBeenLastCalledWith(["visible"]);
  rerender({ ids: [] });
  expect(contacts.onReady).toHaveBeenLastCalledWith([]);
  controller.abort();
  rerender({ ids: ["restored"] });
  expect(contacts.onReady).toHaveBeenCalledTimes(2);
});

it("plays an unavailable card's cue once even if a late scene contact arrives", async () => {
  const { ActionCueBatch } = await import("@tcg/simulator-presentation/audio/action-cue-batch");
  const play = vi.fn();
  const batch = new ActionCueBatch(
    [{ id: "1:exhaust", target: "unit", cue: "card.exhaust" }],
    play,
  );
  const contacts = {
    onReady: (ids: readonly string[]) => batch.ready(ids),
    onLand: (id: string) => batch.landed(id),
  };
  const { rerender } = renderHook(({ ids }) => useBoardContactsReady(ids), {
    initialProps: { ids: ["unit"] },
    wrapper: ({ children }: { children: ReactNode }) => (
      <BoardTransferContacts.Provider value={contacts}>{children}</BoardTransferContacts.Provider>
    ),
  });
  expect(play).not.toHaveBeenCalled();
  rerender({ ids: [] });
  expect(play).toHaveBeenCalledExactlyOnceWith("card.exhaust");
  contacts.onLand("unit");
  rerender({ ids: [] });
  expect(play).toHaveBeenCalledOnce();
});
