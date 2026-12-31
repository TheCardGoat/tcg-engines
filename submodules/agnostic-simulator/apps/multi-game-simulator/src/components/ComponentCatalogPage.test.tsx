import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import ComponentCatalogPage from "./ComponentCatalogPage";
import { registeredFamily } from "./component-catalog/fixture-registry";
import inventory from "./component-catalog/component-inventory.json";
import { riftboundFixtureFor } from "./component-catalog/riftbound-fixture-registry";
import { GAMES } from "../simulator/games";
vi.mock("../games/cyberpunk/components/BoardV2/ComponentCatalog", () => ({
  default: ({ category }: { category: string }) => (
    <div data-testid="cyberpunk-catalog">Cyberpunk {category}</div>
  ),
}));
// Keep comparison routing independent of the other games' engines and card data.
vi.mock("./component-catalog/OnePieceCatalog", () => ({ default: () => null }));
vi.mock("./component-catalog/RiftboundCatalog", () => ({ default: () => null }));
vi.mock("./component-catalog/GrandArchiveCatalog", () => ({ default: () => null }));
vi.mock("./component-catalog/FabCatalog", () => ({ default: () => null }));
vi.mock("./component-catalog/NarutoCatalog", () => ({ default: () => null }));
vi.mock("./component-catalog/GundamCatalog", () => ({
  default: ({ category }: { category: string }) => (
    <div data-testid="game-catalog">gundam {category}</div>
  ),
}));
vi.mock("./component-catalog/SharedCountersPreview", () => ({
  default: () => <div>Shared counters</div>,
}));
afterEach(cleanup);
describe("component catalog routing", () => {
  test("loads a linked game and passes category changes", async () => {
    window.history.replaceState({}, "", "/component-catalog?game=cyberpunk");
    render(<ComponentCatalogPage />);
    expect((await screen.findByTestId("cyberpunk-catalog")).textContent).toBe(
      "Cyberpunk All components",
    );
    fireEvent.change(screen.getByLabelText("Component family"), { target: { value: "Dice" } });
    expect(screen.getByTestId("cyberpunk-catalog").textContent).toBe("Cyberpunk Dice");
  });
  test("includes every game in compare mode", async () => {
    window.history.replaceState({}, "", "/component-catalog?game=gundam");
    render(<ComponentCatalogPage />);
    expect((await screen.findByTestId("game-catalog")).textContent).toBe("gundam All components");
    expect(screen.getByRole("option", { name: "Lorcana" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Mobile board" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Tabletop controls" })).toBeNull();
    expect(screen.getByRole("option", { name: "Production board" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Game"), { target: { value: "all" } });
    for (const game of GAMES)
      expect(screen.getByRole("region", { name: `${game.name} components` })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Hubworld: Aidalon components" })).toBeTruthy();
    expect(new URLSearchParams(window.location.search).get("game")).toBe("all");
  });
  test("deep-links to missing Riftbound fixtures and opens mapped board states", async () => {
    window.history.replaceState(
      {},
      "",
      "/component-catalog?game=riftbound&family=Inventory&missing=1",
    );
    render(<ComponentCatalogPage />);
    const missing = inventory.filter(
      (item) =>
        item.game === "riftbound" &&
        !registeredFamily(item.game, item.name) &&
        !riftboundFixtureFor(item.game, item.name),
    );
    expect(missing.map((item) => item.name).sort()).toEqual([
      "BaseGearTitle",
      "RiftboundClashLine",
      "RiftboundDamageOrderRows",
      "RiftboundDamagePriorityRows",
      "RiftboundDamageRank",
      "RiftboundEntityVisual",
      "RiftboundFieldDamageControls",
      "SceneGearTitle",
    ]);
    expect(await screen.findByText(`${missing.length} inventory entries shown.`)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Play a recorded finish" })).toBeNull();
    expect(screen.queryByText("RiftboundRecoveryPrompt")).toBeNull();
    fireEvent.click(screen.getByLabelText("Show missing fixtures only"));
    expect(screen.getByRole("link", { name: "Play a recorded finish" }).getAttribute("href")).toBe(
      "/riftbound/simulator/tests/previews?fixture=match-pages&page=replay",
    );
    const link = screen.getAllByRole("link", { name: "Receive an undo request" })[0];
    expect(link.getAttribute("href")).toBe(
      "/riftbound/simulator/tests/prompts?fixture=prompts&flow=receive-last_move",
    );
    expect(screen.getByRole("status").textContent).toContain(
      String(inventory.filter((i) => i.game === "riftbound").length),
    );
    expect(riftboundFixtureFor("shared", "RiftboundRecoveryPrompt")).toBeUndefined();
  });
  test.each([
    ["lorcana", "/lorcana/simulator/fixtures/card-states"],
    ["hubworld-aidalon", "/hubworld-aidalon/simulator/practice"],
    ["alpha-clash", "/alpha-clash/simulator/tests/arena"],
  ])("mounts the %s board on demand and supports phone inspection", async (game, path) => {
    window.history.replaceState({}, "", `/component-catalog?game=${game}&family=Production+board`);
    const { container } = render(<ComponentCatalogPage />);
    expect(container.querySelector("iframe")).toBeNull();
    fireEvent.click(
      await screen.findByRole("button", { name: "Load production board" }, { timeout: 5000 }),
    );
    const frame = container.querySelector("iframe");
    expect(frame?.getAttribute("src")).toBe(path);
    fireEvent.click(screen.getByLabelText("Phone viewport"));
    expect(frame?.dataset.portrait).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Unload production board" }));
    expect(container.querySelector("iframe")).toBeNull();
  });
  test("keeps both libraries and game components distinct and tracks direct JSX use", () => {
    const games = new Set(inventory.map((entry) => entry.game));
    expect([...games].sort()).toEqual(
      [...GAMES.map(({ slug }) => slug), "hubworld-aidalon", "shared"].sort(),
    );
    const prompts = inventory.filter(
      ({ game, name }) => game === "shared" && name === "PromptBanner",
    );
    expect(new Set(prompts.map((item) => item.id)).size).toBe(2);
    expect(inventory.find((entry) => entry.name === "TabletopCanvas")?.usedBy).toEqual(
      expect.arrayContaining([
        "alpha-clash",
        "cyberpunk",
        "grand-archive",
        "hubworld-aidalon",
        "lorcana",
        "riftbound",
      ]),
    );
    expect(inventory.find((entry) => entry.name === "CardCounterRow")?.usedBy).toEqual(
      expect.arrayContaining(["flesh-and-blood", "grand-archive"]),
    );
  });
  test("filters by game use and opens an actual shared example", async () => {
    window.history.replaceState({}, "", "/component-catalog?game=lorcana&family=Inventory");
    render(<ComponentCatalogPage />);
    fireEvent.click(await screen.findByLabelText("Show shared components used directly"));
    expect(screen.getByText("FaceDownCards")).toBeTruthy();
    expect(screen.queryByText("TabletopDie")).toBeNull();
    fireEvent.change(screen.getByLabelText("Find component"), {
      target: { value: "TabletopCounterBadge" },
    });
    expect(screen.getByText("1 inventory entries shown.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open shared example" }));
    expect(await screen.findByText("Shared counters")).toBeTruthy();
    expect(new URLSearchParams(location.search).get("game")).toBe("lorcana");
  });
  test("opens shared examples outside production coverage using a game renderer", async () => {
    window.history.replaceState({}, "", "/component-catalog?game=gundam&family=Inventory");
    render(<ComponentCatalogPage />);
    fireEvent.change(await screen.findByLabelText("Find component"), {
      target: { value: "FaceDownCards" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Open shared example" }));
    expect(await screen.findByText("gundam Hands and layouts")).toBeTruthy();
    expect(document.querySelector("[data-production]")).toBeNull();
    fireEvent.change(screen.getByLabelText("Shared example"), {
      target: { value: "Tabletop controls" },
    });
    expect(screen.getByText("gundam Tabletop controls")).toBeTruthy();
    expect(new URLSearchParams(location.search).get("family")).toBe("Tabletop controls");
    expect(
      registeredFamily("shared", "PromptBanner", "shared:presentation:PromptBanner"),
    ).toBeUndefined();
    expect(registeredFamily("shared", "PromptBanner", "shared:PromptBanner")).toBe(
      "Inspection and choices",
    );
  });
  test("an unknown game link falls back to Cyberpunk", async () => {
    window.history.replaceState({}, "", "/component-catalog?game=unknown");
    render(<ComponentCatalogPage />);
    expect(await screen.findByTestId("cyberpunk-catalog")).toBeTruthy();
  });
});
