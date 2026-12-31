// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import LorcanaPracticePage from "../games/lorcana/Practice.page";
import QuickPracticeLaunch from "./lorcana-practice-quick";

const { navigate, getSession } = vi.hoisted(() => ({ navigate: vi.fn(), getSession: vi.fn() }));
vi.mock("../lib/auth-client", () => ({ authClient: { getSession } }));
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => navigate,
  useSearchParams: () => [new URLSearchParams("mode=self&start=1&seed=fixed")],
  useLoaderData: () => ({ guestLaunch: "https://[", fallback: "/local" }),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("keeps the deck editor available if clearing an unavailable saved game fails", async () => {
  navigate.mockRejectedValueOnce(new Error("Cannot change history"));
  render(
    <MantineProvider>
      <LorcanaPracticePage />
    </MantineProvider>,
  );
  expect(await screen.findByText("Could not update the practice URL.")).toBeTruthy();
  expect(navigate).toHaveBeenCalledWith(
    { pathname: "/lorcana/simulator/practice", search: "mode=self&seed=fixed" },
    { replace: true },
  );
  expect(screen.getByRole("button", { name: "Start game" })).toBeTruthy();
  expect(screen.getByRole<HTMLOptionElement>("option", { name: "Local player" }).selected).toBe(
    true,
  );
});

it("offers deck selection if the browser rejects the guest launch URL", async () => {
  getSession.mockResolvedValueOnce({ data: { user: { id: "guest" } } });
  render(
    <MantineProvider>
      <QuickPracticeLaunch />
    </MantineProvider>,
  );
  const link = await screen.findByRole("link", { name: "Choose decks" });
  expect(link.getAttribute("href")).toBe("/lorcana/simulator/practice");
  expect(screen.getByRole("alert").textContent).toBe("Could not open guest practice.");
});
