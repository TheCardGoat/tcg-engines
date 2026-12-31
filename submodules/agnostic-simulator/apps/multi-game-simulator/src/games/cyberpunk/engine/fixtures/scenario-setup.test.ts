import { expect, test, vi } from "vite-plus/test";
import { getScenario, listScenarios, P1, P2 } from "./scenarios";

test("Towerfall starts with both rival Gigs and the advertised Street Cred", () => {
  const match = getScenario("progTowerfall").build();
  expect(match.getGigCount(P2)).toBe(2);
  expect(match.getStreetCred(P1)).toBe(1);
  expect(match.getStreetCred(P2)).toBe(7);
});

test("all Cyberpunk simulator scenarios build without invalid fixture warnings", () => {
  const warnings = vi.spyOn(console, "warn");
  try {
    const issues: string[] = [];
    for (const scenario of listScenarios()) {
      warnings.mockClear();
      scenario.build();
      for (const [message] of warnings.mock.calls) {
        if (typeof message === "string" && message.startsWith("[fixture]")) {
          issues.push(`${scenario.id}: ${message}`);
        }
      }
    }
    expect(issues).toEqual([]);
  } finally {
    warnings.mockRestore();
  }
});
